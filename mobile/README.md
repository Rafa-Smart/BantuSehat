# HEALTY Mobile

A new Flutter project.

## Getting Started

The application uses Flutter with a Supabase-authenticated FastAPI backend.

## Android release signing

Release builds require a dedicated upload/release keystore. Never sign a release
with the debug keystore, and never commit the keystore or its passwords.

Create a key once and keep the resulting keystore in a protected location:

```bash
keytool -genkey -v \
  -keystore android/app/healty-release.jks \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias healty-upload
```

Create the ignored file `android/key.properties`:

```properties
storeFile=app/healty-release.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=healty-upload
keyPassword=YOUR_KEY_PASSWORD
```

For CI, provide `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` as protected environment
secrets. A release build intentionally fails with an actionable message if
signing is not configured. Obtain the production app-signing SHA-1 from Google
Play App Signing after enabling Play App Signing; keep debug and release OAuth
Android clients registered separately when their fingerprints differ.

Production builds must use HTTPS for both `HEALTY_API_URL` and `SUPABASE_URL`.
The app rejects HTTP service URLs in release builds so bearer tokens and medical
requests cannot silently fall back to cleartext transport. HTTP is allowed only
for localhost and Android emulator loopback during development; use an HTTPS
development tunnel when testing from a physical device.

## Patient account deletion

Signed-in patients can choose **Hapus akun dan data** from the account menu and
must type `HAPUS AKUN`. The backend accepts deletion only when the current
Supabase session contains a verified interactive authentication event from the
last five minutes. If it asks you to sign in again, use **Keluar**, sign in, and
repeat the deletion. The backend removes private scan objects before deleting
the Auth user and its cascading patient records; a failed Storage cleanup stops
the operation so it can be retried. Verify the flow on Supabase staging before
collecting real patient data.

A few resources to get you started if this is your first Flutter project:

- [Learn Flutter](https://docs.flutter.dev/get-started/learn-flutter)
- [Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Flutter learning resources](https://docs.flutter.dev/reference/learning-resources)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
