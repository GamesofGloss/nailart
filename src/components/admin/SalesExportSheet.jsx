import { useRef, useState } from "react";
import { CalendarDays, Download, ReceiptText } from "lucide-react";
import { fetchSalesPayments } from "../../services/api.js";
import { shopDate } from "../../utils/orderDetails.js";
import { Sheet, SheetHead } from "./AdminUi.jsx";
import { SALE_TYPES, longMonth } from "./salesFormat.js";

function csvText(value) {
  const text = String(value);
  const safe = /^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function downloadCsv({ payments, materials, summary }, month, itemSummary) {
  const period = month || "All time";
  const rows = [
    ["Record type", "Period", "Date", "Category", "Description", "Amount (INR)"],
    ["Summary", period, "", "", "Sales revenue", summary.revenuePaise / 100],
    ["Summary", period, "", "", "Material costs", -summary.materialPaise / 100],
    ["Summary", period, "", "", "Total earnings", summary.earningsPaise / 100],
    ...payments.map((payment) => [
      "Sale", period, payment.day, SALE_TYPES[payment.type].label, itemSummary(payment), payment.amount
    ]),
    ...materials.map((payment) => [
      "Expense", period, payment.paidOn, "Materials", payment.note || "Nail materials", -payment.amountPaise / 100
    ])
  ];
  const csv = rows.map((row) => row.map((value) =>
    typeof value === "number" ? value.toFixed(2) : csvText(value)
  ).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `games-of-gloss-sales-${month || "all"}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SalesExportSheet({ selectedMonth, itemSummary, fail, onClose }) {
  const [chooseMonth, setChooseMonth] = useState(false);
  const [month, setMonth] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const exporting = useRef(false);

  const exportPayments = async (period) => {
    if (exporting.current) return;
    exporting.current = true;
    setBusy(true);
    setError("");
    try {
      const report = await fetchSalesPayments(period);
      downloadCsv(report, period, itemSummary);
      onClose();
    } catch (err) {
      setError(fail(err));
    } finally {
      exporting.current = false;
      setBusy(false);
    }
  };

  return (
    <Sheet label="Export sales CSV" onClose={() => { if (!exporting.current) onClose(); }} className="sales-export-sheet">
      <SheetHead title="Export your sales" onClose={() => { if (!exporting.current) onClose(); }} />
      <p className="sales-export-intro">A spreadsheet with your totals, every payment and every material cost.</p>
      <div className="sales-export-options">
        <button type="button" disabled={busy} onClick={() => exportPayments()}>
          <span className="sales-export-icon"><ReceiptText /></span>
          <span><strong>All sales data</strong><small>Payments, material costs and earnings so far</small></span>
          <Download className="sales-export-arrow" />
        </button>
        <button type="button" disabled={busy} onClick={() => {
          if (selectedMonth) exportPayments(selectedMonth);
          else {
            setError("");
            setChooseMonth(true);
          }
        }}>
          <span className="sales-export-icon"><CalendarDays /></span>
          <span><strong>Selected month</strong><small>{selectedMonth ? longMonth(selectedMonth) : "Choose a month to export"}</small></span>
          {selectedMonth && <Download className="sales-export-arrow" />}
        </button>
      </div>
      {chooseMonth && <form className="sales-export-month" onSubmit={(event) => {
        event.preventDefault();
        if (month) exportPayments(month);
      }}>
        <label>Month<input autoFocus type="month" required min="2000-01" max={shopDate().slice(0, 7)}
          value={month} onChange={(event) => { setError(""); setMonth(event.target.value); }} /></label>
        <button type="submit" className="btn small" disabled={busy || !month}>Export month</button>
      </form>}
      {busy && <p className="sales-export-status" role="status">Preparing CSV…</p>}
      {error && <p className="sales-export-status error" role="alert">{error}</p>}
    </Sheet>
  );
}
