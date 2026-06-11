import type { Summary } from "../types";
import { categoryLabel, formatMoney } from "../utils";

interface Props {
  summary: Summary | null;
}

export function SpreadsheetTotals({ summary }: Props) {
  if (!summary || summary.total_count === 0) return null;

  return (
    <div className="spreadsheet-totals">
      <div className="totals-main">
        <span className="totals-label">Filtered total</span>
        <div className="totals-amounts">
          {summary.totals_by_currency.map((t) => (
            <strong key={t.currency}>
              {formatMoney(t.total, t.currency)}
            </strong>
          ))}
        </div>
        <span className="totals-meta">
          {summary.total_count} line item{summary.total_count === 1 ? "" : "s"}
        </span>
      </div>

      {summary.totals_by_vendor.length > 0 && (
        <div className="totals-breakdown">
          <span className="totals-breakdown-label">By shop</span>
          <div className="totals-chips">
            {summary.totals_by_vendor.slice(0, 6).map((v) => (
              <span key={`${v.vendor}-${v.currency}`} className="totals-chip">
                {v.vendor}: {formatMoney(v.total, v.currency)}
              </span>
            ))}
          </div>
        </div>
      )}

      {summary.totals_by_category.length > 0 && (
        <div className="totals-breakdown">
          <span className="totals-breakdown-label">By category</span>
          <div className="totals-chips">
            {summary.totals_by_category.map((c) => (
              <span key={`${c.category}-${c.currency}`} className="totals-chip">
                {categoryLabel(c.category)}: {formatMoney(c.total, c.currency)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
