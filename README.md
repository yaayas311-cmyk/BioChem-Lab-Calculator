# BioChem Lab Calculator

A starter project for a manual biochemistry/spectrophotometer calculator that targets Windows desktop and Android from one web app.

## Features in this starter

- Standard-based calculation with optional blank correction:
  `(Sample Abs - Blank) / (Standard Abs - Blank) × Standard concentration`
- Factor-based calculation: `Rate (ΔAbs/min) × Factor`
- Saved Standards and Factors; edit them by test and kit
- Multiple kits per test
- Add and delete tests
- Kit leaflet image capture/upload and local storage
- Results history
- JSON backup and restore
- Offline/local-first data storage (browser localStorage in this prototype)
- Windows installer build with Electron
- Android APK build with Capacitor

## Important clinical/laboratory warning

This is a software starter and not a validated medical device or laboratory information system. Seed test names and default concentrations are placeholders/examples, not verified BioSystems kit specifications. Do **not** use calculated results for patient reporting until each kit's exact leaflet method, wavelength, reagent/sample volumes, blank handling, standard concentration, factor, units, and calculation are independently verified and the application is validated with appropriate QC and comparison testing.

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run start
```

Open the Vite URL shown in terminal (normally http://localhost:5173).

## Build Windows installer locally

On Windows:

```bash
npm install
npm run desktop:dev
```

To build installer:

```bash
npm run desktop:build
```

Installer output is in `release/`.

## Build Android APK locally

Requires Android Studio/SDK and Java 17.

```bash
npm install
npm run build
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Build on GitHub Actions

1. Create a GitHub repository.
2. Upload the complete project files and folders (including `.github/workflows`).
3. Commit and push to the `main` branch.
4. Open the repository's **Actions** tab.
5. Run **Build Windows Installer** or **Build Android APK**; workflows also run on pushes to `main`.
6. Open the completed workflow run and download its artifact.

## Data and leaflet images

Data is saved locally in the app/browser storage. Export a JSON backup before changing devices or clearing app data. Leaflet images are stored in the local data record; very large images may use significant storage. Keep leaflet photos compressed and use backups carefully.

## Next development stages

- OCR extraction from leaflet photos, with user review before applying extracted values
- More verified BioSystems tests and kit catalog IDs
- Separate leaflet/photo library per kit
- Better persistent database (IndexedDB/SQLite) instead of localStorage
- Patient/sample identifiers and printable worksheet
- Calibration curves, fixed-time, kinetic, endpoint, and multi-point methods after validation
- App icons and release signing for Windows/Android
