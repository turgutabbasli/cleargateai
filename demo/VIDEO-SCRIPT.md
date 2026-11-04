# ClearGateAI: 45-second product demo

**File:** `demo/ClearGateAI-demo.html` (one self-contained file, about 480 KB, no backend and no API key needed)

## Where the content comes from

Everything inside the product screens is real output from the ClearGateAI MVP. Nothing is invented.

| On screen | Source |
|---|---|
| The 3 documents | Real PDFs made by `scripts/make-demo-pdfs.mjs` with fictional companies, uploaded to the real MVP |
| Extracted values and the 99% confidence | Real output of the Meta Model API (`muse-spark-1.3`) on those PDFs |
| Comparison table, MISMATCH badges, risk 55 AMBER, the +35 / +20 breakdown | The MVP's rules engine (`src/lib/compare.js`) |
| Detect / Explain / Recommend text, including "Hold for inspection" | Real `muse-spark-1.3` output, shown word for word |
| Step times (7.3 s, 4.8 s, 5.9 s, 0.0 s, 9.7 s; total 27.7 s) | Measured during that real run. The playback is sped up, and the screen says so. |
| 10/10 detected, 0 false alarms, 23.5 s average | The saved test-set run on the live site (cleargateai.vercel.app/tests) |

Some things are clearly labelled on screen as not being product output:

- **Demurrage counter:** labelled "Illustrative example".
- **Integration diagram:** labelled "Planned integration architecture — not yet connected to any government system".
- **80% / 30%:** labelled "Projected targets — not yet independently measured".

### Where the demo differs from the brief

- **Risk score is 55, not 87.** The MVP's scoring gives a quantity mismatch +35 and a value mismatch +20, which makes **55/100, AMBER "Needs fix"**. Showing 87 or "HIGH RISK" would contradict the real product.
- **No supplier history or fraud indicators.** These aren't in the MVP; they're future work. The risk card shows the 5 rules the MVP actually checks.
- **"AI document reading" instead of "OCR".** The MVP doesn't run a separate OCR engine. The Meta vision model reads the page images directly.
- **The recommendation is "Hold for inspection".** The brief's wording was "request corrected documentation", but this is what the model actually recommended for this shipment. The "Send fix request to importer" button is shown in the officer panel.

## How to record

1. Double-click `demo/ClearGateAI-demo.html` to open it in Chrome or Edge.
2. Press **F**, or F11, for fullscreen. The 1920×1080 stage scales to fit any screen; on a 1080p monitor in fullscreen it's pixel-exact.
3. Start your recorder (OBS: Display Capture, 1920×1080, 60 fps; or Windows **Win + Alt + R**).
4. Click **▶ START AUTO-PLAY DEMO**, or press Space, and **don't move the mouse**. The cursor hides during playback, and the control bar only appears when you move the mouse.
5. The demo stops on the final logo at 45.0 s. Stop recording, and trim the first and last half-second in your editor.

**Keys:** Space = play/pause · R = restart · C = captions on/off · F = fullscreen · ← / → = seek 1 s

**Options:**
- `?captions=1` turns on burned-in subtitles, useful for muted autoplay on X and LinkedIn.
- `?t=24` jumps to second 24, paused, for screenshots.
- `?autoplay=1` starts immediately.

**Audio:** the demo is silent. Add the voiceover below and a light music bed (−18 dB under the voice) in CapCut, Premiere or DaVinci Resolve.

**To rebuild after changing data:** `node scripts/build-demo.mjs`. It reads `demo/real-run.json`, `demo/test-run.json` and `demo/template.html`.

## Second-by-second timeline

