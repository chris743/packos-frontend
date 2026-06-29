// Types mirroring the backend Pydantic schemas (app/schemas/vouchers.py).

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
  descriptions: string[]; // distinct invoice descriptions seen for this coding
}

// POST /vouchers/upload response
export interface UploadResult {
  message: string;
  inserted: number;
}
