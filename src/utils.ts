import { CATEGORIES } from "./types";

export function formatMoney(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function categoryLabel(value: string) {
  return CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function categoryTone(value: string) {
  const tones: Record<string, string> = {
    travel: "tone-blue",
    equipment: "tone-purple",
    medical: "tone-red",
    nutrition: "tone-green",
    grant: "tone-orange",
    sponsor: "tone-teal",
    other: "tone-gray",
  };
  return tones[value] ?? "tone-gray";
}

export function formatDate(value: string) {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(value + "T12:00:00"));
  } catch {
    return value;
  }
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function parseAmountFromText(text: string): number | null {
  const matches = text.match(/(\d+[.,]\d{2}|\d+)/g);
  if (!matches?.length) return null;
  const last = matches[matches.length - 1].replace(",", ".");
  const value = Number.parseFloat(last);
  return Number.isFinite(value) ? value : null;
}

export function guessVendorFromText(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return lines[0]?.slice(0, 80) ?? "";
}

export async function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
