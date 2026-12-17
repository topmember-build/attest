# Attest demo film: voiceover cue sheet

- Silent film: `attest-demo.mp4` (51.36 s, 1280x720, 25 fps, burned-in captions).
- Voiced reference: `attest-demo-vo.mp4` (same cut, narration aligned to the captions).

The cue times below are the actual caption changes measured from the final film. The first version of this sheet was built from the intended edit times and was off by 0.6 s on line 3, 0.5 s on line 7, 0.8 s on line 8 and 1.7 s on line 9. A voiceover placed at those old times will not sync. Use the times here.

The "Say by" time is the next caption change minus about 0.15 s. Finish the line before it. The voiced reference uses a synthetic narration voice and gently time-fits lines 3, 4, 7 and 9 to make them land inside these windows.

## Cues (primary)

| # | Caption in | Say by | On-screen caption | Spoken line |
|---|---:|---:|---|---|
| 1 | 0:01.1 | 0:04.15 | Every repo makes promises about itself. | Every repo makes promises about itself. |
| 2 | 0:04.3 | 0:08.65 | Its README. Its docs. Its config reference. | Its README. Its docs. Its config reference. |
| 3 | 0:08.8 | 0:13.15 | Attest reads an entire repository in one request to SubQ Savant. | Attest reads an entire repository in one request to SubQ Savant. |
| 4 | 0:13.3 (start 0:13.05 if you can) | 0:17.35 | 797 files. 1.85M tokens in context. One request. | 797 files. 1.85 million tokens. One request. |
| 5 | 0:17.5 | 0:23.15 | Every checkable doc claim, scored. 92 grounded claims. | Every checkable doc claim, scored against the code. 92 grounded claims. |
| 6 | 0:23.3 | 0:28.75 | 9 claims the code disagrees with at this snapshot. | Nine disagree at this snapshot. Each verdict cites both lines. |
| 7 | 0:28.9 | 0:34.25 | Docs say Python 3.11+. setup.py says >= 3.10. | Docs say Python 3.11 or newer. setup.py says 3.10 or newer. |
| 8 | 0:34.4 | 0:40.15 | Ablation: same model, same claims, top 8 code chunks instead of the whole repo. | Same model. Same claims. Top eight code chunks, not the whole repo. |
| 9 | 0:40.3 | 0:46.05 | Retrieval misses contradictions. The code that disagrees shares no words with the doc. | Retrieval caught three of nine. Full context, all nine. Disagreeing code rarely shares the doc's words. |
| 10 | 0:46.2 | 0:50.4 | Run it on your repo: github.com/topmember-build/attest | Run it on your repo. Link in the post. |

Line 4 is the tight one: the old script started it with "Celery:" but that makes the line about 6.5 s, longer than the 4.2 s window. Drop "Celery:" and keep the read brisk. The screen is already the Celery report. Lines 7 and 9 are also long; do not add words.

## Spoken and TTS spellings

The voiced reference was synthesized with these exact strings, so they are known to read correctly:

1. `Every repo makes promises about itself.`
2. `Its read-me. Its docs. Its config reference.`
3. `Attest reads an entire repository in one request to Sub Q Savant.`
4. `Seven ninety-seven files. One point eight five million tokens. One request.`
5. `Every checkable doc claim, scored against the code. Ninety-two grounded claims.`
6. `Nine disagree at this snapshot. Each verdict cites both lines.`
7. `Docs say Python three point eleven or newer. Setup dot pie says three point ten or newer.`
8. `Same model. Same claims. Top eight code chunks, not the whole repo.`
9. `Retrieval caught three of nine. Full context, all nine. Disagreeing code rarely shares the doc's words.`
10. `Run it on your repo. Link in the post.`

Other spellings: `SubQ` -> "Sub Q" (or "SubQ" if your TTS reads it as "sub-cue"); `3.11` -> "three point eleven"; `3.10` -> "three point ten"; `README` -> "read-me"; `Attest` -> "uh-TEST".

## Delivery notes

- Calm and factual, like reporting a result, not selling. Let the finding in the middle land.
- Slight beat before "Each verdict cites both lines" and before "Full context, all nine".
- Say "disagree" and "at this snapshot". Do not say the docs lied or are wrong.
- The voice may lead a caption by a fraction of a second. The captions are fixed; the audio is what has to fit.
- Do not add Clipchamp auto-captions over the burned-in ones.
- If you add a music bed, keep it well under the voice (around -24 dB).

## Shorter alternate (if the read feels rushed)

Same caption-in times; say-by is the next caption change minus about 0.15 s.

| # | Caption in | Spoken line |
|---|---:|---|
| 1 | 0:01.1 | Every repo makes promises about itself. |
| 2 | 0:04.3 | Its README, its docs, its config reference. |
| 3 | 0:08.8 | Attest reads the whole repo in one request to SubQ Savant. |
| 4 | 0:13.3 | 797 files, 1.85 million tokens, one request. |
| 5 | 0:17.5 | Every doc claim scored against the code. 92 grounded claims. |
| 6 | 0:23.3 | Nine disagree. |
| 7 | 0:28.9 | Docs say Python 3.11 plus. setup.py says 3.10 plus. |
| 8 | 0:34.4 | Same claims, top eight code chunks instead of the whole repo. |
| 9 | 0:40.3 | Retrieval caught three of nine. Full context caught all nine. |
| 10 | 0:46.2 | Run it on your repo. Link in the post. |

## Using Clipchamp

1. To use the synthetic narration, attach `attest-demo-vo.mp4` as-is and skip the rest.
2. To record your own, create a new video and import the silent `attest-demo.mp4`. It has no audio track, so there is nothing to mute.
3. Record each line as its own clip at the "Caption in" time and make sure it ends before "Say by". For TTS, make one clip per line at speed 1.0x; if a line spills, try 1.05x to 1.1x before cutting words.
4. Preview from 0:00. The last word should finish by about 0:50.4, before the film ends at 0:51.36.
5. Export as MP4 and save it as `attest-demo-vo.mp4` (replace the synthetic one) or a new filename. If you use a new filename, update the README link and push.

## Copy caveat after the audit

Line 5 says "every checkable doc claim". The scan extracts claims with the model; it does not enumerate every claim in every doc file. If the copy is corrected (for example "Every extracted claim, scored"), this film must be re-cut and this cue sheet re-timed before recording against it.
