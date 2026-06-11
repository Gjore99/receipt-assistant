import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteLineItem,
  deleteScan,
  exportCsv,
  getDataDir,
  getSettings,
  getSummary,
  listLineItems,
  listScans,
  listVendors,
  updateSettings,
} from "./api";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { Dashboard } from "./components/Dashboard";
import {
  IconChart,
  IconExport,
  IconGear,
  IconPlus,
  IconReceipt,
  IconSearch,
} from "./components/Icons";
import { ReceiptForm } from "./components/ReceiptForm";
import { ReceiptSpreadsheet } from "./components/ReceiptSpreadsheet";
import { ScanHistory } from "./components/ScanHistory";
import { SettingsPanel } from "./components/SettingsPanel";
import { SpreadsheetTotals } from "./components/SpreadsheetTotals";
import type { ItemFilters, LineItem, ReceiptScanSummary, Settings, Summary } from "./types";
import { CATEGORIES } from "./types";
import { downloadTextFile } from "./utils";
import "./App.css";

type Tab = "dashboard" | "spreadsheet" | "add" | "settings";

const NAV: { id: Tab; label: string; icon: typeof IconChart }[] = [
  { id: "dashboard", label: "Summary", icon: IconChart },
  { id: "spreadsheet", label: "Spreadsheet", icon: IconReceipt },
  { id: "add", label: "Scan Receipt", icon: IconPlus },
  { id: "settings", label: "Settings", icon: IconGear },
];

function applyTheme(theme: Settings["theme"]) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute(
    "content",
    theme,
  );
}

function App() {
  const [tab, setTab] = useState<Tab>("spreadsheet");
  const [items, setItems] = useState<LineItem[]>([]);
  const [vendors, setVendors] = useState<string[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [filteredSummary, setFilteredSummary] = useState<Summary | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [dataDir, setDataDir] = useState("");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [editingItem, setEditingItem] = useState<LineItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [deleteScanId, setDeleteScanId] = useState<number | null>(null);
  const [scans, setScans] = useState<ReceiptScanSummary[]>([]);
  const [exporting, setExporting] = useState(false);

  const filters: ItemFilters = useMemo(
    () => ({
      search: search || undefined,
      category: categoryFilter,
      vendor: vendorFilter,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [search, categoryFilter, vendorFilter, dateFrom, dateTo],
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemList, vendorList, summaryData, filteredData, settingsData, dir, scanList] =
        await Promise.all([
          listLineItems(filters),
          listVendors(),
          getSummary({}),
          getSummary(filters),
          getSettings(),
          getDataDir(),
          listScans(),
        ]);
      setItems(itemList);
      setVendors(vendorList);
      setScans(scanList);
      setSummary(summaryData);
      setFilteredSummary(filteredData);
      setSettings(settingsData);
      setDataDir(dir);
      applyTheme(settingsData.theme === "light" ? "light" : "dark");
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    applyTheme("dark");
    void refresh();
  }, [refresh]);

  async function confirmDeleteRow() {
    if (deleteId === null) return;
    await deleteLineItem(deleteId);
    setDeleteId(null);
    await refresh();
  }

  async function confirmDeleteScan() {
    if (deleteScanId === null) return;
    await deleteScan(deleteScanId);
    setDeleteScanId(null);
    await refresh();
  }

  async function handleExport() {
    setExporting(true);
    try {
      const csv = await exportCsv(filters);
      const stamp = new Date().toISOString().slice(0, 10);
      await downloadTextFile(`expense-items-${stamp}.csv`, csv);
    } finally {
      setExporting(false);
    }
  }

  function openScan() {
    setEditingItem(null);
    setTab("add");
  }

  const hasApiKey = Boolean(settings?.gemini_api_key?.trim());

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">
            <IconReceipt size={22} />
          </div>
          <div>
            <p className="brand-title">Receipt Accounting</p>
            <p className="brand-subtitle">Line-item tracking</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`nav-item ${tab === id ? "active" : ""}`}
              onClick={() => {
                if (id === "add") openScan();
                else setTab(id);
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <p>One row per item</p>
          <p>v0.3.0</p>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h1>
              {tab === "spreadsheet" && "Expense Spreadsheet"}
              {tab === "dashboard" && "Summary"}
              {tab === "add" && (editingItem ? "Edit Item" : "Scan Receipt")}
              {tab === "settings" && "Settings"}
            </h1>
            <p className="topbar-subtitle">
              {tab === "spreadsheet" &&
                `${items.length} line item${items.length === 1 ? "" : "s"} · filter to see spending`}
              {tab === "dashboard" && "All-time overview"}
              {tab === "add" &&
                (editingItem
                  ? "Update a single spreadsheet row"
                  : "Each product on the receipt becomes its own row")}
              {tab === "settings" && "API key, theme, and storage"}
            </p>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className="btn-secondary btn-with-icon"
              onClick={() => void handleExport()}
              disabled={exporting}
            >
              <IconExport />
              {exporting ? "Exporting…" : "Export CSV"}
            </button>
            <button type="button" className="btn-primary btn-with-icon" onClick={openScan}>
              <IconPlus size={16} />
              Scan receipt
            </button>
          </div>
        </header>

        {error && <div className="alert alert-error top-alert">{error}</div>}

        <main className="content">
          {tab === "dashboard" && (
            <Dashboard summary={summary} loading={loading} />
          )}

          {tab === "spreadsheet" && (
            <div className="spreadsheet-page">
              <div className="filters-bar filters-bar-wide">
                <div className="search-field">
                  <IconSearch className="search-icon" />
                  <input
                    type="search"
                    placeholder="Search item, shop, original text…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="filter-select"
                  value={vendorFilter}
                  onChange={(e) => setVendorFilter(e.target.value)}
                >
                  <option value="all">All shops</option>
                  {vendors.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
                <select
                  className="filter-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  className="filter-date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  title="From date"
                />
                <input
                  type="date"
                  className="filter-date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  title="To date"
                />
              </div>

              <SpreadsheetTotals summary={filteredSummary} />

              <ScanHistory scans={scans} onDelete={setDeleteScanId} />

              <ReceiptSpreadsheet
                items={items}
                loading={loading}
                onEdit={(item) => {
                  setEditingItem(item);
                  setTab("add");
                }}
                onDelete={setDeleteId}
              />
            </div>
          )}

          {tab === "add" && (
            <ReceiptForm
              editingItem={editingItem}
              defaultCurrency={settings?.default_currency ?? "EUR"}
              hasApiKey={hasApiKey}
              onSaved={async () => {
                setEditingItem(null);
                setTab("spreadsheet");
                await refresh();
              }}
              onCancel={() => {
                setEditingItem(null);
                setTab("spreadsheet");
              }}
            />
          )}

          {tab === "settings" && (
            <SettingsPanel
              settings={settings}
              dataDir={dataDir}
              onSave={async (next) => {
                const saved = await updateSettings(next);
                setSettings(saved);
                applyTheme(saved.theme === "light" ? "light" : "dark");
              }}
            />
          )}
        </main>
      </div>

      <ConfirmDialog
        open={deleteId !== null}
        title="Delete row?"
        message="This item row will be permanently removed from the spreadsheet."
        onConfirm={() => void confirmDeleteRow()}
        onCancel={() => setDeleteId(null)}
      />

      <ConfirmDialog
        open={deleteScanId !== null}
        title="Delete entire scan?"
        message="All rows from this receipt scan will be permanently removed."
        confirmLabel="Delete scan"
        onConfirm={() => void confirmDeleteScan()}
        onCancel={() => setDeleteScanId(null)}
      />
    </div>
  );
}

export default App;
