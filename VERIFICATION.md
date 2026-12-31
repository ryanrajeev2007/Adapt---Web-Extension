# Maintainer verification

## Scope

This contribution adds an optional guided profile flow and a developer-only workflow for pre-rendered ElevenLabs narration. It does not replace arbitrary webpage read-aloud with cloud synthesis. Existing browser speech and content scripts are unchanged.

| Check | Result |
| --- | --- |
| Nine fixed questions match existing profile checkbox IDs | Pass |
| No additional extension permissions, remote host permissions or worker | Pass |
| Draft answers, backward navigation and explicit review | Pass |
| Approved clip selection; reject stale, unapproved and injected paths | Pass |
| Unavailable recording / manifest fallback to local speech | Pass |
| Stop cancels old playback and suppresses stale fallback | Pass (mock playback) |
| ElevenLabs endpoint and model/preset request construction | Pass (mock HTTP) |
| Failed HTTP request does not retry automatically | Pass (mock HTTP) |
| Review workflow and SHA-256 integrity / tamper checks | Pass (mock audio) |
| JavaScript syntax | Pass |
| Fixed catalog dry run | 11 clips / 1,022 characters; no network requests |
| Real ElevenLabs API generation and human listening | Pending; no credentials available |
| Packaged audio verification | 0/11 approved; intentionally incomplete |
| Manual Chromium installation, visual and playback checks | Pending |

Tests: `node --test tests/questionnaire.test.cjs` (11 passed). Tests use mocked responses and synthetic MP3-like bytes, not real speech. They establish orchestration behavior, not ElevenLabs service availability, codec quality or actual browser playback.

## Pre-merge checklist

- [ ] Confirm the nine prompts and prototype wording with the upstream maintainer.
- [ ] Confirm voice selection and redistribution rights.
- [ ] Generate 11 MP3 files with the developer-side tool and listen to every clip.
- [ ] Approve reviewed clips and run `node scripts/generate-audio.cjs --verify` (must report 11/11).
- [ ] Load unpacked in Chromium. Enable Adapt, open the profile, and walk through all nine questions.
- [ ] Verify yes/no/back/replay/stop/exit, tab navigation and focus; confirm preferences persist only after explicit review and Save Profile.
- [ ] Verify recorded audio plays in an offline browser; confirm text and local voice fallback when clips are absent.
- [ ] Verify the existing webpage read-aloud and supported styling features still work; no claim that prototype preferences are functional.
- [ ] Inspect DevTools Network: no calls to ElevenLabs from the extension.
- [ ] Confirm no credential or unreviewed recording is tracked.

Leave the pull request as draft until these checks are complete.
## 2026-12-29 update

The earlier pending audio and browser status above is superseded by this smoke test.

ElevenLabs generated 11 clips with Bella; the clips were reviewed and the verification tool reported 11/11 approved. The questionnaire tests passed 11/11.

In Brave, the unpacked build played the intro. Stop, Replay, Start, Back and Exit worked. All nine questions advanced; mixed answers mapped to review checkboxes. Save Profile persisted the selections across reload. Test selections were restored afterward.

With DevTools set to Offline, the intro and first question played from local MP3s. The Network panel showed the local stylesheet and those MP3s, with no ElevenLabs requests during this exercise.

Blocking the first question's MP3 left the question readable and showed an audio-unavailable message. Local speech was not observed in this test; its availability remains unverified. The blocking rule and offline setting were removed afterward.

At that point, webpage styling and read-aloud effects had not been verified; see the later smoke test below. Confirm wording and voice redistribution rights with the maintainer before merge.

## Page accessibility repair

The popup Text Size and Contrast buttons were static markup with no handlers. The content script read only the initial profile, ignored accessibilityEnabled, and never subscribed to saved changes. Its contrast rule could put white text on a white page; its read-aloud extractor checked detached clones for layout visibility, discarding readable content.

Popup controls now persist bounded scaling and contrast in adaptProfile. The content script replaces its stylesheet on relevant local storage changes, removes it when paused, and cancels speech/removes its control when disabled. Read aloud extracts from live visible blocks without removing page elements. Profile Save preserves the popup scale and additional fields; guided setup still requires Review and Save. Prototype controls are labeled coming soon.

Regression tests use Node VM execution of the actual popup, profile and content scripts with mocked Chrome storage, DOM and speech. They cover popup-to-page updates, boundaries/reversal, legacy profiles, all supported styling flags, toggle removal/restoration, initial storage races, profile scale preservation, explicit questionnaire review/save, read-aloud extraction/cancellation and settings navigation. These are behavioral mocks, not a rendering engine or real browser speech.

Result: `node --test tests/*.test.cjs` passed 19/19 (eight new accessibility regressions and all 11 existing questionnaire/audio tests). Syntax checks passed for the changed popup, profile and content scripts; `git diff --check` passed. No dependencies or permissions were added.

In a macOS Brave smoke test of the unpacked build, Text Size + enlarged example.com from 100% to 115% and persisted after reload; minus returned it to 100%. High contrast changed the page background, pause removed styling, and re-enable reapplied it; Default restored the page. High contrast also produced a dark palette with readable main text and links on the IANA reserved-domains page. With Read content aloud enabled in a temporary profile, the floating control spoke the start of example.com and the IANA title; clicking again stopped speech. The preference was reset afterward.

These are limited smoke tests, not coverage of all sites, layouts, speech, or edge cases. CSS zoom scales the whole layout and contrast replaces background colors and images, which may hide icons. Protected pages, shadow DOM, and subframes remain outside coverage. The separately packed CRX has not been installation-tested; non-store installation may be blocked. Kokoro is not included.