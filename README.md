# DERA – Dialog-Enabled Resolving Agents

A reference implementation of the **DERA** framework from the paper on improving LLM outputs in safety-critical domains (e.g. healthcare) using a structured dialog between two agent roles: a **Researcher** and a **Decider**.

## What is DERA?

DERA uses the conversational ability of large language models to refine outputs through **agent–agent dialog** instead of a single prompt or a fixed chain. Neither agent “knows” the ideal answer; they collaborate to catch errors, fill gaps, and improve factual accuracy.

- **Decider** – Produces the initial draft, responds to feedback, decides what to accept or reject, and writes the final output. It has full authority over the result.
- **Researcher** – Reviews the Decider’s output (and often the original input). It points out hallucinations, omissions, and important missing pieces, and suggests changes. It does not edit the draft itself.

They take turns until the Researcher is satisfied (e.g. sends `[STOP]`) or a maximum turn count is reached. For some tasks, a shared **scratchpad** records agreed edits so the Decider can apply them in one final revision.

## What This Project Is

This repo is a **Bun + Express + OpenAI** implementation of DERA. It exposes REST endpoints for three clinical-style tasks:

1. **Medical conversation summarization** – Turn a doctor–patient transcript into a structured summary (e.g. Demographics, Positives/Negatives/Unknowns, History). Uses a scratchpad and up to 15 dialog turns; supports an optional “corruption” mode for evaluation.
2. **Care plan generation** – Generate a physician-facing care plan (Medications, Referrals, Tests, Lifestyle, Supportive Care) from a transcript. Scratchpad, up to 15 turns, done token `[DONE]`.
3. **Open-ended medical QA** – Answer medical questions (with optional multiple-choice options). Uses self-consistency (multiple samples + voting), up to 3 dialog turns, and no scratchpad.

## Tech Stack

- **Runtime / server:** [Bun](https://bun.sh), [Express](https://expressjs.com)
- **LLM:** [OpenAI API](https://platform.openai.com) (e.g. GPT-4)
- **Language:** TypeScript

## Project Structure

```
├── client/          # Optional frontend (e.g. Next.js / UI for trying endpoints)
├── server/           # DERA API
│   ├── src/
│   │   ├── index.ts        # Express app, CORS, routes
│   │   ├── config.ts       # Model, max tokens, max turns (env overrides)
│   │   ├── openai/         # OpenAI client (singleton, from env)
│   │   ├── dera/           # Core workflow + types
│   │   ├── agents/         # Decider & Researcher (prompt-agnostic API calls)
│   │   ├── tasks/          # Summarization, care plan, QA (prompts + config)
│   │   ├── prompts/        # Placeholder / appendix-style prompts
│   │   └── routes/         # POST /api/summarize, /api/care-plan, /api/qa
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
└── README.md
```

## Getting Started

### Prerequisites

- [Bun](https://bun.sh) installed
- An [OpenAI API key](https://platform.openai.com/api-keys)

### Setup

1. **Clone and install**

   ```bash
   cd DERA-paper-implementation
   cd server && bun install
   ```

2. **Environment**

   Copy the example env and set your key:

   ```bash
   cp server/.env.example server/.env
   # Edit server/.env and set OPENAI_API_KEY=sk-...
   ```

3. **Run the server**

   ```bash
   cd server
   bun run dev    # watch mode
   # or
   bun run start  # single run
   ```

   By default the server listens on **http://localhost:3000**. Use `PORT` in `.env` to change it.

## API Endpoints

All endpoints expect **JSON** and return **JSON**. Use `Content-Type: application/json`.

### 1. Summarization

**`POST /api/summarize`**

Summarize a medical-style conversation into structured sections.

**Request body:**

```json
{
  "transcript": "Doctor: What brings you in? Patient: Headache for three days..."
}
```

Optional (for evaluation): `"corruptionLevel": "low" | "medium" | "high"` to inject synthetic errors into the initial draft before dialog.

**Response:** `{ "summary", "dialogLog", "scratchpad" }`

---

### 2. Care plan

**`POST /api/care-plan`**

Generate a care plan from a conversation.

**Request body:**

```json
{
  "transcript": "Doctor: What brings you in? Patient: ..."
}
```

**Response:** `{ "carePlan", "dialogLog", "scratchpad" }`

---

### 3. Medical QA

**`POST /api/qa`**

Answer an open-ended medical question; optional multiple-choice options.

**Request body:**

```json
{
  "question": "A 45-year-old presents with fatigue and bruising. Labs show prolonged PT/aPTT, normal platelets. Most likely diagnosis?"
}
```

With options:

```json
{
  "question": "What is the best next step?",
  "options": ["Order MRI", "Start anticoagulation", "Repeat CBC", "Refer to hematology"]
}
```

**Response:** `{ "answer", "dialogLog", "voteDistribution"?: { ... } }`

---

### Errors

- **400** – Missing or invalid body (e.g. empty `transcript` or `question`). Response: `{ "error": "..." }`.
- **500** – Server or OpenAI error (e.g. missing `OPENAI_API_KEY`). Response: `{ "error": "..." }`.

## Configuration

In `server/.env` (or environment):

| Variable | Default | Description |
|----------|---------|-------------|
| `OPENAI_API_KEY` | (required) | OpenAI API key |
| `OPENAI_MODEL` | `gpt-4` | Model name |
| `MAX_TOKENS` | `512` | Max tokens per completion |
| `MAX_SUMMARY_TURNS` | `15` | Max dialog turns for summarization |
| `MAX_CARE_PLAN_TURNS` | `15` | Max dialog turns for care plan |
| `MAX_QA_TURNS` | `3` | Max dialog turns for QA |
| `QA_SELF_CONSISTENCY_COUNT` | `5` | Number of samples for QA voting |
| `PORT` | `3000` | Server port |

## Testing the API

With the server running, use **Postman**, **curl**, or any HTTP client.

**Example (summarization):**

```bash
curl -X POST http://localhost:3000/api/summarize \
  -H "Content-Type: application/json" \
  -d '{"transcript": "Doctor: How are you? Patient: I have a headache and some dizziness."}'
```

Responses can take tens of seconds because each request runs multiple GPT-4 calls (initial draft, dialog turns, final revision). The server logs the Researcher/Decider dialog to the console when you run `bun run dev`.

## Scratchpad (Summarization & Care Plan)

The **scratchpad** is a shared text buffer that stores edits the Decider has **agreed to** during the dialog. The Researcher only suggests; the Decider replies and may add items like “Remove X from section Y” or “Add Z to Medications” inside `[SCRATCHPAD: ...]`. The workflow parses these and appends them. The final prompt includes the full scratchpad so the Decider produces one revised output that applies all agreed changes. QA does not use a scratchpad; it uses the dialog history and self-consistency voting instead.

## License and Paper

This code is a reimplementation of the DERA framework described in the paper. For the original method, datasets, and prompts, see the paper and its appendix. The open-ended MedQA dataset is available on the paper’s GitHub.
