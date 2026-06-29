# Frontend Guide — Invoice Coder UI (Svelte)

A guide for building a Svelte frontend against the `invoice coder` FastAPI backend.
Everything here is derived from the current backend code — endpoints, request/response
shapes, and status codes are accurate as of this writing.

---

## ⚠️ Read this first — backend CORS bug

The backend's CORS config has a typo that **will block your Svelte dev server**:

```python
# app/main.py
allow_origins=["http:/localhost:5173"]   # ❌ missing a slash, and Vite's default is this origin
```

It should be:

```python
allow_origins=["http://localhost:5173"]  # ✅
```

Vite (SvelteKit / Svelte+Vite) serves on `http://localhost:5173` by default. Until this is
fixed, browser requests will fail CORS preflight. Fix it on the backend before you start, or
your fetches will silently fail in the browser (they'll work from curl/Postman, which don't
enforce CORS — so don't be fooled).

---

## Backend basics

- **Base URL (dev):** `http://localhost:8000` (FastAPI/uvicorn default).
- **Router prefix:** all voucher endpoints live under `/vouchers`.
- **Interactive API docs:** `http://localhost:8000/docs` (Swagger) — great for poking at endpoints.
- **Auth:** none currently. (If that changes, add an `Authorization` header in the fetch wrapper below.)

Run the backend:

```bash
uvicorn app.main:app --reload
```

---

## Data types (TypeScript)

Mirror the backend Pydantic schemas. Drop these in `src/lib/types.ts`:

```ts
// POST /vouchers/recommend request body
export interface RecommendRequest {
  vendor_name: string;
  description: string;
}

// Returned by /recommend and /recommend-invoice
export interface Recommendation {
  company: string;
  dept_id: string;
  dept_name: string;
  acct_id: string;
  acct_name: string;
  confidence: "high" | "medium" | "low"; // string in the backend; these are the expected values
  reasoning: string;
}

// One row from GET /vouchers/search
export interface SearchResult {
  vendor_name: string;
  company: string;
  dept_id: string;
  dept_name: string;
  acct_id: string;
  acct_name: string;
  frequency: number; // how often this vendor was coded this way historically
}

// POST /vouchers/upload response
export interface UploadResult {
  message: string;
  inserted: number;
}
```

---

## API reference

### `GET /vouchers/search`

Find historical coding candidates for a vendor, grouped by coding and ranked by frequency.

- **Query params (both required):** `vendor` (string), `description` (string).
  - Note: `description` is currently required by the endpoint signature but **not used** in
    the query — only `vendor` drives the lookup. Pass an empty string if you have nothing.
- **Response:** `SearchResult[]` (max 50, ordered by `frequency` desc).

```
GET /vouchers/search?vendor=acme&description=
```

### `POST /vouchers/recommend`

Recommend a coding from vendor + description text (no file).

- **Body:** `RecommendRequest` (JSON).
- **Response:** `Recommendation`.
- **Errors:** `404` if no historical matches for the vendor.

Behavior worth surfacing in the UI:
- If a vendor is overwhelmingly coded one way historically, the backend returns that coding
  directly with `confidence: "high"` (no LLM call).
- If the LLM proposes a coding not seen in the vendor's history, the backend overrides it with
  the most-frequent historical coding and returns `confidence: "low"` — show the `reasoning`,
  it explains the fallback.

### `POST /vouchers/recommend-invoice`

Upload a **PDF** invoice → Azure Document Intelligence extracts vendor + line items → returns a coding.

- **Body:** `multipart/form-data` with a `file` field (must be a PDF).
- **Response:** `Recommendation`.
- **Errors:**
  - `415` — file is not `application/pdf`.
  - `502` — invoice analysis (Azure) failed.
  - `422` — couldn't extract vendor/description from the document.
  - `404` — no historical matches for the extracted vendor.

### `POST /vouchers/upload`

Bulk-load historical vouchers from a **CSV** (this is the training data the recommender learns from).

- **Body:** `multipart/form-data` with a `file` field (CSV).
- **Required CSV columns:** `voucherhdridx`, `vendorname`, `vendorid`, `descr`, `deptid`,
  `deptname`, `acctid`, `acctname`, `ascompanyname`.
- **Response:** `UploadResult` → `{ message, inserted }`.

---

## API client (`src/lib/api.ts`)

```ts
import type { RecommendRequest, Recommendation, SearchResult, UploadResult } from "./types";

const BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.detail ?? detail; // FastAPI puts HTTPException messages in `detail`
    } catch {
      /* non-JSON error body */
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export function searchVouchers(vendor: string, description = ""): Promise<SearchResult[]> {
  const qs = new URLSearchParams({ vendor, description });
  return fetch(`${BASE}/vouchers/search?${qs}`).then((r) => handle<SearchResult[]>(r));
}

export function recommend(body: RecommendRequest): Promise<Recommendation> {
  return fetch(`${BASE}/vouchers/recommend`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then((r) => handle<Recommendation>(r));
}

export function recommendFromInvoice(file: File): Promise<Recommendation> {
  const form = new FormData();
  form.append("file", file); // field name MUST be "file"
  return fetch(`${BASE}/vouchers/recommend-invoice`, {
    method: "POST",
    body: form, // do NOT set Content-Type — the browser sets the multipart boundary
  }).then((r) => handle<Recommendation>(r));
}

export function uploadVouchers(file: File): Promise<UploadResult> {
  const form = new FormData();
  form.append("file", file);
  return fetch(`${BASE}/vouchers/upload`, { method: "POST", body: form }).then((r) =>
    handle<UploadResult>(r),
  );
}
```

Add a `.env` in the frontend project to point at the backend:

```
VITE_API_BASE=http://localhost:8000
```

---

## Suggested UI

Three screens cover the whole backend:

1. **Code an invoice (PDF)** — primary flow.
   - A drag-and-drop / file input accepting `application/pdf`.
   - On submit, call `recommendFromInvoice(file)`, show a spinner (the Azure call + LLM can take
     a few seconds), then render the `Recommendation` card.
   - Map error messages: `415` → "Please upload a PDF", `404` → "No history for this vendor yet",
     `502`/`422` → "Couldn't read that invoice, try another file."

2. **Code by hand (text)** — fallback when there's no PDF.
   - Two inputs (`vendor_name`, `description`) → `recommend()` → same `Recommendation` card.
   - Optionally show `searchVouchers(vendor)` results as a live "historical codings" table so
     the user sees the evidence behind the recommendation.

3. **Import history (CSV)** — admin/setup flow.
   - File input → `uploadVouchers()` → toast `inserted` count.

### Rendering a Recommendation

Use `confidence` to drive a color/badge (green/amber/red) and **always show `reasoning`** — it's
how a user understands a `low`-confidence fallback. Example:

```svelte
<script lang="ts">
  import type { Recommendation } from "$lib/types";
  export let rec: Recommendation;
  const color = { high: "green", medium: "orange", low: "red" }[rec.confidence] ?? "gray";
</script>

<div class="card">
  <span class="badge" style="--c:{color}">{rec.confidence}</span>
  <dl>
    <dt>Company</dt><dd>{rec.company}</dd>
    <dt>Department</dt><dd>{rec.dept_name} ({rec.dept_id})</dd>
    <dt>Account</dt><dd>{rec.acct_name} ({rec.acct_id})</dd>
  </dl>
  <p class="reasoning">{rec.reasoning}</p>
</div>
```

---

## Gotchas checklist

- [ ] Fix the backend CORS origin typo (`http://localhost:5173`) before testing in a browser.
- [ ] Don't set `Content-Type` manually on `FormData` uploads — let the browser do it.
- [ ] The upload field name is exactly `file` for both `/upload` and `/recommend-invoice`.
- [ ] FastAPI error details come back as `{ "detail": "..." }` — surface that string to users.
- [ ] `/recommend-invoice` only accepts PDFs; `/upload` only accepts the CSV column set above.
- [ ] The `description` query param on `/search` is required but ignored — pass `""`.
