import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, Plus, ReceiptText, Trash2, Wallet } from "lucide-react";
import { deleteMaterialPayment, fetchMaterialPayments, fetchTotalEarnings, recordMaterialPayment } from "../../services/api.js";
import { shopDate } from "../../utils/orderDetails.js";
import { ConfirmSheet } from "./AdminUi.jsx";
import { saleIcons } from "./SaleThumb.jsx";
import { SALE_TYPES, longMonth, money, moveMonth, shortMonth } from "./salesFormat.js";

/** A row that opens to show its details, and only loads them then */
function Fold({ icon: Icon, title, hint, className = "", children }) {
  const [open, setOpen] = useState(false);
  return (
    <details className={`sales-card sales-fold ${className}`} onToggle={(event) => { if (event.target === event.currentTarget) setOpen(event.currentTarget.open); }}>
      <summary><span className="sales-fold-icon"><Icon /></span><span><b>{title}</b><small>{hint}</small></span><ChevronDown className="sales-fold-arrow" /></summary>
      {open && <div className="sales-fold-body">{children}</div>}
    </details>
  );
}

function Problem({ message, onRetry }) {
  return <div className="sales-problem"><p className="error" role="alert">{message}</p><button type="button" className="btn soft small" onClick={onRetry}>Try again</button></div>;
}

const USUAL_COSTS = ["Gel polish", "Nail tips", "Gems", "Chrome powder", "Glue", "Boxes"];

function MaterialLedger({ month, fail, onChanged }) {
  const today = shopDate();
  const lastDay = new Date(Date.parse(moveMonth(month, 1) + "-01") - 86400000).toISOString().slice(0, 10);
  const maxDate = lastDay < today ? lastDay : today;
  const yesterday = new Date(Date.parse(today) - 86400000).toISOString().slice(0, 10);
  const quickDays = [[today, "Today"], [yesterday, "Yesterday"]].filter(([day]) => day.startsWith(month));
  const [costs, setCosts] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(() => today.startsWith(month) ? today : "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [removing, setRemoving] = useState(null);
  const saving = useRef(false);
  const request = useRef(null);

  useEffect(() => {
    let active = true;
    fetchMaterialPayments(month).then((response) => {
      if (!active) return;
      setCosts(response);
      setLoadError("");
    }).catch((err) => { if (active) setLoadError(fail(err)); });
    return () => { active = false; };
  }, [month, revision, fail]);

  const reload = () => setRevision((value) => value + 1);
  const save = async (event) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    setSaved(false);
    const body = { amount, paidOn, note };
    // Trying again after a lost connection keeps the same key, so the cost is only saved once
    const fingerprint = JSON.stringify(body);
    if (request.current?.fingerprint !== fingerprint) request.current = { fingerprint, key: crypto.randomUUID() };
    try {
      await recordMaterialPayment({ ...body, key: request.current.key });
      request.current = null;
      setAmount("");
      setNote("");
      setSaved(true);
      reload();
      onChanged();
    } catch (err) {
      setError(fail(err));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="sales-ledger">
      <form className="stack" onSubmit={save} onChange={() => setSaved(false)}>
        <label className="sales-amount"><span>Amount paid</span>
          <span><i aria-hidden="true">₹</i><input type="number" aria-label="Amount paid in rupees" placeholder="0" required min="0.01" max="1000000" step="0.01" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} /></span>
        </label>
        <div>
          <label>What was it for? (optional)<input maxLength={160} value={note} placeholder="Type it, or tap one below" onChange={(event) => setNote(event.target.value)} /></label>
          <div className="sales-quick" role="group" aria-label="Usual costs">
            {USUAL_COSTS.map((name) => <button key={name} type="button" aria-pressed={note === name} onClick={() => { setSaved(false); setNote(note === name ? "" : name); }}>{name}</button>)}
          </div>
        </div>
        <div>
          <label className="sales-paid-on" data-empty={!paidOn}>When did you pay?<input type="date" required min={month + "-01"} max={maxDate} value={paidOn} onChange={(event) => setPaidOn(event.target.value)} /></label>
          {quickDays.length > 0 && <div className="sales-quick" role="group" aria-label="Quick dates">
            {quickDays.map(([day, name]) => <button key={day} type="button" aria-pressed={paidOn === day} onClick={() => { setSaved(false); setPaidOn(day); }}>{name}</button>)}
          </div>}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy}><Check />{busy ? "Saving…" : "Save cost"}</button>
        <p className="sales-saved" role="status">{saved ? "Material cost saved" : ""}</p>
      </form>
      {loadError && <Problem message={loadError} onRetry={reload} />}
      {!costs && !loadError && <div className="skeleton-row" role="status" aria-label="Loading material payments" />}
      {costs && <section className="sales-costs">
        <div className="sales-head-row"><div><h3>Material payments</h3><small>{longMonth(month)}</small></div><b>{money(costs.totalPaise / 100)}</b></div>
        {costs.payments.length ? <ul>
          {costs.payments.map((cost) => (
            <li key={cost.id}>
              <time dateTime={cost.paidOn}><b>{Number(cost.paidOn.slice(-2))}</b>{shortMonth(month)}</time>
              <span>{cost.note || "Nail materials"}</span>
              <b>{money(cost.amountPaise / 100)}</b>
              <button type="button" className="icon-btn" aria-label={`Remove ${cost.note || "nail materials"}, ${money(cost.amountPaise / 100)}`} onClick={() => setRemoving(cost)}><Trash2 /></button>
            </li>
          ))}
        </ul> : <p className="quiet">No material payments this month.</p>}
      </section>}
      {removing && <ConfirmSheet title="Remove this cost?" text={`${removing.note || "Nail materials"}, ${money(removing.amountPaise / 100)}. This can't be undone.`} action="Remove it"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          try {
            await deleteMaterialPayment(removing.id);
          } catch (err) {
            throw new Error(fail(err), { cause: err });
          }
          setRemoving(null);
          setSaved(false);
          reload();
          onChanged();
        }} />}
    </div>
  );
}

