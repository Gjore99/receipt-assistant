import type { ReceiptScanSummary } from "../types";
import { formatDate, formatMoney } from "../utils";
import { IconTrash } from "./Icons";

interface Props {
  scans: ReceiptScanSummary[];
  onDelete: (scanId: number) => void;
}

export function ScanHistory({ scans, onDelete }: Props) {
  if (scans.length === 0) return null;

  return (
    <section className="scan-history">
      <div className="scan-history-header">
        <h3>Previous scans</h3>
        <p>Each scan is one receipt try — delete removes all its rows from the sheet.</p>
      </div>
      <div className="scan-history-list">
        {scans.map((scan) => (
          <div key={scan.scan_id} className="scan-history-row">
            <div className="scan-history-info">
              <span className="scan-history-vendor">{scan.vendor || "Unknown shop"}</span>
              <span className="scan-history-meta">
                {formatDate(scan.date)} · {scan.item_count} item
                {scan.item_count === 1 ? "" : "s"} ·{" "}
                {formatMoney(scan.total_amount, scan.currency)}
              </span>
            </div>
            <button
              type="button"
              className="btn-scan-delete"
              onClick={() => onDelete(scan.scan_id)}
              title="Delete this scan and all its rows"
            >
              <IconTrash size={15} />
              Delete scan
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
