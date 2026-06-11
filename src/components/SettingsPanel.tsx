import { useEffect, useState } from "react";
import type { Settings } from "../types";
import { CURRENCIES, GEMINI_MODELS } from "../types";

interface Props {
  settings: Settings | null;
  dataDir: string;
  onSave: (settings: Settings) => Promise<void>;
}

export function SettingsPanel({ settings, dataDir, onSave }: Props) {
  const [defaultCurrency, setDefaultCurrency] = useState("EUR");
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [theme, setTheme] = useState<Settings["theme"]>("dark");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (settings) {
      setDefaultCurrency(settings.default_currency);
      setGeminiApiKey(settings.gemini_api_key);
      setGeminiModel(
        settings.gemini_model === "gemini-2.0-flash"
          ? "gemini-2.5-flash"
          : settings.gemini_model || "gemini-2.5-flash",
      );
      setTheme(settings.theme === "light" ? "light" : "dark");
    }
  }, [settings]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await onSave({
        default_currency: defaultCurrency,
        gemini_api_key: geminiApiKey.trim(),
        gemini_model: geminiModel,
        theme,
      });
      setMessage("Settings saved.");
    } catch (e) {
      setMessage(String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="settings-form" onSubmit={handleSubmit}>
      <section className="card">
        <header className="card-header compact">
          <h2>AI scanning</h2>
          <p className="card-subtitle">
            Required for reading receipts and translating them to English
          </p>
        </header>

        <label className="field field-full">
          <span>Gemini API key</span>
          <input
            type="password"
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            placeholder="Paste your Google Gemini API key"
            autoComplete="off"
          />
        </label>
        <div className="settings-row">
          <div>
            <p className="settings-row-label">AI model</p>
            <p className="settings-row-hint">
              Auto-fallback if quota is hit on one model
            </p>
          </div>
          <select
            className="settings-select"
            value={geminiModel}
            onChange={(e) => setGeminiModel(e.target.value)}
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <p className="settings-hint">
          Get a free key at{" "}
          <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noreferrer"
          >
            Google AI Studio
          </a>
          . Stored locally on your computer only. Avoid gemini-2.0-flash — free tier quota is often zero.
        </p>
      </section>

      <section className="card">
        <header className="card-header compact">
          <h2>Appearance</h2>
        </header>
        <div className="settings-row">
          <div>
            <p className="settings-row-label">Theme</p>
            <p className="settings-row-hint">Dark mode is recommended</p>
          </div>
          <select
            className="settings-select"
            value={theme}
            onChange={(e) => setTheme(e.target.value as Settings["theme"])}
          >
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </div>
      </section>

      <section className="card">
        <header className="card-header compact">
          <h2>Defaults</h2>
        </header>
        <div className="settings-row">
          <div>
            <p className="settings-row-label">Default currency</p>
            <p className="settings-row-hint">Used for new receipts</p>
          </div>
          <select
            className="settings-select"
            value={defaultCurrency}
            onChange={(e) => setDefaultCurrency(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="card">
        <header className="card-header compact">
          <h2>Data storage</h2>
          <p className="card-subtitle">Separate from your original installed app</p>
        </header>
        <div className="storage-path">
          <code>{dataDir || "Loading…"}</code>
        </div>
      </section>

      {message && (
        <div className={`alert ${message.includes("saved") ? "alert-success" : "alert-error"}`}>
          {message}
        </div>
      )}

      <div className="form-footer">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}
