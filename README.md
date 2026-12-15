# IBM Screening Form – Resume Auto-Filler

Upload a resume PDF, let AI auto-fill the IBM screening form, complete the remaining fields by hand, and
download the finished form as a PDF.

The app is split in two:

| Part | Tech | Responsibility |
| --- | --- | --- |
| `frontend/` | Next.js 15, React, Tailwind, shadcn/ui | UI, form + validation, PDF download (browser print). **No AI keys or SDKs.** |
| `backend/` | Node.js, Express, TypeScript | `POST /api/extract`: PDF upload → text extraction → LLM with a Groq → Gemini → OpenRouter fallback chain. Holds all API keys. |

## Folder structure

```
IBM_Screening_Form-main/
├── frontend/                  # Next.js app (UI only)
│   ├── src/
│   │   ├── app/               # page.tsx (upload), layout, form-schema.ts, globals.css
│   │   ├── components/        # application-form.tsx (form + Download), file-upload-field, ui/
│   │   ├── hooks/
│   │   └── lib/               # api.ts (calls the backend), utils, placeholder images
│   ├── apphosting.yaml        # Firebase App Hosting config
│   ├── components.json, tailwind.config.ts, postcss.config.mjs, next.config.ts
│   ├── package.json, tsconfig.json
│   └── .env.example           # NEXT_PUBLIC_API_URL
├── backend/                   # Express + TypeScript API
│   ├── src/
│   │   ├── index.ts           # server, CORS, /api/health
│   │   ├── routes/extract.ts  # POST /api/extract (multer, 10 MB, PDF only)
│   │   ├── services/pdfText.ts
│   │   ├── services/llm/
│   │   │   ├── common.ts      # prompt, errors, timeout fetch, JSON parsing/validation
│   │   │   ├── groq.ts
│   │   │   ├── gemini.ts
│   │   │   ├── openrouter.ts
│   │   │   └── index.ts       # fallback chain
│   │   └── schema/formSchema.ts
│   ├── scripts/testFallback.ts
│   ├── Dockerfile, .dockerignore
│   ├── package.json, tsconfig.json
│   └── .env.example
├── docs/blueprint.md
├── package.json               # optional: runs both apps with `concurrently`
├── .gitignore
└── README.md
```

## How it works

1. The user drops a PDF on the page (`frontend/src/app/page.tsx`).
2. `frontend/src/lib/api.ts` sends it as `multipart/form-data` (field `file`) to
   `${NEXT_PUBLIC_API_URL}/api/extract`.
3. The backend checks the file (PDF only, max 10 MB), extracts its text with `pdf-parse`, and runs the
   provider fallback chain. Every provider gets the same JSON-only prompt.
4. The model's JSON is cleaned up (code fences stripped), parsed and validated with zod. Missing fields
   become `""`, and responsibilities are normalized to `[{ text }]`.
5. The frontend pre-fills the form with the result. The user edits and completes it, then clicks
   **Print** (`window.print()` with print CSS) and picks "Save as PDF" to download the form.

## Local setup

Requirements: Node.js 20 or newer.

```bash
# 1. Backend
cd backend
cp .env.example .env        # then add your API keys
npm install
npm run dev                 # http://localhost:5000  (tsx watch)

# 2. Frontend (new terminal)
cd frontend
cp .env.example .env.local  # NEXT_PUBLIC_API_URL=http://localhost:5000
npm install
npm run dev                 # http://localhost:9002
```

Or, from the repo root, run both at once:

```bash
npm run install:all
npm run dev
```

Check the backend: `curl http://localhost:5000/api/health` returns
`{"status":"ok","providers":["groq","gemini","openrouter"]}`. The list shows only the providers that have
a key configured.

### Scripts

| Where | Script | What it does |
| --- | --- | --- |
| backend | `npm run dev` | `tsx watch src/index.ts` |
| backend | `npm run build` / `npm start` | `tsc` → `node dist/index.js` |
| backend | `npm run test:fallback` | Offline fallback tests with mocked providers (no keys needed) |
| backend | `npm run test:fallback:live` | Real APIs: invalid Groq → Gemini; invalid Groq + Gemini → OpenRouter |
| frontend | `npm run dev` / `build` / `start` | Next.js |

