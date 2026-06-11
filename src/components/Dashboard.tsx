import type { Summary } from "../types";
import { categoryLabel, categoryTone, formatMoney } from "../utils";
import { EmptyState } from "./EmptyState";
import { IconChart, IconReceipt } from "./Icons";
import { LoadingState } from "./LoadingState";

interface Props {
  summary: Summary | null;
  loading: boolean;
}

export function Dashboard({ summary, loading }: Props) {
  if (loading) {
    return <LoadingState label="Preparing summary" />;
  }

  if (!summary) {
    return (
      <EmptyState
        icon={<IconChart size={28} />}
        title="No summary yet"
        description="Your expense overview will appear here once you add receipts."
      />
    );
  }

  const hasData = summary.total_count > 0;

  return (
    <div className="dashboard">
      <section className="hero-metrics">
        <article className="metric-card metric-card-primary">
          <div className="metric-icon">
            <IconReceipt size={22} />
          </div>
          <div>
            <p className="metric-label">Line items</p>
            <p className="metric-value">{summary.total_count}</p>
          </div>
        </article>

        {summary.totals_by_currency.map((item) => (
          <article className="metric-card" key={item.currency}>
            <div className="metric-icon metric-icon-soft">
              <IconChart size={22} />
            </div>
            <div>
              <p className="metric-label">Spent · {item.currency}</p>
              <p className="metric-value">{formatMoney(item.total, item.currency)}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="card">
        <header className="card-header">
          <div>
            <h2>Spending by category</h2>
            <p className="card-subtitle">Breakdown across all recorded expenses</p>
          </div>
        </header>

        {!hasData || summary.totals_by_category.length === 0 ? (
          <EmptyState
            icon={<IconChart size={26} />}
            title="No expenses recorded"
            description="Add your first receipt to start tracking athlete-related spending."
          />
        ) : (
          <ul className="category-list">
            {summary.totals_by_category.map((row) => (
              <li key={`${row.category}-${row.currency}`} className="category-row">
                <div className="category-row-left">
                  <span className={`category-dot ${categoryTone(row.category)}`} />
                  <div>
                    <p className="category-name">{categoryLabel(row.category)}</p>
                    <p className="category-meta">{row.currency}</p>
                  </div>
                </div>
                <p className="category-amount">
                  {formatMoney(row.total, row.currency)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
