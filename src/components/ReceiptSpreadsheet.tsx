import type { LineItem } from "../types";
import { categoryLabel, formatDate } from "../utils";
import { EmptyState } from "./EmptyState";
import { IconReceipt, IconTrash } from "./Icons";
import { LoadingState } from "./LoadingState";

const COL_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"];

interface Props {
  items: LineItem[];
  loading: boolean;
  onEdit: (item: LineItem) => void;
  onDelete: (id: number) => void;
}

export function ReceiptSpreadsheet({ items, loading, onEdit, onDelete }: Props) {
  if (loading) {
    return <LoadingState label="Loading spreadsheet" />;
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<IconReceipt size={28} />}
        title="Spreadsheet is empty"
        description="Scan a receipt — each product you bought becomes its own row here."
      />
    );
  }

  return (
    <div className="excel-sheet-wrap">
      <div className="excel-sheet-scroll">
        <table className="excel-sheet">
          <thead>
            <tr className="excel-letters-row">
              <th className="excel-corner" />
              {COL_LETTERS.map((letter) => (
                <th key={letter} className="excel-letter">
                  {letter}
                </th>
              ))}
            </tr>
            <tr className="excel-header-row">
              <th className="excel-row-gutter" />
              <th>Date</th>
              <th>Shop</th>
              <th className="col-item">Item bought</th>
              <th>Category</th>
              <th className="col-amount">Amount</th>
              <th>Currency</th>
              <th>Payment</th>
              <th className="col-delete">Delete</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={item.id} onDoubleClick={() => onEdit(item)}>
                <td className="excel-row-gutter">{index + 1}</td>
                <td>{formatDate(item.date)}</td>
                <td>{item.vendor}</td>
                <td className="col-item" title={item.original_item_name || undefined}>
                  {item.item_name}
                </td>
                <td>{categoryLabel(item.category)}</td>
                <td className="col-amount excel-num">{item.amount.toFixed(2)}</td>
                <td>{item.currency}</td>
                <td>{item.payment_method}</td>
                <td className="col-delete">
                  <button
                    type="button"
                    className="excel-delete-btn"
                    onClick={() => onDelete(item.id)}
                    title="Delete this row"
                    aria-label="Delete row"
                  >
                    <IconTrash size={14} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
