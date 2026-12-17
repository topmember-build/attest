# Attest demo film: voiceover cue sheet

- Silent film: `attest-demo.mp4` (50.68 s, 1280x720, 25 fps, burned-in captions).
- Voiced reference: `attest-demo-vo.mp4` (same cut, recorded narration aligned to the captions).

The cue times below are the actual caption changes measured from the final film. If you record your own voiceover, place each line at the "Caption in" time and finish before "Say by". The voiced reference is a recorded take; lines 4, 5, 7 and 9 are lightly time-fitted with pause trimming and small tempo adjustments so they land inside these windows.

## Cues

| # | Caption in | Say by | On-screen caption | Spoken line |
|---|---:|---:|---|---|
| 1 | 0:00.60 | 0:03.65 | Every repo makes promises about itself. | Every repo makes promises about itself. |
| 2 | 0:03.80 | 0:08.10 | Its README. Its docs. Its config reference. | Its README. Its docs. Its config reference. |
| 3 | 0:08.24 | 0:12.40 | Attest reads an entire repository in one request to SubQ Savant. | Attest reads an entire repository in one request to SubQ Savant. |
| 4 | 0:12.56 | 0:17.45 | 797 files. 1.85M tokens in context. One request. | 797 files. 1.85 million tokens. One request. |
| 5 | 0:17.60 | 0:22.50 | Every extracted doc claim, scored. 92 grounded claims. | Every extracted doc claim, scored against the code. 92 grounded claims. |
| 6 | 0:22.64 | 0:28.05 | 8 claims the code disagrees with at this snapshot. | Eight disagree at this snapshot. Each verdict cites both lines. |
| 7 | 0:28.20 | 0:33.70 | Docs say Python 3.11+. setup.py says >= 3.10. | Docs say Python 3.11 or newer. setup.py says 3.10 or newer. |
| 8 | 0:33.84 | 0:39.65 | Ablation: same model, same claims, top 8 code chunks instead of the whole repo. | Same model. Same claims. Top eight code chunks, not the whole repo. |
| 9 | 0:39.80 | 0:45.60 | Retrieval misses contradictions. Disagreeing code rarely shares the doc's words. | Retrieval caught three of eight. Full context, all eight. Disagreeing code rarely shares the doc's words. |
| 10 | 0:45.76 | 0:49.40 | Run it on your repo: github.com/topmember-build/attest | Run it on your repo. Link in the post. |

Line 4 is the tight one: starting it with "Celery:" makes the line about 6.5 s, longer than the 4.9 s window. Leave "Celery:" out and keep the read brisk; the screen already shows the celery report. Lines 5, 7 and 9 are also long; do not add words.

## Spoken and TTS spellings

The recorded reference follows these exact strings, and they are also known to synthesize cleanly:

1. `Every repo makes promises about itself.`
2. `Its read-me. Its docs. Its config reference.`
3. `Attest reads an entire repository in one request to Sub Q Savant.`
4. `Seven ninety-seven files. One point eight five million tokens. One request.`
5. `Every extracted doc claim, scored against the code. Ninety-two grounded claims.`
6. `Eight disagree at this snapshot. Each verdict cites both lines.`
7. `Docs say Python three point eleven or newer. Setup dot pie says three point ten or newer.`
8. `Same model. Same claims. Top eight code chunks, not the whole repo.`
9. `Retrieval caught three of eight. Full context, all eight. Disagreeing code rarely shares the doc's words.`
10. `Run it on your repo. Link in the post.`

Other spellings: `SubQ` -> "Sub Q" (or "SubQ" if your TTS reads it as "sub-cue"); `3.11` -> "three point eleven"; `3.10` -> "three point ten"; `README` -> "read-me"; `Attest` -> "uh-TEST".

## Delivery notes

- Calm and factual, like reporting a result, not selling. Let the finding in the middle land.
- Slight beat before "Each verdict cites both lines" and before "Full context, all eight".
- Say "disagree" and "at this snapshot". Do not say the docs lied or are wrong.
- The voice may lead a caption by a fraction of a second. The captions are fixed; the audio is what has to fit.
- Do not add Clipchamp auto-captions over the burned-in ones.
- If you add a music bed, keep it well under the voice (around -24 dB).

## Shorter alternate (if the read feels rushed)

Same caption-in times; say-by is the next caption change minus about 0.15 s.

| # | Caption in | Spoken line |
|---|---:|---|
| 1 | 0:00.60 | Every repo makes promises about itself. |
| 2 | 0:03.80 | Its README, its docs, its config reference. |
| 3 | 0:08.24 | Attest reads the whole repo in one request to SubQ Savant. |
| 4 | 0:12.56 | 797 files, 1.85 million tokens, one request. |
| 5 | 0:17.60 | Every extracted doc claim scored against the code. 92 grounded claims. |
| 6 | 0:22.64 | Eight disagree. |
| 7 | 0:28.20 | Docs say Python 3.11 plus. setup.py says 3.10 plus. |
| 8 | 0:33.84 | Same claims, top eight code chunks instead of the whole repo. |
| 9 | 0:39.80 | Retrieval caught three of eight. Full context caught all eight. |
| 10 | 0:45.76 | Run it on your repo. Link in the post. |

## Using Clipchamp

1. To use the recorded narration, attach `attest-demo-vo.mp4` as-is and skip the rest.
2. To record your own, create a new video and import the silent `attest-demo.mp4`. It has no audio track, so there is nothing to mute.
3. Record each line as its own clip at the "Caption in" time and make sure it ends before "Say by". For TTS, make one clip per line at speed 1.0x; if a line spills, try 1.05x to 1.1x before cutting words.
4. Preview from 0:00. The last word should finish by about 0:49.4, before the caption box leaves at 0:49.52 and the film ends at 0:50.68.
5. Export as MP4 and save it as `attest-demo-vo.mp4` (replace the recorded one) or a new filename. If you use a new filename, update the README link and push.
