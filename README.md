# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Reminders

On iOS and Android, reminders are opt-in, including when running in a simulator or emulator. Settings lets you choose separate times for the morning check-in and evening plan. The weekly recap reminder is set for Sunday at 9:00 a.m. local time and can be turned off. The app combines an earlier daily reminder within an hour with the weekly reminder.

Reminders are scheduled locally only when this device knows they are relevant. They may stop if you do not open the app, and changes made on another device may not be reflected until this device reconnects. Notification permission can also be managed in device settings.

## Adaptive check-ins

Check-ins consider completed and incomplete tasks in the previous seven local calendar days, alongside your feedback and today's capacity. Missing days are not treated as failures. Suggested changes to recurring tasks are shown separately for review and can be declined; accepted changes shape future daily plans. Recurring adjustments require at least two days with tasks and are spaced at least seven days apart, so a single difficult day or the same history does not repeatedly escalate or reduce the plan.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

3. Run the local speckit scaffolding

   ```bash
   npm run speckit
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
