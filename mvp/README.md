# ClearGateAI

Catch the error before it costs you.

ClearGateAI checks import documents **before** the goods are shipped. You add a commercial invoice, a packing list and, if you have one, a certificate of origin. Four agents read them, find what does not agree, and draft a message to the supplier. You approve every message yourself.

**AI reads, fixed rules decide.** The language model never decides whether two numbers match and never calculates the risk score.

| Agent | Uses AI | Job |
|---|---|---|
| Reader | yes | Copies the fields from each document as they are printed |
| Matcher | no | Compares the values with fixed rules |
| Challenger | yes | Asks what a customs inspector may ask. Never changes the score |
| Fixer | yes | Drafts the message to the supplier |

## Run it

You need Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local     # then add your key
npm run dev                    # http://localhost:3000
```

Get a key at https://aistudio.google.com/api-keys and set these in `.env.local`:

| Variable | Value |
|---|---|
| `GEMINI_API_KEY` | Your Google AI Studio key. Used on the server only. |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` (tested). It must accept PDF and image input and structured JSON output. |

| Command | What it does |
|---|---|
| `npm test` | Unit tests. No AI calls. |
| `npm run e2e` | Runs samples A, B and C, the corrected packing list and a document with hidden orders through the live API |
| `npm run demo:record` | The same, and saves the results in `data/demo` |
| `npm run samples` | Creates the sample PDFs again |
| `npm run typecheck`, `npm run build` | Checks and builds |

## Saved results for a live presentation

- `http://localhost:3000/?demo=1` shows saved results for the examples. After the page is open it needs no internet.
- Without `?demo=1` the examples use the live API. If it fails or takes longer than 30 seconds, the button "Show saved result" appears.
- Saved data always has a visible "Saved result" label. The Matcher and the risk score still run on it.

## Deploy to Vercel

1. Import the Git repository in Vercel.
2. Set **Root Directory** to `mvp`. Vercel finds Next.js by itself.
3. Add `GEMINI_API_KEY` and `GEMINI_MODEL` under Settings, Environment Variables.
4. Deploy.

## Where things are

```
app/api/check       receives the files and streams the agent steps
app/api/message     writes the supplier message in another language
components/         the three screens
lib/llm.ts          the only file that talks to the AI provider
lib/agents/         reader, matcher, challenger, fixer
lib/orchestrator.ts runs the agents and records each step
lib/numbers.ts      turns printed numbers into numbers (1,200.50 and 1.200,50)
lib/score.ts, lib/fine.ts
data/demo           saved results
```

## Known limits

- **No login and no usage limit.** Anyone with the link of a public deployment uses your API key. Protect the deployment or watch your quota.
- **The free tier allows 15 requests per minute** for `gemini-3.5-flash-lite` (December 2026). One check with three documents uses about 5, so about 3 checks per minute. When the limit is reached the app says so. For a live presentation, use a paid key or `?demo=1`.
- **Total value is not compared between documents**, only the arithmetic inside each document. The table shows the values for reference.
- **"1.200" with nothing else to go by** is read as 1200, with medium confidence. Other numbers in the same document usually settle it.
- **Line quantities are not compared one by one**, only the totals. A total that is not printed is not calculated.
- **Names and countries** are compared after simple cleaning. A name written in another alphabet counts as different.
- **An empty HS code on a packing list is reported as a low finding**, although many real packing lists do not have one.
- The app was tested on typed sample documents. Bad scans, handwriting and long documents were not tested, and no accuracy number was measured.
- Files are sent to Google for reading. On the free tier Google may use them to improve its products, so use sample documents only.
