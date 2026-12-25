# Belt Quest

A Six Sigma quiz game for a commute or a lunch break. Pick a belt (White, Yellow, Green or Black), answer 12 questions, build a streak, and try to beat your best.

Four belts, a scoreboard, challenge codes, a day streak and two Android home screen widgets. It works offline, with no account or tracking.

**[See all features and how to add the widgets](FEATURES.md)**

## Download for Android

**[⬇ Download BeltQuest.apk](https://github.com/petekcs/belt-quest/releases/latest/download/BeltQuest.apk)** (Android 10 or newer)

1. Open the link on your phone and download the file.
2. Open it, and when Android asks, allow your browser to install apps.
3. Tap **Install**.

This is a direct download, not from an app store, so Android may warn you about it.

## Screenshots

<img src="docs/01-belts.png" width="240" alt="Belt menu"> <img src="docs/02-question.png" width="240" alt="A question with its answer"> <img src="docs/03-score.png" width="240" alt="Score screen"> <img src="docs/04-widget.png" width="240" alt="Streak and question of the day widgets">

## Build the Android app

With Android Studio installed:

```bash
cd android
./gradlew assembleDebug
```

The APK appears in `android/app/build/outputs/apk/debug/`.

For a download version signed with your own key, create one once (it asks you to choose a password):

```bash
"/Applications/Android Studio.app/Contents/jbr/Contents/Home/bin/keytool" -genkeypair -v -keystore ~/beltquest-release.jks -alias beltquest -keyalg RSA -keysize 4096 -validity 10000
```

Then run `android/release.sh`. It asks for the password and does not store it. Never commit the key, and keep a backup: updates must be signed with the same one.

## Run it in a browser

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. iOS is planned for later.

## Add or change questions

Edit `js/questions.js`. Each row is the question, the right answer, three wrong answers and the reason.

The questions are written for practice. This is not an official exam or certification, and belt syllabuses differ between training bodies.

## Licence

[MIT](LICENSE): use it, change it and share it.
