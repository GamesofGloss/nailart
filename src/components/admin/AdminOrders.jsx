import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Ban, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, MessageCircle, Package, Plus, RefreshCw, Search, Sparkles, Wallet, X } from "lucide-react";
import { getOrderPhoto, listOrders, updateOrder } from "../../services/api.js";
import { ORDER_LABELS, displayOrderDate, formatWidths, shopDate } from "../../utils/orderDetails.js";
import { createWhatsAppUrl } from "../../utils/whatsapp.js";
import { ConfirmSheet, Segments, Sheet, Stat } from "./AdminUi.jsx";
import { NewOrderSheet } from "./NewOrderSheet.jsx";
import { SaleThumb } from "./SaleThumb.jsx";
import { money, photoFinder, shortMoney } from "./salesFormat.js";
import "./orders.css";

const nextStatuses = {
  needs_quote: ["design_review"],
  design_review: ["awaiting_payment", "changes_requested"],
  changes_requested: ["design_review"],
  awaiting_payment: ["in_production", "ready_for_pickup"],
  paid: ["in_production", "ready_for_pickup"],
  in_production: ["ready_for_pickup"],
  ready_for_pickup: ["collected"]
};
const actionLabels = {
  design_review: "I've sent the quote", changes_requested: "Customer wants changes", awaiting_payment: "Customer approved it",
  in_production: "Start making it", ready_for_pickup: "Mark as ready", collected: "Mark as collected"
};
const waiting = new Set(["design_review", "ready_for_pickup"]);
const paymentStages = new Set(["awaiting_payment", "paid", "in_production", "ready_for_pickup", "collected"]);
const paymentDue = (order) => paymentStages.has(order.status) && !order.paidAt;

const nextStep = (order) => ({
  needs_quote: "Send a quote and design",
  design_review: "Get their OK on WhatsApp",
  changes_requested: "Change the design",
  awaiting_payment: order.kind === "custom" ? "Start making it" : "Pack it for pickup",
  paid: order.kind === "custom" ? "Start making it" : "Pack it for pickup",
  in_production: "Finish making it",
  ready_for_pickup: "Hand it over",
  collected: "Collect the payment"
}[order.status]);

const recordDate = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(date));
const shortDay = (day) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day));
const daysAway = (day, today) => Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
const whenText = (day, today) => {
  const days = daysAway(day, today);
  if (days < 0) return `${-days} ${days === -1 ? "day" : "days"} late`;
  return days === 0 ? "Today" : days === 1 ? "Tomorrow" : shortDay(day);
};

const nextDeadline = (order) => [
  { label: "Pickup", date: order.status !== "collected" && order.finalDate },
  { label: "Follow up", date: order.followUp },
  { label: "Wanted by", date: !order.finalDate && order.brief?.neededBy }
].filter(({ date }) => date).sort((a, b) => a.date.localeCompare(b.date))[0];

const pickupProgress = { awaiting_payment: 0, paid: 1, in_production: 1, ready_for_pickup: 2, collected: 3 };
const handoverSteps = ["Confirmed", "Making", "Ready", "Collected"];
const saleType = (order) => ({ custom: "Custom order", jewellery: "Jewellery" }[order.kind] || "Pre-made nails");
const itemsText = (order) => order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ");
const orderName = (order) => order.kind === "custom" && order.customer
  ? order.customer
  : order.items[0]?.name || order.customer || saleType(order);

function OrderThumb({ order, photoOf }) {
  return <SaleThumb photo={order.items.map(({ name }) => photoOf(name)).find(Boolean)} type={order.kind === "cart" ? "premade" : order.kind} />;
}

