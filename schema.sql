


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;




ALTER SCHEMA "public" OWNER TO "postgres";


CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."build_latent_pool"("plan_json" "jsonb") RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    AS $$
    select jsonb_build_object(
        'weeklyTaskPool', (
            select jsonb_agg(task)
            from (
                select jsonb_build_object(
                    'title', t.value->>'title',
                    'description', t.value->>'description',
                    'estimated_minutes', (t.value->>'estimated_minutes')::int,
                    'one_word_description', t.value->>'one_word_description',
                    'commitment_title', c.value->>'title',
                    'routine_title', r.value->>'title',
                    'frequency', r.value->>'frequency',
                    'allowed_days', r.value->'days_of_week'
                ) as task
                from jsonb_array_elements(plan_json->'commitments') c
                cross join jsonb_array_elements(c.value->'routines') r
                cross join jsonb_array_elements(r.value->'tasks') t
            ) s
        )
    );
$$;


ALTER FUNCTION "public"."build_latent_pool"("plan_json" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_daily_plan"("p_user_id" "uuid", "p_plan_date" "date", "p_ai_summary" "text") RETURNS TABLE("id" "uuid", "user_id" "uuid", "plan_date" "date", "is_current" boolean, "ai_summary" "text", "created_at" timestamp with time zone)
    LANGUAGE "plpgsql"
    AS $$
BEGIN

  UPDATE daily_plans
  SET is_current = false
  WHERE daily_plans.user_id = p_user_id
    AND daily_plans.is_current = true;

  RETURN QUERY
  INSERT INTO daily_plans (
    user_id,
    plan_date,
    is_current,
    ai_summary
  )
  VALUES (
    p_user_id,
    p_plan_date,
    true,
    p_ai_summary
  )
  RETURNING
    daily_plans.id,
    daily_plans.user_id,
    daily_plans.plan_date,
    daily_plans.is_current,
    daily_plans.ai_summary,
    daily_plans.created_at;

END;
$$;


ALTER FUNCTION "public"."create_daily_plan"("p_user_id" "uuid", "p_plan_date" "date", "p_ai_summary" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_active_plan"() RETURNS "jsonb"
    LANGUAGE "sql" STABLE
    AS $$
    select jsonb_build_object(
        'plan', to_jsonb(p),
        'tasks', coalesce((
            select jsonb_agg(to_jsonb(t) order by t.sort_order)
            from public.daily_tasks t
            where t.plan_id = p.id
        ), '[]'::jsonb)
    )
    from public.daily_plans p
    where p.user_id = auth.uid()
      and p.is_current = true;
$$;


ALTER FUNCTION "public"."get_active_plan"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_month_calendar"("p_user_id" "uuid", "p_month" "date") RETURNS TABLE("day" "date", "status" "text", "completed_tasks" bigint, "total_tasks" bigint)
    LANGUAGE "sql" STABLE
    AS $$
WITH user_settings AS (
    SELECT COALESCE(timezone, 'UTC') AS timezone
    FROM public.profiles
    WHERE id = p_user_id
),

calendar AS (
    SELECT generate_series(
        date_trunc('month', p_month)::date,
        (date_trunc('month', p_month) + interval '1 month - 1 day')::date,
        interval '1 day'
    )::date AS day
),

latest_plans AS (
    SELECT DISTINCT ON ((dp.generated_at AT TIME ZONE us.timezone)::date)
        dp.id,
        (dp.generated_at AT TIME ZONE us.timezone)::date AS plan_day
    FROM daily_plans dp
    CROSS JOIN user_settings us
    WHERE dp.user_id = p_user_id
      AND dp.generated_at >= (date_trunc('month', p_month)::timestamp AT TIME ZONE us.timezone)
      AND dp.generated_at < ((date_trunc('month', p_month) + interval '1 month')::timestamp AT TIME ZONE us.timezone)
    ORDER BY
        (dp.generated_at AT TIME ZONE us.timezone)::date,
        dp.version DESC
),

task_summary AS (
    SELECT
        lp.id,
        COUNT(dt.id) AS total_tasks,
        COUNT(*) FILTER (WHERE dt.completed = true) AS completed_tasks
    FROM latest_plans lp
    LEFT JOIN daily_tasks dt
        ON dt.plan_id = lp.id
    GROUP BY lp.id
)

SELECT
    c.day,
    CASE
        WHEN COALESCE(ts.total_tasks, 0) = 0 THEN 'none'
        WHEN ts.completed_tasks = ts.total_tasks THEN 'complete'
        ELSE 'partial'
    END AS status,
    COALESCE(ts.completed_tasks, 0),
    COALESCE(ts.total_tasks, 0)
FROM calendar c
LEFT JOIN latest_plans lp
    ON lp.plan_day = c.day
LEFT JOIN task_summary ts
    ON ts.id = lp.id
ORDER BY c.day;
$$;


ALTER FUNCTION "public"."get_month_calendar"("p_user_id" "uuid", "p_month" "date") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_or_create_latent_plan"("plan_json" "jsonb") RETURNS "jsonb"
    LANGUAGE "plpgsql"
    AS $$
declare
    v_user uuid := auth.uid();
    v_today date := current_date;
    v_existing jsonb;
    v_pool jsonb;
begin
    -- return existing if already generated today
    select weekly_task_pool
    into v_existing
    from public.user_latent_plans
    where user_id = v_user
      and generated_for_date = v_today;

    if v_existing is not null then
        return v_existing;
    end if;

    -- build pool
    select public.build_latent_pool(plan_json)
    into v_pool;

    -- insert (idempotent via unique constraint)
    insert into public.user_latent_plans (
        user_id,
        generated_for_date,
        weekly_task_pool
    )
    values (
        v_user,
        v_today,
        v_pool
    )
    on conflict (user_id, generated_for_date)
    do update set weekly_task_pool = excluded.weekly_task_pool
    returning weekly_task_pool into v_existing;

    return v_existing;
end;
$$;


ALTER FUNCTION "public"."get_or_create_latent_plan"("plan_json" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$begin
insert into public.profiles (id)
values (new.id);
return new;
end;$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_daily_plan_version"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
declare
    next_version integer;
begin
    if new.version is not null then
        return new;
    end if;

    select coalesce(max(version), 0) + 1
    into next_version
    from public.daily_plans
    where user_id = new.user_id;

    new.version := next_version;

    return new;
end;
$$;


ALTER FUNCTION "public"."set_daily_plan_version"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."ai_conversations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "title" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ai_conversations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_messages" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "conversation_id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "content" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "ai_messages_role_check" CHECK (("role" = ANY (ARRAY['system'::"text", 'user'::"text", 'assistant'::"text"])))
);


ALTER TABLE "public"."ai_messages" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ai_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "version" integer NOT NULL,
    "goal" "text" NOT NULL,
    "summary" "text",
    "plan_json" "jsonb" NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ai_plans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."analytics_events" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid",
    "event_name" "text" NOT NULL,
    "properties" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."analytics_events" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."check_ins" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "energy_level" integer,
    "notes" "text",
    "difficulty_rating" "text",
    "available_time" "text",
    "difficulty_note" "text",
    CONSTRAINT "check_ins_energy_check" CHECK ((("energy_level" >= 1) AND ("energy_level" <= 10)))
);


ALTER TABLE "public"."check_ins" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."commitment_logs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "commitment_id" "uuid" NOT NULL,
    "completed" boolean NOT NULL,
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."commitment_logs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."commitments" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "plan_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "status" "text" DEFAULT 'active'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone,
    "recurrence_type" "text",
    "target_frequency" integer,
    "due_date" timestamp with time zone,
    "goal_title" "text",
    CONSTRAINT "commitments_recurrence_type_check" CHECK (("recurrence_type" = ANY (ARRAY['daily'::"text", 'weekly'::"text", 'monthly'::"text", 'custom'::"text"]))),
    CONSTRAINT "commitments_status_check" CHECK (("status" = ANY (ARRAY['active'::"text", 'completed'::"text", 'failed'::"text", 'archived'::"text"])))
);


