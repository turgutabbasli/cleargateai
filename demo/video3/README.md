# ClearGateAI: 3-minute product video

| File | What it is |
|---|---|
| `ClearGateAI-3min.mp4` | The final video: 1920×1080, 30 fps, 3:09, H.264 + AAC. Voice at about −15 LUFS. |
| `ClearGateAI-3min.srt` | English captions. Upload them as closed captions on X, LinkedIn or YouTube. |
| `script.txt` | The narration script |
| `vo.mp3` | The raw ElevenLabs voiceover ("Bryan – Charismatic & Professional", `eleven_v4`) |
| `mix.m4a` | The final audio: voice plus "Aylex – Evolution" (freetouse.com), with the music ducked under the voice |
| `ClearGateAI-3min.html` | The animation timeline the video was rendered from |

## What's real and what's labelled

The product screens show a real ClearGateAI run on the Meta Model API (`muse-spark-1.3`). It covers these documents (fictional companies):

- **Commercial invoice:** 1,000 units, $25,000
- **Packing list:** 950 units
- **Certificate of origin:** $27,500

Everything on those screens comes from that run:

- the extracted values and the 99% confidence
- the comparison table and the risk score of 55 (AMBER)
- the copilot's Detect / Explain / Recommend text, including "Hold for inspection"
- the AI-drafted fix-request message
- the step times, which are real; playback is sped up, and the screen says so

The test-results figures (10/10 errors detected, 0 false alarms, 23.5 s average) come from the run saved on cleargateai.vercel.app/tests.

Three things on screen are labelled because they aren't product output:

- **Demurrage counter:** "Illustrative example".
- **Integration diagram:** "Planned integration architecture — not yet connected".
- **80% / 30%:** "Projected targets — not yet independently measured".

## Rebuilding

1. Run `node scripts/build-video3.mjs`. It reads `words.json`, which has the whisper.cpp word times of `vo.mp3`. Every animation is anchored to a spoken word.
2. Render the frames from `ClearGateAI-3min.html?render=1` with headless Chrome by stepping `window.__seek(t)` at 30 fps, and pipe them into ffmpeg.
3. Mux the frames with `mix.m4a`.

**Music licence:** freetouse.com tracks are free to use. Their usual condition is a credit line, so add "Music: Aylex – Evolution (freetouse.com)" to the post description.
