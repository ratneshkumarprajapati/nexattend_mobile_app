# NexAttend Mobile Presence App

Production-oriented React Native TypeScript client for trusted student presence signals.

## What This App Implements

- JWT login, refresh-token retry, secure logout, and encrypted session persistence.
- Device registration with stable device identity, metadata collection, and non-MAC fingerprinting.
- WiFi presence detection for `Library_WiFi` with duplicate connect/disconnect suppression.
- Background monitoring through `react-native-background-fetch` and `react-native-background-actions`.
- Hourly heartbeat while connected to campus WiFi.
- Event payload nonce and proof fields so the backend can reject replayed or forged mobile requests.
- Redux Toolkit and RTK Query architecture split by auth, device, presence, and heartbeat domains.

## API Contracts

The RTK Query layer calls:

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /devices/register`
- `POST /presence/connect`
- `POST /presence/disconnect`
- `POST /presence/heartbeat`

The backend should publish RabbitMQ events after accepting requests:

- `presence.connected`
- `presence.disconnected`
- `presence.heartbeat`

Mobile clients should not publish directly to RabbitMQ. They call the NexAttend backend, and the backend validates JWT, registered device trust, nonce freshness, timestamp skew, and device proof before queue publication.

## Security Notes

- Access and refresh tokens are stored in encrypted storage.
- The per-device secret is stored in Keychain/Keystore and never sent directly.
- Device registration sends `proofSeedHash`.
- Presence events send `nonce`, `timestamp`, and `proof`.
- Backend verification should enforce short timestamp skew, one-time nonce usage, device trust status, and JWT/student/device ownership.
- MAC address is collected only if the platform exposes it. Attendance must not depend on MAC address.

## Native Setup Checklist

Install dependencies:

```sh
npm install
```

Create or attach React Native native projects, then run CocoaPods for iOS:

```sh
npx react-native init NexAttend --version 0.75.4
cd ios && pod install
```

Copy this `src/`, `App.tsx`, `index.js`, and config files into the native project if you used `react-native init` separately.

Android permissions to add in `android/app/src/main/AndroidManifest.xml`:

```xml
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
<uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
```

iOS requirements:

- Add location usage strings to `Info.plist`.
- Enable Access WiFi Information capability.
- Enable Background Modes as appropriate for fetch.
- Test SSID access on a real device; simulators usually cannot provide WiFi SSID.

## Configuration

Edit [src/application/config.ts](src/application/config.ts) for:

- `apiBaseUrl`
- `campusWifiSsid`
- heartbeat and scan intervals
- connect/disconnect debounce windows

## Development Commands

```sh
npm run typecheck
npm run lint
npm run android
npm run ios
```

## Architecture

```text
src/
├── app/                 app config and root screen switcher
├── components/          reusable UI primitives
├── features/
│   ├── auth/            login screen and auth state
│   ├── device/          registration state
│   ├── heartbeat/       heartbeat policy
│   └── presence/        dashboard and presence state
├── hooks/               app hooks for monitoring controls
├── services/
│   ├── api/             RTK Query and JWT refresh
│   ├── auth/            secure storage
│   ├── background/      background fetch and foreground service
│   ├── device/          metadata and stable identity
│   ├── permissions/     runtime permission requests
│   ├── presence/        connect/disconnect/heartbeat engine
│   ├── security/        device proof generation
│   └── wifi/            NetInfo and SSID access
├── store/               Redux store and typed hooks
├── types/               API and config contracts
└── utils/               time and nonce helpers
```
