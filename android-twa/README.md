# Spectropy Android APK

This project packages `https://www.spectropy.com/` as a Trusted Web Activity. The Android package ID is `com.spectropy.lms`. The site continues to supply the app's screens and content.

The signed private installer is `Spectropy-LMS-release.apk`. It is excluded from Git. The signing key is `android-release.keystore`, also excluded from Git; keep a secure backup of it and its password. Later APK updates must use the same package ID and signing key, with a higher version code.

Before sharing the APK as a browser-free app, deploy `frontend/public/.well-known/assetlinks.json` to `https://www.spectropy.com/.well-known/assetlinks.json`. Android checks that file against the APK's signing certificate. Until the file is live, the app opens the site in a Custom Tab with browser controls.

To rebuild, install Bubblewrap and Android build tools, then run `bubblewrap build` from this directory with `BUBBLEWRAP_KEYSTORE_PASSWORD` and `BUBBLEWRAP_KEY_PASSWORD` set. On Windows, Bubblewrap's signer can fail when the Java path contains spaces. In that case, sign `app-release-unsigned-aligned.apk` using Android's `apksigner` tool. Verify the resulting APK with `apksigner verify --verbose --print-certs` and confirm its certificate matches `assetlinks.json`.

The installer was generated for private testing. Test installation, sign-in, course navigation, media, downloads, and back navigation on an Android device before distributing it to clients.