| Time | Visual | On-screen text | Voiceover |
|---|---|---|---|
| 0:00–0:01 | Night port, cameras pushing in; containers, truck queue, red gate light flashing | ONE SMALL DOCUMENT ERROR. (word by word) | "One wrong number on one document…" |
| 0:01–0:03 | Two chips pop up: Invoice **1,000 units**, Packing List **950 units** (red) | | "…can hold a shipment at the border." |
| 0:03–0:06 | Demurrage card counts up to **$7,190** by day 5 (labelled illustrative) | THOUSANDS IN UNNECESSARY COSTS. | "And every day it waits costs real money." |
| 0:06–0:08 | Cut to the real ClearGateAI "New check" screen; the three PDFs drop into the upload boxes | New check | "ClearGateAI reads the invoice, packing list and certificate of origin…" |
| 0:08–0:09 | Cursor clicks **▶ Run check** | All 3 documents ready. | |
| 0:09–0:12 | Real step tracker ①–⑤ turns green with the real times; total 27.7 s | Real timings shown · playback sped up | "…with Meta's Muse Spark model." |
| 0:12–0:15 | AI document reading: scan beams over each page; extracted fields appear (1,000 / 950 / 1,000; $25,000 / — / $27,500; 99%) | Extracted by Meta Model API · muse-spark-1.3 | "Then it cross-checks every field…" |
| 0:15–0:18 | Comparison table: Quantity and Value rows flip to red MISMATCH; 950 and 27,500 glow | 2 CRITICAL INCONSISTENCIES DETECTED · Quantity −50 units · Value +$2,500 | "…here, fifty missing units and a $2,500 value gap." |
| 0:18–0:21 | Results page: gauge counts to **55**, AMBER "Needs fix" | Risk score | "Every point of the risk score…" |
| 0:21–0:22 | 5 rules tick in: ✕ Quantity +35, ✓ Weight, ✕ Value +20, ✓ Origin, ✓ Stamp | Every point comes from a visible rule | "…comes from a visible rule. No black box." |
| 0:22–0:24 | 🔍 DETECT lights up; both mismatches appear | Detect | "The AI copilot…" |
| 0:24–0:27 | 🧠 EXPLAIN types out the real model explanation | Explain | "…explains why it matters…" |
| 0:27–0:30 | ⚡ RECOMMEND stamps **Hold for inspection**; officer buttons below | AI only recommends. The customs officer decides. | "…and recommends the next step for the officer." |
| 0:30–0:32 | Screen dims to the tagline | AI THAT DOESN'T JUST DETECT. IT EXPLAINS. | *(beat, music only)* |
| 0:32–0:35 | Diagram: Customs portals · Logistics platforms · Trade document systems → ClearGateAI layer | An AI layer for the systems you already use · *Planned integration architecture* | "ClearGateAI is designed as an AI layer on top of existing customs and trade systems." |
| 0:35–0:37 | Arrow flows down into the outcome box | Faster, smarter document verification | |
| 0:37–0:39 | Big counters roll up | 80% LESS MANUAL VERIFICATION · 30% FEWER CLEARANCE DELAYS · *Projected targets* | "Our target: 80% less manual checking and 30% fewer clearance delays." |
| 0:38–0:40 | Measured strip slides in | MEASURED TODAY · 10/10 planted errors detected · 0 false alarms · 23.5 s avg | |
| 0:40–0:42 | Logo spins in, glow | ClearGateAI · Detect. Explain. Recommend. | "ClearGateAI." |
| 0:42–0:45 | Credits fade in | Built by the Baku Engineering University Team · Meta Hackathon · Powered by Meta Model API | "Detect. Explain. Recommend." |

## Voiceover script (about 110 words, 45 s)

> One wrong number on one document can hold a shipment at the border.
> And every day it waits costs real money.
>
> ClearGateAI reads the invoice, packing list and certificate of origin with Meta's Muse Spark model.
> Then it cross-checks every field. Here, fifty missing units and a twenty-five-hundred-dollar value gap.
>
> Every point of the risk score comes from a visible rule. No black box.
> And the AI copilot explains why it matters, and recommends the next step for the officer.
>
> ClearGateAI is designed as an AI layer on top of existing customs and trade systems.
> Our target: eighty percent less manual checking, and thirty percent fewer clearance delays.
>
> ClearGateAI. Detect. Explain. Recommend.

**Delivery:** confident and unhurried, about 150 words per minute. Pause for a beat after "costs real money" and again before "ClearGateAI. Detect. Explain. Recommend."

## Suggested post copy

> Customs paperwork errors hold cargo at the border. We built ClearGateAI at the Meta Hackathon: it reads the invoice, packing list and certificate of origin with Meta's Muse Spark, cross-checks every field, and explains what to fix before the cargo arrives. On our 12-shipment test set it caught 10/10 planted errors with 0 false alarms. 🚢 Try it: cleargateai.vercel.app