ALTER TABLE "public"."commitments" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."daily_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "version" integer NOT NULL,
    "parent_plan_id" "uuid",
    "generated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_current" boolean DEFAULT false NOT NULL,
    "ai_summary" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "plan_date" "date"
);


ALTER TABLE "public"."daily_plans" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."daily_tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "plan_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "estimated_minutes" integer,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "completed" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone
);


ALTER TABLE "public"."daily_tasks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "name" "text",
    "onboarding_complete" boolean DEFAULT false NOT NULL,
    "timezone" "text" DEFAULT 'America/New_York'::"text" NOT NULL,
    "motivation_style" "text" DEFAULT 'supportive'::"text" NOT NULL,
    "accountability_level" "text" DEFAULT 'medium'::"text" NOT NULL,
    "preferences" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "is_admin" boolean DEFAULT false,
    CONSTRAINT "profiles_accountability_level_check" CHECK (("accountability_level" = ANY (ARRAY['low'::"text", 'medium'::"text", 'high'::"text"]))),
    CONSTRAINT "profiles_motivation_style_check" CHECK (("motivation_style" = ANY (ARRAY['supportive'::"text", 'direct'::"text", 'aggressive'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."routine_sessions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "routine_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "started_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "completed_at" timestamp with time zone
);


ALTER TABLE "public"."routine_sessions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."routines" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "plan_id" "uuid",
    "title" "text" NOT NULL,
    "description" "text",
    "frequency" "text" DEFAULT 'daily'::"text" NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "days_of_week" "text"[],
    CONSTRAINT "routines_frequency_check" CHECK (("frequency" = ANY (ARRAY['daily'::"text", 'weekly'::"text", 'custom'::"text"])))
);


ALTER TABLE "public"."routines" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tasks" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "routine_id" "uuid" NOT NULL,
    "title" "text" NOT NULL,
    "order_index" integer NOT NULL,
    "description" "text",
    "estimated_minutes" integer,
    "one_word_description" "text",
    "frequency" "text",
    "days_of_week" "text"[],
    "ai_plan_id" "uuid"
);


ALTER TABLE "public"."tasks" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."user_latent_plans" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "generated_for_date" "date" NOT NULL,
    "weekly_task_pool" "jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."user_latent_plans" OWNER TO "postgres";


ALTER TABLE ONLY "public"."ai_conversations"
    ADD CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_messages"
    ADD CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_plans"
    ADD CONSTRAINT "ai_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ai_plans"
    ADD CONSTRAINT "ai_plans_user_id_version_key" UNIQUE ("user_id", "version");



ALTER TABLE ONLY "public"."analytics_events"
    ADD CONSTRAINT "analytics_events_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."check_ins"
    ADD CONSTRAINT "check_ins_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."commitment_logs"
    ADD CONSTRAINT "commitment_logs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."commitments"
    ADD CONSTRAINT "commitments_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."daily_plans"
    ADD CONSTRAINT "daily_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."daily_plans"
    ADD CONSTRAINT "daily_plans_user_id_version_key" UNIQUE ("user_id", "version");



ALTER TABLE ONLY "public"."daily_tasks"
    ADD CONSTRAINT "daily_tasks_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."routine_sessions"
    ADD CONSTRAINT "routine_sessions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "routine_steps_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."routines"
    ADD CONSTRAINT "routines_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_latent_plans"
    ADD CONSTRAINT "user_latent_plans_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."user_latent_plans"
    ADD CONSTRAINT "user_latent_plans_user_id_generated_for_date_key" UNIQUE ("user_id", "generated_for_date");



CREATE INDEX "idx_ai_conversations_user" ON "public"."ai_conversations" USING "btree" ("user_id");



CREATE INDEX "idx_ai_messages_conversation" ON "public"."ai_messages" USING "btree" ("conversation_id");



CREATE INDEX "idx_ai_plans_user" ON "public"."ai_plans" USING "btree" ("user_id");



CREATE INDEX "idx_analytics_events_name_created" ON "public"."analytics_events" USING "btree" ("event_name", "created_at");



CREATE INDEX "idx_analytics_events_user_created" ON "public"."analytics_events" USING "btree" ("user_id", "created_at");



CREATE INDEX "idx_check_ins_user" ON "public"."check_ins" USING "btree" ("user_id");



CREATE INDEX "idx_commitment_logs_commitment" ON "public"."commitment_logs" USING "btree" ("commitment_id");



CREATE INDEX "idx_commitments_user" ON "public"."commitments" USING "btree" ("user_id");



CREATE INDEX "idx_daily_plans_current" ON "public"."daily_plans" USING "btree" ("user_id", "is_current");



CREATE INDEX "idx_daily_plans_user_id" ON "public"."daily_plans" USING "btree" ("user_id");



CREATE INDEX "idx_daily_tasks_plan_id" ON "public"."daily_tasks" USING "btree" ("plan_id");



CREATE UNIQUE INDEX "idx_one_current_plan_per_user" ON "public"."daily_plans" USING "btree" ("user_id") WHERE ("is_current" = true);



CREATE INDEX "idx_routine_sessions_user" ON "public"."routine_sessions" USING "btree" ("user_id");



CREATE INDEX "idx_routine_steps_routine" ON "public"."tasks" USING "btree" ("routine_id");



CREATE INDEX "idx_routines_user" ON "public"."routines" USING "btree" ("user_id");



CREATE OR REPLACE TRIGGER "trg_set_daily_plan_version" BEFORE INSERT ON "public"."daily_plans" FOR EACH ROW EXECUTE FUNCTION "public"."set_daily_plan_version"();



ALTER TABLE ONLY "public"."ai_conversations"
    ADD CONSTRAINT "ai_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ai_messages"
    ADD CONSTRAINT "ai_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "public"."ai_conversations"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ai_plans"
    ADD CONSTRAINT "ai_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."analytics_events"
    ADD CONSTRAINT "analytics_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."check_ins"
    ADD CONSTRAINT "check_ins_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."commitment_logs"
    ADD CONSTRAINT "commitment_logs_commitment_id_fkey" FOREIGN KEY ("commitment_id") REFERENCES "public"."commitments"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."commitments"
    ADD CONSTRAINT "commitments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."ai_plans"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."commitments"
    ADD CONSTRAINT "commitments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."daily_plans"
    ADD CONSTRAINT "daily_plans_parent_plan_id_fkey" FOREIGN KEY ("parent_plan_id") REFERENCES "public"."daily_plans"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."daily_plans"
    ADD CONSTRAINT "daily_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."daily_tasks"
    ADD CONSTRAINT "daily_tasks_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."daily_plans"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."routine_sessions"
    ADD CONSTRAINT "routine_sessions_routine_id_fkey" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."routine_sessions"
    ADD CONSTRAINT "routine_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."tasks"
    ADD CONSTRAINT "routine_steps_routine_id_fkey" FOREIGN KEY ("routine_id") REFERENCES "public"."routines"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."routines"
    ADD CONSTRAINT "routines_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "public"."ai_plans"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."routines"
    ADD CONSTRAINT "routines_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."user_latent_plans"
    ADD CONSTRAINT "user_latent_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Users can insert their own analytics" ON "public"."analytics_events" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users can insert their own daily tasks" ON "public"."daily_tasks" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."daily_plans" "dp"
  WHERE (("dp"."id" = "daily_tasks"."plan_id") AND ("dp"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users can read own profile" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can update own profile" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id"));



CREATE POLICY "Users can view own profile" ON "public"."profiles" FOR SELECT USING (("id" = "auth"."uid"()));



CREATE POLICY "Users can view their own daily plans" ON "public"."daily_plans" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own plans" ON "public"."daily_plans" FOR SELECT TO "authenticated" USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users manage own check ins" ON "public"."check_ins" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users manage own commitment logs" ON "public"."commitment_logs" USING ((EXISTS ( SELECT 1
   FROM "public"."commitments" "c"
  WHERE (("c"."id" = "commitment_logs"."commitment_id") AND ("c"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."commitments" "c"
  WHERE (("c"."id" = "commitment_logs"."commitment_id") AND ("c"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users manage own commitments" ON "public"."commitments" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users manage own conversations" ON "public"."ai_conversations" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users manage own messages" ON "public"."ai_messages" USING ((EXISTS ( SELECT 1
   FROM "public"."ai_conversations" "c"
  WHERE (("c"."id" = "ai_messages"."conversation_id") AND ("c"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."ai_conversations" "c"
  WHERE (("c"."id" = "ai_messages"."conversation_id") AND ("c"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users manage own plans" ON "public"."ai_plans" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users manage own routine sessions" ON "public"."routine_sessions" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "Users manage own routine steps" ON "public"."tasks" USING ((EXISTS ( SELECT 1
   FROM "public"."routines" "r"
  WHERE (("r"."id" = "tasks"."routine_id") AND ("r"."user_id" = "auth"."uid"()))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."routines" "r"
  WHERE (("r"."id" = "tasks"."routine_id") AND ("r"."user_id" = "auth"."uid"())))));



CREATE POLICY "Users manage own routines" ON "public"."routines" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



ALTER TABLE "public"."ai_conversations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ai_messages" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ai_plans" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."check_ins" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."commitment_logs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."commitments" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."daily_plans" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."daily_tasks" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."routine_sessions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."routines" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."tasks" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "users_can_create_own_check_ins" ON "public"."check_ins" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "users_can_insert_own_plans" ON "public"."daily_plans" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "users_can_update_own_plans" ON "public"."daily_plans" FOR UPDATE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "users_can_update_own_tasks" ON "public"."daily_tasks" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."daily_plans" "dp"
  WHERE (("dp"."id" = "daily_tasks"."plan_id") AND ("dp"."user_id" = "auth"."uid"())))));



CREATE POLICY "users_can_view_own_check_ins" ON "public"."check_ins" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "users_can_view_own_plans" ON "public"."daily_plans" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "user_id"));



CREATE POLICY "users_can_view_own_tasks" ON "public"."daily_tasks" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."daily_plans" "dp"
  WHERE (("dp"."id" = "daily_tasks"."plan_id") AND ("dp"."user_id" = "auth"."uid"())))));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


REVOKE USAGE ON SCHEMA "public" FROM PUBLIC;
GRANT ALL ON SCHEMA "public" TO PUBLIC;








































































































































































GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."ai_plans" TO "authenticated";



GRANT ALL ON TABLE "public"."analytics_events" TO "authenticated";
GRANT ALL ON TABLE "public"."analytics_events" TO "anon";



GRANT ALL ON TABLE "public"."check_ins" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."commitments" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."daily_plans" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."daily_tasks" TO "authenticated";
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."daily_tasks" TO PUBLIC;



GRANT ALL ON TABLE "public"."profiles" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."routines" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."tasks" TO "authenticated";



GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE "public"."user_latent_plans" TO "authenticated";


































