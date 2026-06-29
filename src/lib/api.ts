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
    throw new HttpError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

// Carries the HTTP status so the UI can map codes (415/404/502/422) to friendly copy.
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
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