/** onMonthChange is only given when there's no chart to pick a month from */
export function MaterialCosts({ month, fail, onChanged, onMonthChange }) {
  return (
    <Fold icon={Plus} title="Add material cost" hint="Gems, glue, tips, boxes">
      {onMonthChange && <label className="sales-cost-month">Month
        <input type="month" value={month} min="2000-01" max={shopDate().slice(0, 7)} onChange={(event) => onMonthChange(event.target.value)} />
      </label>}
      <MaterialLedger key={month} month={month} fail={fail} onChanged={onChanged} />
    </Fold>
  );
}

function EarningsBreakdown({ fail, revision }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    fetchTotalEarnings().then((response) => {
      if (!active) return;
      setResult(response);
      setError("");
    }).catch((err) => { if (active) setError(fail(err)); });
    return () => { active = false; };
  }, [fail, revision, retry]);

  if (error) return <Problem message={error} onRetry={() => setRetry((value) => value + 1)} />;
  if (!result) return <div className="skeleton-row" role="status" aria-label="Loading total earnings" />;
  return (
    <>
      <p className="quiet">All recorded payments, across every month</p>
      <dl>
        {Object.entries(SALE_TYPES).map(([type, { label }]) => {
          const Icon = saleIcons[type];
          return <div key={type}><dt><i className="sale-thumb" data-type={type}><Icon /></i>{label}</dt><dd>{money(result.revenuePaise[type] / 100)}</dd></div>;
        })}
        <div><dt><i className="sale-thumb" data-type="cost"><ReceiptText /></i>Material costs</dt><dd>{result.materialPaise ? `−${money(result.materialPaise / 100)}` : money(0)}</dd></div>
      </dl>
      <p className="sales-earned"><span>Total earnings</span><strong>{money(result.earningsPaise / 100)}</strong></p>
    </>
  );
}

export function TotalEarnings({ fail, revision }) {
  return <Fold icon={Wallet} title="Total earnings so far" hint="What's left after materials" className="is-gold"><EarningsBreakdown fail={fail} revision={revision} /></Fold>;
}