## Environment variables

### backend/.env

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port to listen on (injected automatically by Cloud Run / Render / Railway) |
| `ALLOWED_ORIGINS` | `http://localhost:9002,http://localhost:3000` | Comma-separated frontend origins allowed by CORS (`*` = any) |
| `LLM_PROVIDER_ORDER` | `groq,gemini,openrouter` | Order in which providers are tried |
| `LLM_TIMEOUT_MS` | `25000` | Timeout for one attempt (one provider/key/model), via AbortController |
| `LLM_TOTAL_TIMEOUT_MS` | `60000` | Time limit for the **whole** fallback chain. When it runs out, no further attempts are made and the API returns **504** |
| `GROQ_API_KEYS` | – | Comma-separated Groq keys |
| `GROQ_MODEL` | `openai/gpt-oss-120b,qwen/qwen3.8-27b` | Groq model(s) |
| `GEMINI_API_KEYS` | – | Comma-separated Gemini keys (`GEMINI_API_KEY` is also accepted) |
| `GEMINI_MODEL` | `gemini-2.5-flash,gemini-3.5-flash-lite` | Gemini model(s) |
| `OPENROUTER_API_KEYS` | – | Comma-separated OpenRouter keys |
| `OPENROUTER_MODEL` | `google/gemma-4-31b-it:free,z-ai/glm-5.3:free,meta/muse-ember-1.1:free` | OpenRouter model(s) |
| `ALLOW_FREE_MODELS` | `false` | Set to `true` to allow OpenRouter `:free` models. When not `true`, they are dropped. If no OpenRouter model is left, OpenRouter is skipped as if it had no key. |
| `OPENROUTER_SITE_URL` | – | Optional `HTTP-Referer` header for OpenRouter |

Every `*_MODEL` variable can list several models, comma-separated, tried in order. This matters most for
OpenRouter: `:free` models are often rate-limited upstream or retired without notice. To find current
free models, see <https://openrouter.ai/models?q=free>.

> **Privacy: free OpenRouter models.** Providers behind `:free` models may log prompts and use them for
> training. Here the prompt contains the candidate's resume (name, contact details, PAN, work history).
> That is why `ALLOW_FREE_MODELS` defaults to `false`. With the default `OPENROUTER_MODEL` (all `:free`)
> and `ALLOW_FREE_MODELS=false`, OpenRouter is skipped. To use OpenRouter in production, either
> configure a paid model (for example `meta-llama/llama-3.3-70b-instruct`) or explicitly accept the risk
> with `ALLOW_FREE_MODELS=true`.

### frontend/.env.local

| Variable | Example | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:5000` | Backend base URL. Inlined at **build time**. |

Real `.env` files are git-ignored. Only the `.env.example` files are committed.

## AI provider fallback

`backend/src/services/llm/index.ts` tries providers in `LLM_PROVIDER_ORDER`:

```
Groq (text)  ──fail──▶  Gemini (PDF inline)  ──fail──▶  OpenRouter (text)  ──fail──▶  502 "All AI providers failed"

(whole chain limited to LLM_TOTAL_TIMEOUT_MS ──exceeded──▶  504 "AI extraction took too long. Please try again.")
```

- **Input per provider.** Groq and OpenRouter only accept text, so they get the text that `pdf-parse`
  extracted. Gemini gets the PDF itself as inline base64, so it also handles scanned PDFs.
- **Scanned PDFs.** If the extracted text is shorter than 100 characters, Groq and OpenRouter are skipped
  and the request goes straight to Gemini.
- **Keys and models.** Each provider can have several keys, and each key is tried with each configured
  model in turn:
  - 401/403 (invalid or expired key): skip to the provider's next key.
  - 429 (rate limit or quota): try the next model, then the next key.
  - 5xx, network error, timeout (25 s), invalid/unparseable JSON, other 4xx: try the next model, then
    the next **provider**.
  - Missing key, or no usable model (only `:free` models while `ALLOW_FREE_MODELS` is off): the provider
    is skipped.
- **Total time limit.** A deadline of `LLM_TOTAL_TIMEOUT_MS` (default 60 s) is set when extraction
  starts. Before every attempt the remaining time is checked: if none is left, the chain stops with a
  504 even if providers, keys or models remain. Otherwise that attempt gets
  `min(LLM_TIMEOUT_MS, remaining)` ms.
- **JSON mode** is used everywhere: `response_format: { type: "json_object" }` for Groq/OpenRouter, and
  `responseMimeType: "application/json"` for Gemini. If an OpenRouter model rejects JSON mode with a
  400, it is retried once without it.
- **Logging.** Every attempt is logged with provider, key **index** and model, for example
  `[llm] groq key #0 (openai/gpt-oss-120b): FAILED [auth] ...`. Keys themselves are never logged
  and are redacted from error messages.

