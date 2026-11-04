# ClearGateAI: AI trade document checker

ClearGateAI checks the three trade documents for one shipment (**Commercial Invoice**, **Packing List**, **Certificate of Origin**) before the cargo arrives.

1. A Meta vision model reads each document and returns structured fields.
2. Plain code compares the fields across the documents and computes a risk score.
3. A Meta model explains the findings and recommends an action.
4. The officer decides: approve, send a fix request, or hold. Every decision is logged.

ClearGateAI is decision support. It does not replace customs portals or the officer.

> All code in this repository was built during the hackathon.

## Pages

| Route | What it does |
|---|---|
| `/` | Hero, the problem, how it works, the last 3 checks |
| `/check` | Upload 3 documents (PDF/JPG/PNG, max 10 MB each) or load a sample shipment, then run the check with a live step tracker. A failed step can be retried from that step. |
| `/results/:id` | Risk gauge and breakdown, comparison table, document viewer with extracted fields and AI confidence, AI copilot (Detect/Explain/Recommend), officer decision with activity log, PDF/JSON export, re-run |
| `/history` | All saved checks with search, status and decision filters, summary cards computed from saved data, and delete |
| `/tests` | Runs a built-in set of 12 synthetic shipments through the real pipeline and saves the measured results |
| `/about` | What it is, the Meta models used at each step (read from server config), and the team |

## Run it

Requires Node 18+.

```bash
npm install
cp .env.example .env        # then set AI_API_KEY
npm run dev                 # API on :8787, web on http://localhost:5173
```

To run in production mode (one server for the API and the built frontend):

```bash
npm run build
npm start                   # http://localhost:8787
```

## Environment variables (server only)

The live deployment uses the **Meta Model API** with **Muse Spark**:

| Variable | Value | Purpose |
|---|---|---|
| `AI_API_KEY` | your Meta Model API key, `LLM\|<id>\|<secret>` (required) | Read only by `server/` and never sent to the browser |
| `AI_API_BASE_URL` | `https://api.meta.ai/v1` | OpenAI-compatible endpoint. The server calls `${base}/chat/completions`. |
| `AI_MODEL` | `muse-spark-1.3` | Meta model used for every AI step. It reads document images. |
| `PORT` | `8787` | API server port (local only) |

The older names `META_API_KEY`, `META_API_BASE_URL` and `META_MODEL` also work. Any other OpenAI-compatible endpoint works too. The provider name shown in the UI is inferred from the base URL, or you can set it with `AI_PROVIDER_NAME`.

### Vercel

`api/index.js` runs the Express app as a serverless function (see `vercel.json`). On Vercel, checks are stored in Upstash Redis when `KV_REST_API_URL` and `KV_REST_API_TOKEN` (or the `UPSTASH_REDIS_REST_*` equivalents) are set. Without them, each visitor's browser keeps its own history.

## Which Meta model does what

Only Meta models are used, through the Meta Model API (`api.meta.ai`). No OpenAI, Anthropic or Google APIs.

| Step | Model | Where |
|---|---|---|
| Document reading (vision → JSON) | `muse-spark-1.3` | `POST /api/extract` in `server/app.js`, prompt in `server/prompts.js` |
| Explanation (Detect / Explain / Recommend) | `muse-spark-1.3` | `POST /api/explain` |
| Fix-request message to the importer | `muse-spark-1.3` | `POST /api/fix-message` |

The About page and the footer show the model name the server is actually configured with.

## How the check works

**Extract.** Each document is turned into page images in the browser. PDFs are rendered with pdf.js (up to 3 pages), and the PDF text layer is sent along when there is one. The model must return only:

```json
{ "document_type", "item_description", "quantity_units", "gross_weight_kg", "total_value",
  "currency", "country_of_origin", "has_stamp_or_signature", "confidence" }
```

If the reply is not valid JSON, the server retries once. If the second reply is also invalid, the step fails and the UI shows a Retry button.

**Compare.** This is plain code in `src/lib/compare.js`:

- Quantity must be equal across all documents that state it.
- Gross weight is a mismatch if the documents differ by more than 2%.
- Value must be equal (amount and currency) wherever it appears on more than one document.
- Origin on the invoice must equal origin on the certificate (case and common aliases are normalised).
- The certificate of origin must have a stamp or signature.

**Risk score.** Points per triggered rule, capped at 100:

| Rule | Points |
|---|---|
| Quantity mismatch | +35 |
| Weight mismatch | +30 |
| Value mismatch | +20 |
| Origin mismatch | +15 |
| Missing stamp/signature | +10 |

The score maps to a status: 0–24 **GREEN** Low risk, 25–59 **AMBER** Needs fix, 60–100 **RED** High risk.

**Explain.** The model receives only the comparison result. It returns one DETECT entry per mismatch, 2–3 sentences of EXPLAIN, and one RECOMMEND out of: `Clear`, `Ask importer to fix documents`, `Hold for inspection`.

## Storage

Checks are saved by the Node server as JSON files in `server/data/checks/` (one file per check, including the page images, so a check can be re-run). The latest test run is saved in `server/data/test-run-latest.json`. Both survive page refreshes and server restarts.

If the backend is unreachable, the frontend falls back to `localStorage`. The AI steps still need the server, though.

## Sample and test documents

The sample shipments on `/check` and the 12 test shipments on `/tests` are drawn in the browser with `<canvas>` (`src/lib/sampleDocs.js`). This produces realistic invoice, packing list and certificate images for fictional companies, which then go through exactly the same pipeline as uploaded files.

| Sample | Data | Expected result |
|---|---|---|
| Clean | 300 units, 920 kg, 145,000 AED, Switzerland | No mismatches |
| Typo fix | Invoice 5,400 kg vs packing list 4,500 kg | Weight mismatch |
| Serious mismatch | Invoice 450 units / 1,800 kg vs packing list 520 units / 2,140 kg | Quantity and weight mismatches |

The test set (`src/lib/samples.js`) has 10 shipments with exactly one planted error each (two each for quantity, weight, value, origin and missing stamp) and 2 clean shipments. One of the clean shipments has a 0.4% weight difference, which is inside the 2% tolerance. Every number on the Test Results page comes from the latest real run. Nothing is hardcoded.

## Project layout

```
server/
  index.js      Express API: AI routes, storage routes, static hosting of dist/
  meta.js       Meta Llama API client (key stays here), JSON parse + one retry
  prompts.js    Prompts and output validation for each AI step
  store.js      File-based JSON storage
src/
  lib/          compare (rules + risk), pipeline, api, storage, file processing,
                sample document renderer, PDF/JSON export
  components/   Navbar, Footer, upload box, processing tracker, risk gauge, UI bits
  pages/        Home, NewCheck, Results, History, Tests, About
```

## Team

Adam Hasanov (CEO), Tariyel Jabrailov (COO), Turgut Abbasli (CTO), Ravan Guliyev (CPO).
Academic advisor: Artoghrul Qayibov, Baku Engineering University.
