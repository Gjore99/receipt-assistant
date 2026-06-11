# AI-Powered Multi-Lingual Receipt Accountant 🧾🤖

A standalone, high-performance desktop application engineered to extract, parse, and serialize unstructured transaction data from multi-lingual receipts or PDFs into clean, Excel-style relational ledgers. Built using React, TypeScript, and a native Rust-powered Tauri shell.

## 🚀 Key Architectural Features

- **Asymmetric Line-Item Parsing:** Integrates intelligent OCR pipelines with custom LLM mapping to extract individual products, services, and costs from receipt images or documents, converting them into single-row entries.
- **Dynamic Model Picker & Quota Fallback Matrix:** Leverages Gemini 2.5 Flash as a default. Features an automated cascading fallback layer to prevent rate-limit boundaries on free accounts (cascading through Flash Lite and experimental branches seamlessly).
- **Excel-Style Ledger Interface:** Renders data inside a structured sheet with alphanumeric column indexes (A–I), an authentic green spreadsheet accounting header grid, alternating row shading, live double-click inline edits, and target row/session deletion engines.
- **Zero-Latency Data Export:** Features running filtered total bars (calculating live spending by shop, currency, and category) alongside rapid CSV generation and optimized clipboard formatting for native copying and pasting into Microsoft Excel or Google Sheets.

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Tailwind CSS
- **Runtime Shell:** Tauri (Rust backend communication)
- **AI Engine:** Google Gemini API (with heic2any for client-side iPhone photo rendering)

## 📦 Local Installation & Development

```bash
# Clone the repository
git clone <your-github-link-here>

# Install node dependencies
npm install

# Run the Tauri desktop development server
npm run tauri:dev
```

### API key setup

Your Gemini API key is stored locally and is **never** committed to Git. Configure it in one of two ways:

1. **In-app:** Open **Settings** and paste your key.
2. **Environment (optional):** Copy `src-tauri/.env.example` to `src-tauri/.env` and set `GEMINI_API_KEY`.

---

**License:** Add your license here before publishing.
