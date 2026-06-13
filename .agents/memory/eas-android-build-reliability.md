---
name: EAS Android build reliability (ks-solar)
description: Why the standalone Android APK fails to build or crashes on launch, and the durable rules that keep it green.
---

# EAS Android build reliability (ks-solar Expo app)

Multiple consecutive `eas build --profile preview --platform android` runs failed with
Gradle "build failed (unknown error)" or built-but-crash-on-launch. Each failure had a
distinct native-config root cause; fixing one revealed the next. The durable rules:

## Rules (each one was a real failure cause)

- **`google-services.json` must be present** at `artifacts/ks-solar/google-services.json`
  with a client whose `package_name` matches `com.kssolar.app`. `expo-notifications`
  turns on the Google Services Gradle plugin, which hard-fails the build if the file is
  missing. A structurally-valid placeholder is enough to BUILD (push delivery needs a
  real Firebase project later). Must NOT be gitignored — EAS needs it in the upload.
  **Why:** this was the persistent "unknown error" that survived several other fixes.

- **Keep native plugins/deps limited to modules actually imported.** Anything that ships
  native code is autolinked and compiled even if unused, enlarging the build surface and
  adding failure points. `expo-camera` was present (plugin + dep) but never imported and
  was removed; `expo-image-picker`'s `launchCameraAsync` already covers camera capture
  and only needs the `CAMERA` permission.

- **No React Compiler.** Remove `babel-plugin-react-compiler` from babel.config.js AND
  `reactCompiler: true` from app.json experiments. The beta compiler crashes Metro during
  the Gradle JS-bundle step. Double-wiring (both places) is especially fatal.

- **`newArchEnabled: false`.** New Architecture is unstable for this dependency set.

- **No `react-native-maps`.** Replaced with WebView + Leaflet (`LiveMapModal.native.tsx`);
  react-native-maps without a Google Maps API key crashed on launch.

- **Pin exact native versions to the Expo SDK** via `expo install`; drift breaks Gradle.

## How to verify BEFORE burning an EAS build
- `pnpm exec expo config --type prebuild --json` must exit 0 and show
  `android.googleServicesFile` populated — this evaluates every config plugin and surfaces
  misconfig locally (fast) instead of after a multi-minute cloud build.
- `pnpm --filter @workspace/ks-solar run typecheck` must pass.
- Confirm the Expo web bundle has no "Unable to resolve module" lines in the workflow log.

## Crash-on-launch hardening (already in place — keep it)
- `ErrorBoundary` wraps the whole tree in `app/_layout.tsx`.
- Every native module touch (background location task, push-token registration, Haptics,
  SecureStore, localStorage/window) is `Platform.OS` guarded and/or try/caught, including
  module-level `TaskManager.defineTask` and `setNotificationHandler`.
