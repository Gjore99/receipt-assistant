import { useEffect, useState } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { saveReceiptFile, saveScanItems, scanReceiptFile, updateLineItem } from "../api";
import type { LineItem, LineItemInput, ScanResult, ScannedLineItem } from "../types";
import { CATEGORIES, CURRENCIES, PAYMENT_METHODS } from "../types";
import { formatMoney } from "../utils";
import { IconScan } from "./Icons";

interface Props {
  editingItem: LineItem | null;
  defaultCurrency: string;
  hasApiKey: boolean;
  onSaved: () => void;
  onCancel: () => void;
}

const RECEIPT_FILTERS = [
  { name: "Receipt files", extensions: ["png", "jpg", "jpeg", "webp", "pdf"] },
];

export function ReceiptForm({
  editingItem,
  defaultCurrency,
  hasApiKey,
  onSaved,
  onCancel,
}: Props) {
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [items, setItems] = useState<ScannedLineItem[]>([]);
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<LineItemInput | null>(null);

  useEffect(() => {
    setScan(null);
    setItems([]);
    setImagePath(null);
    setError(null);
    if (editingItem) {
      setEditForm({
        date: editingItem.date,
        vendor: editingItem.vendor,
        item_name: editingItem.item_name,
        original_item_name: editingItem.original_item_name,
        amount: editingItem.amount,
        currency: editingItem.currency,
        category: editingItem.category,
        payment_method: editingItem.payment_method,
        source_language: editingItem.source_language,
        image_path: editingItem.image_path,
      });
    } else {
      setEditForm(null);
    }
  }, [editingItem]);

  async function handleAiScan() {
    if (!hasApiKey) {
      setError("Add your Gemini API key in Settings before scanning.");
      return;
    }

    setError(null);
    const selected = await open({ multiple: false, filters: RECEIPT_FILTERS });
    if (!selected || Array.isArray(selected)) return;

    setScanning(true);
    try {
      const savedPath = await saveReceiptFile(selected);
      const result = await scanReceiptFile(selected);
      setImagePath(savedPath);
      setScan(result);
      setItems(result.items);
    } catch (e) {
      setError(String(e));
    } finally {
      setScanning(false);
    }
  }

  function updateItem(index: number, patch: Partial<ScannedLineItem>) {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function removeItem(index: number) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSaveAll() {
    if (!scan || items.length === 0) {
      setError("Scan a receipt first — each line item will be added separately.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await saveScanItems({
        date: scan.date,
        vendor: scan.vendor,
        currency: scan.currency || defaultCurrency,
        payment_method: scan.payment_method,
        source_language: scan.source_language,
        image_path: imagePath,
        items: items.map((item) => ({
          date: scan.date,
          vendor: scan.vendor,
          item_name: item.item_name,
          original_item_name: item.original_item_name,
          amount: item.amount,
          currency: scan.currency || defaultCurrency,
          category: item.category,
          payment_method: scan.payment_method,
          source_language: scan.source_language,
          image_path: imagePath,
        })),
      });
      onSaved();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editingItem || !editForm) return;

    setSaving(true);
    setError(null);
    try {
      await updateLineItem(editingItem.id, editForm);
      onSaved();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  }

  if (editingItem && editForm) {
    return (
      <form className="receipt-form" onSubmit={(e) => void handleSaveEdit(e)}>
        <section className="card">
          <header className="card-header compact">
            <h2>Edit line item</h2>
            <p className="card-subtitle">Row #{editingItem.id}</p>
          </header>
          <div className="form-grid">
            <label className="field">
              <span>Date</span>
              <input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Shop</span>
              <input
                value={editForm.vendor}
                onChange={(e) => setEditForm({ ...editForm, vendor: e.target.value })}
              />
            </label>
            <label className="field field-full">
              <span>Item (English)</span>
              <input
                value={editForm.item_name}
                onChange={(e) => setEditForm({ ...editForm, item_name: e.target.value })}
              />
            </label>
            <label className="field field-full">
              <span>Original text</span>
              <input
                value={editForm.original_item_name ?? ""}
                onChange={(e) =>
                  setEditForm({ ...editForm, original_item_name: e.target.value })
                }
              />
            </label>
            <label className="field">
              <span>Amount</span>
              <input
                type="number"
                step="0.01"
                value={editForm.amount || ""}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    amount: Number.parseFloat(e.target.value) || 0,
                  })
                }
              />
            </label>
            <label className="field">
              <span>Currency</span>
              <select
                value={editForm.currency}
                onChange={(e) => setEditForm({ ...editForm, currency: e.target.value })}
              >
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Category</span>
              <select
                value={editForm.category}
                onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Payment</span>
              <select
                value={editForm.payment_method}
                onChange={(e) =>
                  setEditForm({ ...editForm, payment_method: e.target.value })
                }
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
        {error && <div className="alert alert-error">{error}</div>}
        <div className="form-footer">
          <button type="button" className="btn-secondary" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    );
  }

  const scanTotal = items.reduce((sum, item) => sum + item.amount, 0);

  return (
    <div className="receipt-form">
      <section className="card form-actions-card">
        <p className="form-actions-label">Scan receipt</p>
        <p className="form-actions-hint">
          Every product or service on the receipt becomes its own row in your spreadsheet.
        </p>
        <div className="capture-actions single">
          <button
            type="button"
            className="capture-btn capture-btn-accent full-width"
            onClick={() => void handleAiScan()}
            disabled={scanning}
          >
            <IconScan />
            <span>{scanning ? "AI reading every line item…" : "Scan receipt with AI"}</span>
          </button>
        </div>
        {!hasApiKey && (
          <p className="api-hint">Set your Gemini API key in Settings to enable scanning.</p>
        )}
      </section>

      {scan && (
        <section className="card">
          <header className="card-header compact">
            <div>
              <h2>{scan.vendor}</h2>
              <p className="card-subtitle">
                {scan.date} · {scan.payment_method} · {scan.source_language}
              </p>
            </div>
            <span className="lang-badge">{items.length} items found</span>
          </header>

          <div className="scanned-items-list">
            {items.map((item, index) => (
              <div key={index} className="scanned-item-row">
                <div className="scanned-item-fields">
                  <input
                    value={item.item_name}
                    onChange={(e) => updateItem(index, { item_name: e.target.value })}
                    placeholder="Item (English)"
                  />
                  <input
                    value={item.original_item_name}
                    onChange={(e) =>
                      updateItem(index, { original_item_name: e.target.value })
                    }
                    placeholder="Original text"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={item.amount || ""}
                    onChange={(e) =>
                      updateItem(index, {
                        amount: Number.parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="Amount"
                  />
                  <select
                    value={item.category}
                    onChange={(e) => updateItem(index, { category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  className="btn-text btn-text-danger"
                  onClick={() => removeItem(index)}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <p className="scan-total">
            Receipt total: {formatMoney(scanTotal, scan.currency || defaultCurrency)}
          </p>
        </section>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-footer">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          className="btn-primary"
          disabled={saving || items.length === 0}
          onClick={() => void handleSaveAll()}
        >
          {saving
            ? "Adding to spreadsheet…"
            : `Add ${items.length} item${items.length === 1 ? "" : "s"} to spreadsheet`}
        </button>
      </div>
    </div>
  );
}
