import { invoke } from "@tauri-apps/api/core";
import type {
  ItemFilters,
  LineItem,
  LineItemInput,
  ReceiptScanSummary,
  ScanResult,
  ScanSaveInput,
  Settings,
  Summary,
} from "./types";

export function listLineItems(filters: ItemFilters) {
  return invoke<LineItem[]>("list_line_items_cmd", { filters });
}

export function listVendors() {
  return invoke<string[]>("list_vendors_cmd");
}

export function getLineItem(id: number) {
  return invoke<LineItem | null>("get_line_item_cmd", { id });
}

export function saveScanItems(input: ScanSaveInput) {
  return invoke<LineItem[]>("save_scan_items_cmd", { input });
}

export function updateLineItem(id: number, input: LineItemInput) {
  return invoke<LineItem>("update_line_item_cmd", { id, input });
}

export function deleteLineItem(id: number) {
  return invoke<void>("delete_line_item_cmd", { id });
}

export function listScans() {
  return invoke<ReceiptScanSummary[]>("list_scans_cmd");
}

export function deleteScan(scanId: number) {
  return invoke<number>("delete_scan_cmd", { scanId });
}

export function getSummary(filters: ItemFilters) {
  return invoke<Summary>("get_summary_cmd", { filters });
}

export function getSettings() {
  return invoke<Settings>("get_settings_cmd");
}

export function updateSettings(settings: Settings) {
  return invoke<Settings>("update_settings_cmd", { settings });
}

export function exportCsv(filters: ItemFilters) {
  return invoke<string>("export_csv_cmd", { filters });
}

export function saveReceiptFile(sourcePath: string) {
  return invoke<string>("save_receipt_file", { sourcePath });
}

export function scanReceiptFile(sourcePath: string) {
  return invoke<ScanResult>("scan_receipt_file", { sourcePath });
}

export function getDataDir() {
  return invoke<string>("get_data_dir");
}
