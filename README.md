# Adapt

**The web adapts to you.** Adapt is a Chromium Manifest V3 accessibility extension that stores individual accessibility preferences locally and applies supported adjustments to web pages.

## Installation

1. Clone or download this repository.
2. Open `chrome://extensions` (or the corresponding Chromium browser extension page).
3. Enable Developer mode and select **Load unpacked**.
4. Select the repository root.
5. Open Adapt, enable accessibility, and open its profile page.

## Accessibility setup

The profile supports manual selection and a guided, nine-question setup. The guided flow maps directly to the existing profile fields: larger text, spacing, dyslexia-friendly font, read aloud, contrast, larger buttons, reduced motion, simpler pages, and voice assistant.

Select **Start guided setup**, answer the fixed questions, and use **Review preferences** followed by **Save Profile**. Back, replay, stop and exit controls are available. Exiting before review does not change the existing selections. Text remains available without audio.

Simpler pages and voice assistant are stored prototype preferences, not fully implemented features. Ordinary web-page read aloud retains the existing browser speech engine.

The popup Text Size buttons save 100–160% scaling in 15% steps (existing Larger text profiles start at 115%). Scaling uses page zoom so fixed-pixel text grows too; images and layout grow with it. Minus returns to the site's default. Contrast switches between the site's colors and a dark high-contrast palette. The accessibility toggle pauses all Adapt page styling and read aloud without clearing preferences. Saved changes apply to already-loaded content scripts as well as future pages; profile Save preserves the popup scale while Larger text remains selected.

After updating or loading the unpacked extension, reload existing web tabs once so they receive the current content script. Browser-internal pages, extension stores and other protected pages cannot be modified. Shadow DOM and iframe content are not covered. Site-specific layouts and CSS can still limit these adjustments.

## Offline narration

Guided setup is designed for individually reviewed ElevenLabs recordings, bundled as local MP3 assets. No ElevenLabs API calls are made by the extension. No account, key, backend, microphone permission or additional extension host permission is required for narration. Only a developer-side tool submits the fixed English prompt text to ElevenLabs. Web page content and user answers are not sent by this tool.

The prompt catalog is in `profile/questions.js`. There are 11 clips covering nine questions, an introduction and completion. The manifest contains 11 approved recordings. If a recording is unavailable, the guided flow uses an available local English system voice or visible text.

Narration generated with [ElevenLabs](https://elevenlabs.io/).

### Maintainer's recording workflow

Use Node.js 22+ and an ElevenLabs voice you are authorized to use. Check the provider's terms and your plan's distribution rights before committing recordings.

```sh
node scripts/generate-audio.cjs --dry-run
node --test tests/questionnaire.test.cjs
```

Set `ELEVENLABS_API_KEY` privately in your shell (prefer a restricted key) and `ELEVENLABS_VOICE_ID` to the desired voice ID. Never embed a key in the extension or commit one.

```sh
node scripts/generate-audio.cjs --generate all
```

This makes billable requests for the fixed catalog using Eleven v3. Listen to each unreviewed MP3 in `assets/audio/pending/`: verify exact words, pronunciation, natural pacing, intelligibility, no truncation and consistent volume. If a clip is unsatisfactory, regenerate its ID, for example:

```sh
node scripts/generate-audio.cjs --generate question.largeText --force
```

After listening and approving all 11 recordings:

```sh
node scripts/generate-audio.cjs --approve all
node scripts/generate-audio.cjs --verify
git add assets/audio/en assets/audio/manifest.json
git commit -m "assets: add reviewed guided setup narration"
```

Approval is an explicit human step, not a claim by the generator about audio quality. The approved manifest records exact text, model, voice ID and SHA-256 hashes. Pending recordings, review metadata and credentials remain untracked. Verification fails if any recording is missing, stale or altered. The existing browser reading feature is separate from the guided setup narration.

## Verification

See [VERIFICATION.md](VERIFICATION.md) for test results, limitations and the maintainer's pre-merge checklist.

Run all regression tests with `node --test tests/*.test.cjs`. They require no installed dependencies.

## Credits

Adapt is the original work of the upstream project contributors. Guided questionnaire and offline narration contribution proposed by Harinarayanan R. (@hxr4), with AI-assisted implementation and verification. The existing interface and web transformations remain the upstream project's work.
