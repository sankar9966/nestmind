# NestMind V2 — Appium Mobile E2E Suite (Node.js)

Standalone Node.js Appium + WebdriverIO end-to-end test suite for the NestMind mobile app (`com.nestmind.app`).

## Setup

```bash
cd appium-tests
npm install
```

## Run Against a Live Appium Server (Android / iOS)

1. Start Appium server in a terminal:
   ```bash
   npx appium
   ```
2. Build/install the Android APK (`npx eas-cli build --profile preview --platform android`) or launch an Android emulator / iOS simulator.
3. Run the E2E suite:
   ```bash
   # Android
   APPIUM_LIVE=1 ANDROID_APP_PATH=/path/to/nestmind.apk npm run test:android

   # iOS
   APPIUM_LIVE=1 IOS_APP_PATH=/path/to/nestmind.app npm run test:ios
   ```

## Contract & Route Verification (CI / No Emulator Mode)

```bash
npm run test:verify
```
