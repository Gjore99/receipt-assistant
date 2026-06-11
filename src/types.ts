export interface ReceiptScanSummary {
  scan_id: number;
  date: string;
  vendor: string;
  currency: string;
  item_count: number;
  total_amount: number;
  created_at: string;
}

export interface LineItem {
  id: number;
  scan_id: number;
  date: string;
  vendor: string;
  item_name: string;
  original_item_name: string;
  amount: number;
  currency: string;
  category: string;
  payment_method: string;
  source_language: string;
  image_path: string | null;
  created_at: string;
}

export interface LineItemInput {
  date: string;
  vendor: string;
  item_name: string;
  original_item_name?: string | null;
  amount: number;
  currency: string;
  category: string;
  payment_method: string;
  source_language?: string | null;
  image_path?: string | null;
}

export interface ScanSaveInput {
  scan_id?: number | null;
  date: string;
  vendor: string;
  currency: string;
  payment_method: string;
  source_language?: string | null;
  image_path?: string | null;
  items: LineItemInput[];
}

export interface ScannedLineItem {
  item_name: string;
  original_item_name: string;
  amount: number;
  category: string;
}

export interface ScanResult {
  vendor: string;
  date: string;
  currency: string;
  payment_method: string;
  source_language: string;
  items: ScannedLineItem[];
}

export interface ItemFilters {
  search?: string;
  category?: string;
  vendor?: string;
  date_from?: string;
  date_to?: string;
}

export interface Summary {
  total_count: number;
  totals_by_currency: { currency: string; total: number }[];
  totals_by_category: { category: string; currency: string; total: number }[];
  totals_by_vendor: { vendor: string; currency: string; total: number }[];
}

export interface Settings {
  default_currency: string;
  gemini_api_key: string;
  gemini_model: string;
  theme: "dark" | "light";
}

export const GEMINI_MODELS = [
  { value: "gemini-2.5-flash", label: "Gemini 2.5 Flash (recommended)" },
  { value: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite (lower quota use)" },
  { value: "gemini-2.0-flash-lite", label: "Gemini 2.0 Flash Lite" },
  { value: "gemini-3-flash-preview", label: "Gemini 3 Flash Preview" },
  { value: "gemini-3.1-flash-lite-preview", label: "Gemini 3.1 Flash Lite Preview" },
] as const;

export const CATEGORIES = [
  { value: "travel", label: "Travel" },
  { value: "equipment", label: "Equipment" },
  { value: "medical", label: "Medical" },
  { value: "nutrition", label: "Nutrition" },
  { value: "grant", label: "Grant" },
  { value: "sponsor", label: "Sponsor" },
  { value: "other", label: "Other" },
] as const;

export const CURRENCIES = ["EUR", "USD", "MKD", "GBP", "CHF"] as const;

export const PAYMENT_METHODS = [
  "Cash",
  "Card",
  "Bank Transfer",
  "Grant",
  "Sponsor",
  "Other",
] as const;