### API

`GET /api/health` → `{ "status": "ok", "providers": ["groq", "gemini"], "freeModelsAllowed": false }`

`providers` lists the providers that have a key and at least one usable model.

`POST /api/extract` (multipart, field `file`, one PDF, max 10 MB)

| Status | Body |
| --- | --- |
| 200 | `{ "success": true, "data": { ...form fields }, "provider": "groq" \| "gemini" \| "openrouter" }` |
| 400 | `{ "success": false, "error": "No file uploaded..." }` |
| 413 | `{ "success": false, "error": "File too large (max 10 MB)" }` |
| 415 | `{ "success": false, "error": "Only PDF files (application/pdf) are accepted" }` |
| 502 | `{ "success": false, "error": "All AI providers failed", "details": [{ "provider", "keyIndex", "reason", "message" }] }` |
| 504 | `{ "success": false, "error": "AI extraction took too long. Please try again." }` |

### Testing the fallback

```bash
cd backend
npm run test:fallback        # 20 offline checks: 401, 429 key rotation, 5xx, timeout, bad JSON, scanned PDF,
                             # total time limit, ALLOW_FREE_MODELS, ...
npm run test:fallback:live   # uses the real keys in backend/.env, swapping in invalid keys to force fallback
```

## Deployment

### Backend → Google Cloud Run / Render / Railway

A `backend/Dockerfile` is provided (multi-stage build, runs `node dist/index.js`, honours `PORT`).

**Cloud Run**

```bash
cd backend
gcloud run deploy ibm-screening-backend \
  --source . --region asia-south1 --allow-unauthenticated \
  --set-env-vars "ALLOWED_ORIGINS=https://your-frontend.web.app,GROQ_API_KEYS=...,GEMINI_API_KEYS=...,OPENROUTER_API_KEYS=..."
```

For production, prefer Secret Manager for the keys
(`--set-secrets GROQ_API_KEYS=groq-keys:latest,...`).

**Render / Railway:** create a service from the repo with root directory `backend`. Pick the Docker
runtime, or use Node with build command `npm ci && npm run build` and start command `npm start`. Add the
API key variables, and set `ALLOWED_ORIGINS` to your frontend URL.

> **Free hosts sleep.** Free tiers on Render, Railway and similar hosts (and Cloud Run with min
> instances = 0) stop the server after a period of inactivity. The first request then has to wait for a
> cold start, which can take 30–60 s or more. The frontend helps with this:
> - It calls `GET /api/health` as soon as the page loads (`wakeBackend()`), so the server starts
>   waking up while the user picks a file.
> - `/api/extract` has a 90 s timeout. On a network error or timeout it shows "Server is waking up,
>   retrying…" and retries once.
>
> For consistently fast responses, use a paid instance or keep one instance always on.

### Frontend → Vercel or Firebase App Hosting

**Vercel:** import the repo and set **Root Directory** to `frontend`. Add `NEXT_PUBLIC_API_URL` with the
backend URL (no trailing slash), then deploy.

**Firebase App Hosting:** create a backend with app root directory `frontend`. Set `NEXT_PUBLIC_API_URL`
in `frontend/apphosting.yaml` (it must be available at `BUILD`), then deploy.

After deploying the frontend, add its URL to the backend's `ALLOWED_ORIGINS`.