function OrderPhoto({ reference, index, label }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    let created;
    getOrderPhoto(reference, index).then((photo) => {
      if (!current) return;
      created = URL.createObjectURL(photo);
      setUrl(created);
    }).catch((err) => { if (current) setError(err instanceof TypeError ? "Couldn't load the photo." : err.message); });
    return () => {
      current = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [reference, index, attempt]);

  return (
    <figure className="order-photo">
      {url ? <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${label.toLowerCase()} full size`}><img src={url} alt={label} /></a>
        : error ? <button type="button" onClick={() => { setError(""); setAttempt((value) => value + 1); }}><RefreshCw />{error} Tap to retry</button>
          : <span className="skeleton-card" role="status" aria-label={`Loading ${label.toLowerCase()}`} />}
      <figcaption>{label}</figcaption>
    </figure>
  );
}

function OrderContents({ order, photoOf }) {
  return (
    <section className="order-panel">
      <h3>{order.items.length ? "What they ordered" : "What they want"}</h3>
      {order.items.map((item, index) => (
        <div className="order-line" key={index}>
          <OrderThumb order={{ kind: item.type === "jewellery" ? "jewellery" : order.kind, items: [item] }} photoOf={photoOf} />
          <div>
            <b>{item.name}</b>
            <small>{item.quantity} × {money(item.price)}</small>
            {item.type === "nails" && (item.selectedShape || item.selectedLength || item.selectedSize) &&
              <small>{[item.selectedShape, item.selectedLength, item.selectedSize].filter(Boolean).join(" · ")}</small>}
            {item.measurements && <small>{formatWidths(item.measurements)}</small>}
          </div>
          <b>{money(item.quantity * item.price)}</b>
        </div>
      ))}
      {order.brief && (
        <div className="order-brief">
          <div className="order-tags">
            {[order.brief.shape, order.brief.length, order.brief.size, order.brief.aesthetic, order.brief.budget,
              order.brief.neededBy && `Wanted by ${displayOrderDate(order.brief.neededBy)}`].filter(Boolean).map((text) => <span key={text}>{text}</span>)}
          </div>
          {order.brief.measurements && <small>{formatWidths(order.brief.measurements)}</small>}
          {order.brief.inspirationNote && <p>{order.brief.inspirationNote}</p>}
        </div>
      )}
      {order.coupon && <div className="order-sum"><span>{order.coupon.prize} · {order.coupon.code}</span>{order.coupon.discount > 0 && <b>−{money(order.coupon.discount)}</b>}</div>}
      {order.total != null && <div className="order-sum is-total"><span>Total</span><b>{money(order.total)}</b></div>}
    </section>
  );
}

const fields = ["customer", "finalDate", "followUp", "notes", "quote", "design"];
const startForm = (order) => Object.fromEntries(fields.map((key) => [key, order[key] ?? ""]));

function CancelOrder({ order, onCancel, onClose }) {
  const [refunded, setRefunded] = useState(true);
  return (
    <ConfirmSheet title="Cancel this order?" text="It moves to Cancelled. This can't be undone." action="Cancel the order" keep="Keep the order"
      onConfirm={() => onCancel(Boolean(order.paidAt) && refunded)} onClose={onClose}>
      {order.paidAt && <label className="check"><input type="checkbox" checked={refunded} onChange={(event) => setRefunded(event.target.checked)} />
        <span>I gave back the {money(order.total ?? 0)}<small className="order-hint">It comes off your sales. Untick it if you kept the money.</small></span></label>}
    </ConfirmSheet>
  );
}

function OrderSheet({ order, photoOf, fail, onClose, onSaved }) {
  const [form, setForm] = useState(() => startForm(order));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [paidOn, setPaidOn] = useState(shopDate);
  const [asking, setAsking] = useState(""); // 'cancel' | 'discard'
  const today = shopDate();
  const closed = Boolean(order.completedAt) || order.status === "cancelled";
  const due = paymentDue(order);
  const paymentFirst = due && (order.status === "collected" || order.couponPaymentPending);
  const progress = pickupProgress[order.status];
  const late = !closed && order.status !== "collected" && form.finalDate && form.finalDate < today;
  const quoteEditable = ["needs_quote", "changes_requested"].includes(order.status);
  const moves = order.kind !== "custom" && ["awaiting_payment", "paid"].includes(order.status)
    ? ["ready_for_pickup"]
    : nextStatuses[order.status] || [];
  const saved = startForm(order);
  const changed = fields.some((key) => String(form[key]) !== String(saved[key]));
  const close = () => {
    if (busy) return;
    if (changed && !closed) setAsking("discard");
    else onClose();
  };

  const send = async (extra) => onSaved((await updateOrder(order.reference, { ...form, version: order.version, ...extra })).order);
  const save = async (extra = {}) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await send(extra);
    } catch (err) {
      setError(fail(err));
      setBusy(false);
    }
  };
  const edit = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  const field = (key, label, type = "text", extra) => (
    <label>{label}<input type={type} disabled={closed} value={form[key]} onChange={edit(key)} {...extra} /></label>
  );
  const area = (key, label, placeholder) => (
    <label>{label}<textarea value={form[key]} disabled={closed} placeholder={placeholder} onChange={edit(key)} /></label>
  );

  return (
    <Sheet label={orderName(order)} onClose={close} className="order-sheet">
      <form className="order-form" onSubmit={(event) => { event.preventDefault(); save(); }}>
        <div className="order-scroll">
          <header className="order-hero">
            <button type="button" className="icon-btn" onClick={close} aria-label="Close order"><X /></button>
            <div className="order-hero-top">
              <OrderThumb order={order} photoOf={photoOf} />
              <div>
                <small>{saleType(order)} · <span className="order-number">{order.reference}</span></small>
                <h2>{orderName(order)}</h2>
                <div className="order-tags">
                  <span>{order.completedAt ? "Completed" : ORDER_LABELS[order.status]}</span>
                  {order.refundedAt ? <span>Refunded</span> : (due || order.paidAt) && <span className={due ? "is-due" : "is-paid"}>{due ? "Not paid yet" : "Paid"}</span>}
                </div>
              </div>
            </div>
            {progress != null && <ol className="order-steps" aria-label="Order progress">
              {handoverSteps.map((step, index) => (
                <li key={step} data-reached={index <= progress} aria-current={index === progress ? "step" : undefined}>
                  <i>{index < progress || progress === 3 ? <Check /> : index + 1}</i>{step}
                </li>
              ))}
            </ol>}
          </header>

          <div className="order-panels">
            {!closed && <div className={`order-next${late ? " is-late" : ""}`}>
              <ArrowRight />
              <div><small>{late ? `Do this next · ${whenText(form.finalDate, today)}` : "Do this next"}</small><b>{nextStep(order)}</b></div>
            </div>}
            {order.couponPaymentPending && <p className="error">The last payment update was interrupted. Tap Record payment to finish it.</p>}

            {due && <section className="order-panel order-due">
              <div className="order-sum"><span>To collect</span><b>{money(order.total ?? 0)}</b></div>
              <div className="order-pay">
                <label>Paid on<input type="date" value={paidOn} max={today} onChange={(event) => setPaidOn(event.target.value)} /></label>
                <button type="button" className="btn small" disabled={busy || !paidOn} onClick={() => save({ recordPayment: true, paidOn })}>Record payment</button>
              </div>
            </section>}
            {!due && order.paidAt && <div className="order-paid"><Check /><span><b>{money(order.total ?? 0)} {order.refundedAt ? "refunded" : "received"}</b><small>{recordDate(order.refundedAt || order.paidAt)}</small></span></div>}

            {order.brief?.phone && <section className="order-panel">
              <h3>Sent from your website</h3>
              <p>{order.customer} · +91 {order.brief.phone}</p>
              {order.brief.size === "Custom" && !order.brief.measurements && <p>They chose a custom size. Ask for their 2 sizing photos on WhatsApp if they haven't come yet.</p>}
              <a className="btn small" target="_blank" rel="noopener noreferrer"
                href={createWhatsAppUrl(`Hi ${order.customer}! It's Games of Gloss, about your custom nail set request ${order.reference}.`, `91${order.brief.phone}`)}><MessageCircle />Message on WhatsApp</a>
            </section>}
            <OrderContents order={order} photoOf={photoOf} />
            {order.photos?.length > 0 && <section className="order-panel">
              <h3>Customer's photos</h3>
              <div className="order-photos">
                {order.photos.map((purpose, index) => <OrderPhoto key={index} reference={order.reference} index={index}
                  label={purpose === "sizing" ? "Nail sizing photo" : "Inspiration photo"} />)}
              </div>
            </section>}

            {quoteEditable && <section className="order-panel">
              <h3><Sparkles />Quote and design</h3>
              {field("quote", "Your price (₹)", "number", { min: 1, step: "0.01", inputMode: "decimal" })}
              {area("design", "Design you agreed on WhatsApp", "Shape, length, colours, charms")}
            </section>}
            {!quoteEditable && order.design && <section className="order-panel"><h3><Sparkles />Design</h3><p>{order.design}</p></section>}

            <section className="order-panel">
              <h3><CalendarDays />Dates</h3>
              {order.collectedAt && <p>Collected {recordDate(order.collectedAt)}{order.completedAt && ` · Completed ${recordDate(order.completedAt)}`}</p>}
              <div className="two">{field("finalDate", "Pickup by", "date")}{field("followUp", "Follow up on", "date")}</div>
            </section>

            <section className="order-panel">
              {order.kind === "custom" && field("customer", "Customer name", "text", { maxLength: 120 })}
              {area("notes", "Private notes", "Only you can see this")}
            </section>

            <details className="order-panel order-history">
              <summary>History<ChevronDown /></summary>
              <ol>{order.history.map(({ status: step, at }, index) => <li key={index}><b>{ORDER_LABELS[step]}</b><small>{new Date(at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" })}</small></li>)}</ol>
            </details>

            {!closed && <div className="order-more">
              {!order.couponPaymentPending && moves.slice(1).map((next) => (
                <button key={next} type="button" className="btn small soft" disabled={busy} onClick={() => save({ status: next })}>{actionLabels[next]}</button>
              ))}
              {due && order.coupon && !order.couponPaymentPending &&
                <button type="button" className="btn small soft" disabled={busy} onClick={() => save({ removeCoupon: true })}>Remove coupon</button>}
              {order.status !== "collected" && !order.couponPaymentPending &&
                <button type="button" className="btn small soft is-danger" disabled={busy} onClick={() => setAsking("cancel")}>Cancel order</button>}
            </div>}
          </div>
        </div>
        {!closed && <footer className="order-foot">
          <p className="error" role="alert">{error}</p>
          <div>
            <button type="submit" className="btn soft" disabled={busy || !changed || order.couponPaymentPending}>Save</button>
            {(paymentFirst || moves[0]) && <button type="button" className="btn" disabled={busy || (paymentFirst && !paidOn)}
              onClick={() => save(paymentFirst ? { recordPayment: true, paidOn } : { status: moves[0] })}>
              {busy ? "Saving…" : paymentFirst ? "Record payment" : actionLabels[moves[0]]}<ArrowRight />
            </button>}
          </div>
        </footer>}
      </form>
      {asking === "cancel" && <CancelOrder order={order} onClose={() => setAsking("")}
        onCancel={(refunded) => send({ status: "cancelled", refunded }).catch((err) => { throw new Error(fail(err), { cause: err }); })} />}
      {asking === "discard" && <ConfirmSheet title="Leave without saving?" text="Your changes to this order will be lost." action="Leave without saving" keep="Keep editing"
        onConfirm={onClose} onClose={() => setAsking("")} />}
    </Sheet>
  );
}

function OrderCard({ order, mode, today, urgency, photoOf, onOpen }) {
  const deadline = mode === "active" ? nextDeadline(order) : null;
  const progress = pickupProgress[order.status];
  const due = mode === "active" && paymentDue(order);
  return (
    <button type="button" className="order-card" data-urgency={urgency} onClick={onOpen}>
      <OrderThumb order={order} photoOf={photoOf} />
      <span className="order-card-name">
        <b>{orderName(order)}</b>
        <small>{order.kind === "custom" && order.customer && order.items.length ? itemsText(order) : order.items.length > 1 || order.items[0]?.quantity > 1 ? itemsText(order) : saleType(order)}</small>
      </span>
      <span className="order-card-price">
        <b>{order.total != null ? money(order.total) : "No price"}</b>
        {order.refundedAt ? <span className="pill muted">Refunded</span>
          : due ? <span className="pill warn">Not paid</span>
            : order.paidAt && <span className="pill good">Paid</span>}
      </span>
      {mode === "active" && progress != null && <span className="order-bar" role="img" aria-label={`Step ${progress + 1} of 4, ${ORDER_LABELS[order.status]}`}>
        {handoverSteps.map((step, index) => <i key={step} data-reached={index <= progress} data-now={index === progress} />)}
      </span>}
      <span className="order-card-foot">
        {mode === "active" ? <>
          <span className="order-card-next">{nextStep(order)}<ChevronRight /></span>
          {deadline ? <span className="order-when"><Clock3 />{deadline.label === "Pickup" ? "" : `${deadline.label} `}{whenText(deadline.date, today)}</span>
            : <span className="order-when">No pickup date</span>}
        </> : <small>{mode === "completed" ? `Completed ${recordDate(order.completedAt)}`
          : `Cancelled ${recordDate(order.history.findLast?.(({ status }) => status === "cancelled")?.at || order.createdAt)}`}</small>}
      </span>
    </button>
  );
}

const GROUPS = [["late", "Late"], ["soon", "Due in the next 3 days"], ["todo", "To do"], ["waiting", "Waiting for the customer"]];

export function AdminOrders({ items, fail, notify }) {
  const [mode, setMode] = useState("active");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState([]);
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const photoOf = useMemo(() => photoFinder(items), [items]);
  const today = shopDate();

  useEffect(() => {
    let current = true;
    listOrders(mode).then((response) => {
      if (current) setOrders(response.orders);
    }).catch((err) => {
      if (current) setError(fail(err));
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [mode, revision, fail]);

  const refresh = () => {
    setError("");
    setLoading(true);
    setRevision((value) => value + 1);
  };

  const openQueue = (next) => {
    if (next === mode) return;
    setMode(next);
    setFilter("all");
    setOrders([]);
    setError("");
    setLoading(true);
  };

  const urgencyOf = (order) => {
    const date = nextDeadline(order)?.date;
    const days = date ? daysAway(date, today) : Infinity;
    return days < 0 ? "late" : days <= 3 ? "soon" : waiting.has(order.status) ? "waiting" : "todo";
  };
  const tests = {
    all: () => true,
    work: (order) => urgencyOf(order) !== "waiting",
    overdue: (order) => urgencyOf(order) === "late",
    soon: (order) => urgencyOf(order) === "soon",
    pickup: (order) => order.status === "ready_for_pickup",
    payment: paymentDue,
    premade: (order) => order.kind === "cart",
    custom: (order) => order.kind === "custom",
    jewellery: (order) => order.kind === "jewellery"
  };
  const count = (id) => orders.filter(tests[id]).length;
  const active = mode === "active";
  const toCollect = orders.filter(paymentDue).reduce((sum, order) => sum + (order.total ?? 0), 0);
  const words = search.trim().toLowerCase();
  const visible = orders.filter((order) =>
    `${order.customer || ""} ${order.brief?.phone || ""} ${order.reference} ${order.items.map((item) => item.name).join(" ")}`.toLowerCase().includes(words) &&
    (!active || tests[filter](order)));
  if (active) {
    visible.sort((a, b) => (nextDeadline(a)?.date || "9999").localeCompare(nextDeadline(b)?.date || "9999") || a.createdAt.localeCompare(b.createdAt));
  }
  const groups = active ? GROUPS.map(([id, title]) => [id, title, visible.filter((order) => urgencyOf(order) === id)]) : [["done", "", visible]];
  const showOnly = (id) => setFilter(filter === id ? "all" : id);

  return (
    <div className="orders-screen">
      <header className="page-head">
        <div className="page-title"><h1>Orders</h1><p>{!active ? `${orders.length} ${mode}` : loading && !orders.length ? "Loading…" : orders.length ? `${orders.length} open, ${count("work")} need you` : "All caught up"}</p></div>
        <div className="head-actions">
          <button type="button" className="icon-btn" onClick={refresh} disabled={loading} aria-label="Refresh orders"><RefreshCw className={loading ? "is-turning" : ""} /></button>
          <button type="button" className="btn small" onClick={() => setCreating(true)}><Plus />New sale</button>
        </div>
        {active && <div className="stats">
          <Stat icon={Clock3} value={count("overdue")} label="Late" tone={`${count("overdue") ? "is-late" : ""}${filter === "overdue" ? " is-picked" : ""}`} onClick={() => showOnly("overdue")} />
          <Stat icon={CalendarDays} value={count("soon")} label="Due in 3 days" tone={`${count("soon") ? "is-soon" : ""}${filter === "soon" ? " is-picked" : ""}`} onClick={() => showOnly("soon")} />
          <Stat icon={Wallet} value={toCollect < 100000 ? money(Math.round(toCollect)) : shortMoney(toCollect)} label="To collect" tone={`is-gold${filter === "payment" ? " is-picked" : ""}`} onClick={() => showOnly("payment")} />
        </div>}
      </header>

      <div className="toolbar">
        <Segments label="Which orders" value={mode} onChange={openQueue} options={[["active", <><Package />Active</>], ["completed", <><Check />Completed</>], ["cancelled", <><Ban />Cancelled</>]]} />
        <div className="search"><Search /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, item or order number" aria-label="Find an order" /></div>
        {active && <div className="strip" role="group" aria-label="Filter active orders">
          {[["all", "All"], ["work", "Needs you"], ["overdue", "Late"], ["soon", "Due in 3 days"], ["pickup", "Ready for pickup"], ["payment", "Not paid"],
            ["premade", "Pre-made"], ["custom", "Custom"], ["jewellery", "Jewellery"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label} <span className="order-count">{count(id)}</span></button>
          ))}
        </div>}
      </div>

      {error && <div className="notice" role="alert">{error}<button type="button" className="btn soft" onClick={refresh}>Try again</button></div>}
      {loading && !orders.length && <div className="order-group" role="status" aria-label="Loading orders">{[1, 2, 3].map((n) => <div key={n} className="skeleton-row order-skeleton" />)}</div>}
      {!loading && !error && !visible.length && (
        <div className="empty">
          <p>{words || filter !== "all" ? "No orders match that." : active ? "No open orders. New sales you add and custom requests from your website show up here." : `No ${mode} orders yet.`}</p>
          {words || filter !== "all" ? <button type="button" className="btn soft" onClick={() => { setSearch(""); setFilter("all"); }}>Show all</button>
            : active && <button type="button" className="btn" onClick={() => setCreating(true)}><Plus />New sale</button>}
        </div>
      )}
      {groups.map(([id, title, list]) => list.length > 0 && (
        <section key={id} className="order-group">
          {title && <h2 data-urgency={id}>{title}<span>{list.length}</span></h2>}
          <div>{list.map((order) => <OrderCard key={order.reference} order={order} mode={mode} today={today} urgency={id} photoOf={photoOf} onOpen={() => setSelected(order)} />)}</div>
        </section>
      ))}

      {creating && <NewOrderSheet items={items} fail={fail} onClose={() => setCreating(false)} onCreated={(order) => {
        const next = order.completedAt ? "completed" : "active";
        setCreating(false);
        if (next !== mode) setOrders([]);
        setMode(next);
        setFilter("all");
        setSearch("");
        refresh();
        setSelected(order);
        notify("Sale saved");
      }} />}
      {selected && <OrderSheet order={selected} photoOf={photoOf} fail={fail} onClose={() => { setSelected(null); refresh(); }}
        onSaved={(order) => {
          setSelected(null);
          refresh();
          notify(order.status === "cancelled" ? "Order cancelled" : order.completedAt ? "Done! Moved to Completed" : "Order saved");
        }} />}
    </div>
  );
}
