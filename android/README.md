# Nubi pour Android (Google Play)

L'app Android ouvre l'app web https://cns027.github.io/Suivi-b-b-/ en plein écran dans Chrome
(Trusted Web Activity, bibliothèque `androidbrowserhelper`). Les mises à jour de l'app web
arrivent donc aussi sur Android sans republier sur Google Play. Les notifications web passent par l'app.

- Identifiant : `app.nubi.bebe` (définitif une fois publié)
- Android 7 minimum (API 24), cible Android 16 (API 36)

## Compiler

Il faut le SDK Android (plateforme 36) et Gradle 8.14.

1. `local.properties` : `sdk.dir=/chemin/vers/android-sdk`
2. `signature.properties` (jamais dans le dépôt) :
   ```
   storeFile=/chemin/vers/nubi-upload.jks
   storePassword=...
   keyAlias=nubi
   keyPassword=...
   ```
3. `gradle bundleRelease assembleRelease`
   - pour Google Play : `app/build/outputs/bundle/release/app-release.aab`
   - pour installer à la main sur un téléphone : `app/build/outputs/apk/release/app-release.apk`

À chaque nouvelle version envoyée sur Google Play, augmenter `versionCode` (et `versionName`)
dans `app/build.gradle`.

## Lien entre le site et l'app (Digital Asset Links)

Pour que l'app s'affiche sans barre d'adresse, le fichier
`https://cns027.github.io/.well-known/assetlinks.json` doit contenir les empreintes SHA-256
de la clé d'importation et de la clé de signature de Google Play
(Play Console › Intégrité de l'application).
