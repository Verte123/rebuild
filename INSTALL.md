# Rebuild: installing on your iPhone

**What this is**

Rebuild is a small web app that builds a gym session to fit the time you have, picks exercises according to which muscle groups have recovered, prescribes weights from your own log, and charts your progress. It runs on your iPhone once installed and keeps a full copy of your data there, so it works without signal. If you set up cloud saving (step 4), it also copies your data to your own Google Firebase database whenever you have signal.

**What is in the folder**

`index.html`, `app.js`, `engine.js`, `guides.js`, `stretch.js`, `hip.js`, `food.js`, `barcode.js` and `ai.js` are the app itself. `cloud.js`, `firebase.js` and `cloud-config.js` handle cloud saving. `sw.js` and `manifest.webmanifest` let it install to the home screen and work without signal. The `icons` folder holds the app icon. (The `fonts` folder is no longer used: the app now uses the iPhone's own rounded font.) This file is only instructions and is not needed by the app.

**Step 1: put it on GitHub Pages (about ten minutes, easiest on your PC)**

Create a free account at github.com if you do not already have one. Click the plus sign at the top right, choose New repository, name it `rebuild`, leave it Public and click Create repository. On a free account GitHub Pages only publishes public repositories; that means the app's code is visible to anyone, but none of your training data is ever stored there.

On the new repository's page, click "uploading an existing file", then drag in everything inside the unzipped `rebuild` folder: all the files plus the `icons` and `fonts` folders. Click Commit changes.

Then open Settings, choose Pages in the left-hand list, and under Build and deployment set Source to "Deploy from a branch", choose the `main` branch and the `/ (root)` folder, and click Save. GitHub says publishing can take up to ten minutes. The app will then be at `https://YOUR-USERNAME.github.io/rebuild/`.

**Step 2: add it to the iPhone home screen (iOS 26)**

Open that address in Safari. Tap the three-dot button next to the address bar, then Share, then Add to Home Screen. Leave Open as Web App switched on and tap Add.

Always open Rebuild from the home-screen icon. Apple keeps a home-screen web app's storage separate from Safari's, so anything you log in a Safari tab will not appear in the installed app.

**Step 3: first use**

Open Setup and check the equipment list. Every Watson plate-loaded machine is ticked by default; untick the ones your gym does not have. Free weights and cable machines are ticked too; the Hammer Strength group is off unless you tick it. If a machine turns out to be missing mid-session, the swap button on that exercise has a "My gym doesn't have this" option that unticks it for good.

The first time you do each exercise is a calibration: start light, add weight each set, and stop at a weight you could lift for the stated reps with two or three in reserve. Rate the last set. From the next session the app sets the working weight itself.

**Step 4: cloud saving with Google Firebase (about 15 minutes, easiest on your PC)**

This is optional but recommended: it protects your history if the phone is lost and lets you sign in on another device. Firebase's free Spark plan needs no payment card. Menu names below are from Google's current documentation; if a screen looks different, the same options will be nearby.

1. Go to console.firebase.google.com and sign in with a Google account. Create a new Firebase project called `rebuild`, accept the terms and continue. You can leave Gemini and Google Analytics switched off. Click Create project.
2. In the left-hand menu open Security, then Authentication, and click Get started if asked. On the Sign-in method tab choose Email/Password, switch on the first option (Email/Password, not Email link) and click Save. Then on the Users tab click Add user and enter your email address and a password of your choosing. This is the password you will type into the app; you never need to give it to anyone else.
3. In the left-hand menu open Databases & Storage, then Firestore, and click Create database. Choose a location in or near the UK (London is europe-west2), choose Production mode, and click Create.
4. Still in Firestore, open the Rules tab, delete everything there, paste the rules below, and click Publish. They allow only your signed-in account to read or write your data.

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
    match /users/{uid}/{rest=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

5. Go back to the project's overview page and click the Web icon (`</>`). Give the app the nickname `Rebuild`, leave Firebase Hosting unticked, and click Register app. Firebase shows a block of code containing `const firebaseConfig = { apiKey: ... };`. Copy from `const firebaseConfig` down to the closing `};`. You can find it again later under the gear icon, Project settings, General, Your apps. These values identify your project and are not secret; Google's documentation says they are fine in a public repository, because the rules above do the protecting.
6. In your GitHub `rebuild` repository, open `cloud-config.js`, click the pencil (Edit) button, replace the example `const firebaseConfig = { ... };` block with the one you copied, and click Commit changes. (Alternatively, paste the block into Setup, Cloud saving on the phone; that stores it on that phone only.) GitHub will then email you that it has found a Google API key in `cloud-config.js`. This is expected, because GitHub flags every Google key in a public repository. Do not delete or replace the key, as the app needs it. Instead, at console.cloud.google.com select the `rebuild` project, open APIs & Services, then Credentials, and open the key (usually named "Browser key (auto created by Firebase)"). Check that API restrictions is set to Restrict key and that Generative Language API (Gemini) is not in the list, and leave Application restrictions at None. Then close the GitHub alert, noting that it is a Firebase web key protected by security rules.
7. On the iPhone, open Rebuild with signal, close it and open it again so it loads the new settings. Go to Setup, Cloud saving, enter the email and password from step 2 and tap Sign in. The first sign-in uploads everything already on the phone. The line at the foot of the Home screen then reads "Saved to the cloud at" and the time.

From then on every change saves on the phone first and uploads a few seconds later. With no signal the Home screen says the changes will upload automatically, and they do as soon as signal returns. Signing in on another device downloads everything. Signing out keeps the data on the phone. Erase all data, while signed in, deletes the cloud copy as well.

**Using it**

The Home tab is a dashboard: sessions this week against your weekly goal, sets, volume compared with the same point last week, your streak, your last session and latest best, and how recovered each muscle group is. The Next session panel shows what the planner suggests. Choose how many minutes you have, tap Start next session, and the day's workout opens. Each exercise has a How to button (technique cues, a specific coaching video for most exercises with a link to more videos, and, for Watson machines, a link to photos of the machine) and a Swap button offering three alternatives that do the same job, usually one machine, one free-weight and one cable option.

**Stretch tab**

The Stretch tab (also reached from the Stretch and mobility card on Home) builds a 10, 15, 20 or 30-minute session for hips, lower back and core from a library of 17 exercises, including the five from your physio at the doses they set. Each session starts with a gentle warm-up, includes at least one of your physio's strength exercises, shares the time between hips, core and lower back, and ends with a wind-down stretch. It leans away from whatever you did in your last two stretch sessions, so the mix changes each time; "Show me a different mix" reshuffles it on the day. Each exercise card has a drawing of the position (tap it for the how-to), a Timer button, a How to sheet with cues and a coaching video, a Swap button with three alternatives, and a tick to mark it done by hand.

Start stretch session runs every exercise in order: ten seconds to get into position, then each hold or set with a countdown, the side switches and rests between sets. The bar at the bottom turns blue while you are working, pips in the last three seconds and beeps when it moves on; pause and skip are on the bar. Finished stretch sessions appear in History and count on the Home card, but they do not affect the gym planner's recovery or progression.

**How it decides what you do**

The planner works out how recovered each muscle group is from when it last trained and how many sets it did, compares each group's sets over the last seven days with a weekly target, and picks an upper-body, lower-body or full-body session. Upper and lower sessions alternate between an A and a B version with different exercises, so on four sessions a week every major muscle is trained twice; on three a week it leans on full-body sessions. Push and pull sessions are available if you choose them. It then fills your time with exercises in priority order, allowing for set-up, work and rest, adds calves or core as a short superset when the week is short of them, and uses spare minutes for extra sets.

Weights follow double progression. When you hit the top of the rep range on every set, the weight goes up next time; otherwise it stays the same and you aim for one more rep per set. Falling short of the bottom of the range twice in a row drops the weight by about ten per cent. Time away from an exercise eases the weight back (about ten per cent after two weeks, twenty after four, and a fresh calibration after eight). There are no scheduled deload weeks; the easing after time away and the per-lift back-off after repeated misses do that job when you need it. Aim to finish each set with one or two reps in reserve.

**Backing up**

With cloud saving set up, your data is already copied to Firebase. Setup also has Back up to a file, which opens the share sheet so you can save to Files or iCloud Drive, and Restore from a backup. Without cloud saving, back up now and then: if the phone is lost or the app is deleted from the home screen, the data goes with it. Copy the last 14 days for Claude produces a text summary you can paste into a chat for a review of your loading.

**Updating the app later**

Upload the replacement files to the same repository, overwriting the old ones, and change the version line at the top of `sw.js` (for example to `rebuild-1.3.1`). The phone picks up the new version the next time the app is opened with signal, and the one after that shows it. Your data is unaffected.

**Known limits**

The rest and stretch timers count from timestamps, so they are correct when you return to the app, but iOS pauses web apps when the screen locks, so the beeps only sound while the app is open. Keep the screen on during a session (Setup has a switch for this; Apple added support for it in home-screen web apps in iOS 18.4). Session and stretch plans are general training guidance, not medical advice; stop anything that causes pain and check with your physio.

**Hip and lower back check**

Each morning after a Rebuild gym session, Home asks how stiff your hip and lower back are (1 = none, 10 = severe). After a day with no Rebuild session it asks "Trained yesterday?" first, so training elsewhere (rugby, a run) can be noted too. Scores, a chart with training days marked, a printable GP or physio report (Print, then Save to Files as a PDF) and a CSV file are on the Progress tab. The check can be switched off in Setup. Checks are saved with cloud saving and included in "Copy the last 14 days for Claude".

**Food diary**

The Food tab shows the day's calories, protein, carbs and fat as rings, with saturated fat, fibre and sugars, water, and alcohol units for the week against the UK guideline of 14. Use the arrows or tap the date to go back to an earlier day. Add food to each meal from your saved foods (favourites, recent and most used first), as a new food from its label (per 100 g or per serving; leave unknown values blank), as a quick add when you only know the numbers, or as a drink using NHS units and calories. Each meal can be repeated from the previous day, saved as a meal to log in one tap, or copied to today. Targets are in Setup, with a calculator (Mifflin-St Jeor or Katch-McArdle) that only changes them when you say so. Food is saved with cloud saving, one record per day, and included in "Copy the last 14 days for Claude". The diary can be exported as a CSV file from the bottom of the Food tab.

**Barcodes and Open Food Facts**

In Add food, Scan opens the camera: hold the barcode level with the line in the box and it is read on the phone itself (EAN-13, UPC-A and EAN-8, the codes on UK food). If the camera can't be used, type the numbers or read a photo. A food you have already saved is found straight away; otherwise the barcode is looked up on Open Food Facts (openfoodfacts.org), a free database of food labels. Typing a name and pressing Search (or the button under your own foods) searches Open Food Facts for UK products, with an option to include other countries. Only the barcode or the search words are sent. Products you have looked up are kept on the phone, so they work again without signal. Values come from volunteers, so the app flags products whose calories don't match their protein, carbs and fat. A barcode that isn't found opens New food with the number filled in, so it is recognised next time. Salt is now tracked too, against the NHS adult maximum of 6 g a day.

**Plate photos and meal ideas (Claude)**

Add food › Photo sends a photo of your plate to Claude, which lists each item with an estimated weight and nutrients; change the amounts or untick items, then add them. "What should I eat?" on the Food tab sends today's targets, what you have logged and the foods you usually eat, and returns three ideas that fit what is left; "I ate this" logs one. Both need your own Claude API key from console.anthropic.com, pasted into Setup › Claude. The key is stored on that phone only: it is not in cloud saving or backups, and Erase all data removes it. Each request costs a few pence on your Claude account, so set a monthly spend limit in the Console. The app uses Claude Opus 5.5 with a server-side fallback model if a request is declined. Photo estimates are rough, often 20 to 30% out.

