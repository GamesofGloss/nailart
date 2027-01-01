import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Crown, Download, IndianRupee, Pointer, ReceiptText, X } from "lucide-react";
import { fetchBestSellers, fetchMonthlySales } from "../../services/api.js";
import { displayOrderDate, shopDate } from "../../utils/orderDetails.js";
import { Segments, Stat } from "./AdminUi.jsx";
import { SalesExportSheet } from "./SalesExportSheet.jsx";
import { MaterialCosts, TotalEarnings } from "./SalesFinance.jsx";
import { SaleThumb } from "./SaleThumb.jsx";
import { SALE_TYPES, longMonth, money, monthName, moveMonth, photoFinder, shortMoney, shortMonth, shortMonthYear } from "./salesFormat.js";
import "./sales.css";

const FIRST_ROWS = 6;

const itemSummary = (payment) =>
  payment.items.map(({ name, quantity }) => `${quantity} × ${name}`).join(", ") || SALE_TYPES[payment.type].label;

function pulseRevenueBar(button) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const marker = button.querySelector(".sales-trend-column > span");
  const ripple = marker?.querySelector(".sales-trend-ripple");
  if (!ripple?.animate) return;

  for (const element of [marker, ripple]) {
    for (const animation of element.getAnimations()) animation.cancel();
  }

  const isBar = marker.classList.contains("sales-trend-bar");
  marker.animate([
    { transform: "scale(1)", filter: "brightness(1)" },
    { transform: isBar ? "scale(.96, 1.04)" : "scale(1.45)", filter: "brightness(1.18)", offset: 0.34 },
    { transform: "scale(1)", filter: "brightness(1)" }
  ], { duration: 280, easing: "cubic-bezier(.2,.72,.32,1)" });

  ripple.animate([
    { scale: 0.25, opacity: 0.85 },
    { scale: 1.45, opacity: 0.5, offset: 0.42 },
    { scale: 2.6, opacity: 0 }
  ], { duration: 370, easing: "cubic-bezier(.12,.65,.3,1)" });
}

function RevenueTrend({ report, onMonth }) {
  const viewport = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [scrollState, setScrollState] = useState({ left: false, right: false, selectedVisible: true });
  const highest = Math.max(0, ...report.trend.map(({ amount }) => amount));
  const targetStep = highest / 4;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const step = [1, 2, 2.5, 5, 10].find((scale) => scale >= targetStep / magnitude) * magnitude;
  const ceiling = step * 4;
  const firstMonth = report.trend[0]?.month;

  const trackScroll = (pane) => {
    const max = pane.scrollWidth - pane.clientWidth;
    const left = pane.scrollLeft > 1;
    const right = pane.scrollLeft < max - 1;
    const selected = pane.querySelector('[aria-pressed="true"]');
    const box = selected?.getBoundingClientRect();
    const bounds = pane.getBoundingClientRect();
    const selectedVisible = !box || (box.left >= bounds.left - 2 && box.right <= bounds.right + 2);
    setScrollState((current) => current.left === left && current.right === right && current.selectedVisible === selectedVisible
      ? current : { left, right, selectedVisible });
  };

  useLayoutEffect(() => {
    const pane = viewport.current;
    if (!pane) return;
    const observer = new ResizeObserver(() => trackScroll(pane));
    observer.observe(pane);
    if (pane.firstElementChild) observer.observe(pane.firstElementChild);
    return () => observer.disconnect();
  }, []);

  const revealMonth = () => {
    const pane = viewport.current;
    const selected = pane?.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const paneBox = pane.getBoundingClientRect();
    const box = selected.getBoundingClientRect();
    if (box.left < paneBox.left) pane.scrollLeft += box.left - paneBox.left;
    if (box.right > paneBox.right) pane.scrollLeft += box.right - paneBox.right;
    trackScroll(pane);
  };

  useLayoutEffect(revealMonth, [report.month, firstMonth]);

  const startDrag = (event) => {
    suppressClick.current = false;
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, left: event.currentTarget.scrollLeft };
  };
  const moveDrag = (event) => {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    const distance = event.clientX - start.x;
    if (!suppressClick.current && Math.abs(distance) < 6) return;
    const pane = event.currentTarget;
    if (!suppressClick.current) {
      suppressClick.current = true;
      pane.setPointerCapture(event.pointerId);
      pane.dataset.dragging = "true";
    }
    pane.scrollLeft = start.left - distance;
  };
  const endDrag = (event) => {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
  };
  const scroll = (direction) => {
    const pane = viewport.current;
    if (!pane) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    pane.scrollBy({ left: direction * pane.clientWidth * 0.75, behavior: reducedMotion ? "instant" : "smooth" });
  };

  return (
    <div className="sales-trend">
      <div className="sales-trend-plot">
        <div className="sales-trend-axis" aria-hidden="true">
          {[4, 3, 2, 1, 0].map((index) => <span key={index}>{shortMoney(index * step)}</span>)}
        </div>
        <div className="sales-trend-scroll" ref={viewport} role="group" aria-label="Scrollable monthly revenue graph"
          tabIndex={0} onScroll={(event) => trackScroll(event.currentTarget)} onPointerDown={startDrag} onPointerMove={moveDrag} onPointerUp={endDrag}
          onPointerCancel={endDrag} onLostPointerCapture={endDrag}
          onPointerLeave={(event) => { if (!suppressClick.current) endDrag(event); }}
          onClickCapture={(event) => {
            if (!suppressClick.current || event.detail === 0) return;
            suppressClick.current = false;
            event.preventDefault();
            event.stopPropagation();
          }}>
          <div className="sales-trend-grid">
            <div className="sales-trend-lines" aria-hidden="true">{[0, 1, 2, 3, 4].map((line) => <span key={line} />)}</div>
            {report.trend.map(({ month, amount, count }, index) => {
              const showYear = index === 0 || month.endsWith("-01");
              return (
                <button key={month} type="button" className="sales-trend-month"
                  aria-pressed={month === report.month}
                  aria-label={`${longMonth(month)}, ${money(amount)}, ${count} paid sales`}
                  title={`${longMonth(month)} · ${money(amount)}`}
                  onClick={(event) => {
                    pulseRevenueBar(event.currentTarget);
                    onMonth(month);
                  }}>
                  <span className="sales-trend-column" aria-hidden="true">
                    <span className={amount > 0 ? "sales-trend-bar" : "sales-trend-zero"}
                      style={amount > 0 ? { "--revenue-height": `${amount / ceiling * 100}%` } : undefined}>
                      {month === report.month && amount > 0 && <span className="sales-trend-value">{shortMoney(amount)}</span>}
                      <span className="sales-trend-ripple" />
                    </span>
                  </span>
                  <span className="sales-trend-label">{shortMonth(month)}{showYear && <small>{month.slice(0, 4)}</small>}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="sales-trend-footer">
        <small>Tap a bar to see that month</small>
        <div className="sales-trend-actions">
          {!scrollState.selectedVisible && <button className="sales-trend-return" type="button" onClick={revealMonth}
            aria-label={`Show ${longMonth(report.month)} on the graph`}>
            Back to {shortMonth(report.month)}
          </button>}
          <button type="button" aria-label="Scroll revenue graph left" disabled={!scrollState.left} onClick={() => scroll(-1)}><ChevronLeft /></button>
          <button type="button" aria-label="Scroll revenue graph right" disabled={!scrollState.right} onClick={() => scroll(1)}><ChevronRight /></button>
        </div>
      </div>
    </div>
  );
}

function DailySales({ report, day: selectedDate, onDay }) {
  const [showAllDays, setShowAllDays] = useState(false);
  const chart = useRef(null);
  const [year, month] = report.month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const paymentDays = Object.keys(report.daily).sort().map((date) => Number(date.slice(-2)));
  const days = showAllDays ? Array.from({ length: daysInMonth }, (_, index) => index + 1) : paymentDays;
  const sparse = !showAllDays && days.length <= 2;
  const selected = selectedDate ? Number(selectedDate.slice(-2)) : null;
  const current = days.includes(selected) ? selected : (paymentDays.at(-1) ?? days[0]);
  const max = Math.max(1, ...Object.values(report.daily));
  const monthLabel = shortMonth(report.month);
  const dateFor = (day) => `${report.month}-${String(day).padStart(2, "0")}`;
  const amountFor = (day) => report.daily[dateFor(day)] ?? 0;

  // A busy month is wider than a phone, so bring the chosen day into view
  useLayoutEffect(() => {
    const pane = chart.current;
    const chosen = pane?.querySelector('[aria-pressed="true"]');
    if (!chosen) return;
    const box = chosen.getBoundingClientRect();
    const bounds = pane.getBoundingClientRect();
    if (box.left < bounds.left || box.right > bounds.right) pane.scrollLeft += box.left - bounds.left - (bounds.width - box.width) / 2;
  }, [current, showAllDays]);

  return (
    <div className="sales-daily">
      <div className="sales-daily-toolbar">
        <div className="sales-chart-value" aria-live="polite">
          {current ? <>
            <span><CalendarDays /> {displayOrderDate(dateFor(current))}</span>
            <strong>{money(amountFor(current))}</strong>
          </> : <span>No payments recorded for this month.</span>}
        </div>
        <label className="sales-day-toggle">
          <input type="checkbox" checked={showAllDays} onChange={(event) => {
            const active = event.target.checked;
            if (!active && !paymentDays.includes(selected)) onDay(null);
            if (active && !selectedDate) onDay(dateFor(1));
            setShowAllDays(active);
          }} />
          Show all days
        </label>
      </div>
      {days.length > 0 && <div ref={chart} className="sales-chart" style={{ "--sales-days": days.length }}
        data-payment-days={!showAllDays} data-sparse={sparse} role="group"
        aria-label={showAllDays ? "Revenue for all days" : "Revenue on payment days"}>
        {days.map((day) => {
          const amount = amountFor(day);
          return <button key={day} type="button" aria-pressed={current === day}
            aria-label={`${displayOrderDate(dateFor(day))}, ${money(amount)}`}
            onClick={() => onDay(dateFor(day))}>
            <span className="sales-day-column" aria-hidden="true">
              {sparse && <span className="sales-day-amount">{shortMoney(amount)}</span>}
              <span className="sales-bar" data-zero={amount === 0} style={{ "--sales-bar-height": `${amount / max * 100}%` }} />
            </span>
            <span className="sales-day">{showAllDays ? day : `${day} ${monthLabel}`}</span>
          </button>;
        })}
      </div>}
    </div>
  );
}

function RevenueChart({ report, onMonth, view, onView, day, onDay }) {
  return (
    <section className="sales-card sales-chart-card" aria-label="Revenue chart">
      <div className="sales-head-row">
        <h2>Money in</h2>
        <Segments label="Chart shows" value={view} options={[["monthly", "Months"], ["daily", "Days"]]} onChange={onView} />
      </div>
      {view === "monthly" ? <RevenueTrend report={report} onMonth={onMonth} /> : <DailySales key={report.month} report={report} day={day} onDay={onDay} />}
    </section>
  );
}

const CORNER = 6; // each slice is drawn smaller, then outlined this thick in its own colour to round its corners
const OUTER = 94 - CORNER;
const INNER = 58 + CORNER;
const SMALLEST = 0.055; // so a tiny share can still be seen and tapped

const ringPoint = (angle, radius) => `${(100 + radius * Math.sin(angle)).toFixed(2)} ${(100 - radius * Math.cos(angle)).toFixed(2)}`;

/** One slice. Pulling its sides in by the same distance at both edges keeps the gaps even. */
function slicePath(from, to) {
  const [outer, inner] = [OUTER, INNER].map((radius) => Math.asin((CORNER + 2) / radius));
  const large = (inset) => to - from - 2 * inset > Math.PI ? 1 : 0;
  return `M${ringPoint(from + outer, OUTER)}A${OUTER} ${OUTER} 0 ${large(outer)} 1 ${ringPoint(to - outer, OUTER)}` +
    `L${ringPoint(to - inner, INNER)}A${INNER} ${INNER} 0 ${large(inner)} 0 ${ringPoint(from + inner, INNER)}Z`;
}

/** Rolls a number to its new value instead of jumping there */
function useRollingNumber(target) {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const length = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 550;
    let frame;
    let start;
    const step = (now) => {
      start ??= now;
      const progress = length ? Math.min(1, (now - start) / length) : 1;
      current.current = progress === 1 ? target : from + (target - from) * (1 - (1 - progress) ** 4);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

const STAR = "M0-6C.7-1.7 1.7-.7 6 0 1.7.7.7 1.7 0 6-.7 1.7-1.7.7-6 0-1.7-.7-.7-1.7 0-6Z";

/** The light and sparkles on a slice that was just tapped. Plays once, each time it's put on the page. */
function SliceBurst({ slice: { id, path, color, middle, from, to } }) {
  const spread = Math.min(to - from, Math.PI * 1.3);
  const at = (angle, radius) => ({ x: 100 + radius * Math.sin(angle), y: 100 - radius * Math.cos(angle) });
  const centre = at(middle, 76);
  return (
    <g className="sales-burst" key={id}>
      {path && <>
        <mask id="donut-slice"><path d={path} fill="#fff" stroke="#fff" strokeWidth={CORNER * 2} /></mask>
        <radialGradient id="donut-wave"><stop offset="0.35" stopColor="#fff" stopOpacity="0" /><stop offset="0.72" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <g mask="url(#donut-slice)"><circle className="sales-burst-wave" cx={centre.x} cy={centre.y} r="90" style={{ transformOrigin: `${centre.x}px ${centre.y}px` }} /></g>
      </>}
      {Array.from({ length: 9 }, (_, index) => {
        const angle = middle + (index / 8 - 0.5) * spread * 0.9;
        const start = at(angle, 92);
        const far = at(angle, index % 2 ? 122 : 112);
        return (
          <g key={index} transform={`translate(${start.x} ${start.y})`}>
            <path className="sales-burst-star" d={STAR} fill={index % 3 ? color : "#ecd3a4"}
              style={{ "--x": `${far.x - start.x}px`, "--y": `${far.y - start.y}px`, "--size": index % 2 ? 0.75 : 1.15, animationDelay: `${60 + (index * 37) % 110}ms` }} />
          </g>
        );
      })}
    </g>
  );
}

function Donut({ entries, total, picked, onPick }) {
  const sold = entries.filter(({ share }) => share > 0);
  const sizes = sold.map(({ share }) => Math.max(share / 100, SMALLEST));
  sizes[sizes.indexOf(Math.max(...sizes))] -= sizes.reduce((sum, size) => sum + size, 0) - 1;
  const slices = sold.map((entry, index) => {
    const from = sizes.slice(0, index).reduce((sum, size) => sum + size, 0) * 2 * Math.PI;
    const to = from + sizes[index] * 2 * Math.PI;
    return { ...entry, from, to, middle: (from + to) / 2, path: sold.length > 1 ? slicePath(from, to) : null };
  });
  const chosen = slices.find(({ id }) => id === picked);
  const amount = useRollingNumber(chosen ? chosen.amount : total);
  return (
    <svg className="sales-donut" viewBox="0 0 200 200" aria-hidden="true">
      <defs>{slices.map(({ id, color }) => (
        <linearGradient key={id} id={`donut-${id}`} gradientUnits="userSpaceOnUse" x1="30" y1="10" x2="170" y2="190">
          <stop offset="0" style={{ stopColor: `color-mix(in srgb, ${color} 72%, white)` }} /><stop offset="0.55" stopColor={color} />
          <stop offset="1" style={{ stopColor: `color-mix(in srgb, ${color} 86%, #461728)` }} />
        </linearGradient>
      ))}</defs>
      {!slices.length && <circle cx="100" cy="100" r="76" fill="none" stroke="#f9edf2" strokeWidth="36" />}
      {chosen && <g key={chosen.id} className="sales-glow" stroke={chosen.color} fill="none">
        {chosen.path ? <path d={chosen.path} strokeWidth={CORNER * 2} /> : <circle cx="100" cy="100" r="76" strokeWidth="36" />}
      </g>}
      {slices.map(({ id, path, share, ink, middle }) => (
        <g key={id} className="sales-slice" data-dim={Boolean(chosen) && id !== picked} data-picked={id === picked} onClick={() => onPick(id)}
          style={path ? { "--x": `${(Math.sin(middle) * 6).toFixed(2)}px`, "--y": `${(-Math.cos(middle) * 6).toFixed(2)}px` } : undefined}>
          {path ? <path d={path} fill={`url(#donut-${id})`} stroke={`url(#donut-${id})`} strokeWidth={CORNER * 2} />
            : <circle cx="100" cy="100" r="76" fill="none" stroke={`url(#donut-${id})`} strokeWidth="36" />}
          {path && share >= 9 && <text x={100 + 76 * Math.sin(middle)} y={100 - 76 * Math.cos(middle)} fill={ink}>{Math.round(share)}%</text>}
          {id === picked && <SliceBurst slice={slices.find((slice) => slice.id === id)} />}
        </g>
      ))}
      <g className="sales-donut-middle" onClick={() => { if (chosen) onPick(chosen.id); }}>
        <circle cx="100" cy="100" r="52" />
        {chosen && <circle key={`halo-${chosen.id}`} className="sales-halo" cx="100" cy="100" r="48" stroke={chosen.color} pathLength="1" />}
        <text key={`name-${picked}`} x="100" y="84">{chosen ? chosen.label : "Total"}</text>
        <text x="100" y="106">{amount < 100000 ? money(Math.round(amount)) : shortMoney(amount)}</text>
      </g>
    </svg>
  );
}

/** Tap a slice or its row to see that kind of sale on its own, here and in the payment history */
function SalesMix({ report, picked, onPick }) {
  const entries = Object.entries(SALE_TYPES).map(([id, type]) => {
    const { amount, count } = report.sales[id];
    return { id, ...type, amount, count, share: report.total > 0 ? amount / report.total * 100 : 0 };
  });
  const chosen = entries.find(({ id }) => id === picked);
  const biggest = chosen && report.payments.filter(({ type }) => type === picked).sort((a, b) => b.amount - a.amount)[0];
  const percent = (share) => `${share.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%`;
  const pick = (id) => {
    navigator.vibrate?.(10);
    onPick(id === picked ? null : id);
  };
  return (
    <section className="sales-card sales-mix">
      <h2>Revenue by sale type</h2>
      <div className="sales-mix-content">
        <Donut entries={entries} total={report.total} picked={picked} onPick={pick} />
        <ul>
          {entries.map(({ id, label, amount, count, color, share }) => (
            <li key={id}>
              <button type="button" aria-pressed={id === picked} data-dim={Boolean(chosen) && id !== picked} disabled={!count} onClick={() => pick(id)}>
                <i style={{ background: color }} />
                <span><b>{label}</b><small>{count} paid · {percent(share)}</small></span>
                <b>{money(amount)}</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {chosen ? <div className="sales-picked" key={picked}>
        <p><small>Average sale</small><b>{money(Math.round(chosen.amount / chosen.count))}</b></p>
        <p><small>Biggest sale</small><b>{money(biggest?.amount ?? 0)}</b></p>
        <button type="button" className="btn small" onClick={() => document.querySelector(".sales-payments").scrollIntoView({
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start"
        })}>See {chosen.count === 1 ? "payment" : `${chosen.count} payments`}</button>
      </div> : report.total > 0 && <p className="sales-mix-hint"><Pointer />Tap a slice to look closer</p>}
    </section>
  );
}

/** Long lists start short, so the page stays easy to scroll on a phone */
function ShowMore({ total, open, onToggle }) {
  if (total <= FIRST_ROWS) return null;
  return <button type="button" className="btn soft sales-more" aria-expanded={open} onClick={onToggle}>{open ? "Show less" : `Show all ${total}`}<ChevronDown /></button>;
}

function PaymentHistory({ report, view, day, kind, onKind, photoOf }) {
  const [open, setOpen] = useState(false);
  const today = shopDate();
  const daily = view === "daily" && !kind; // a type picked on the donut shows its whole month
  const payments = report.payments.filter((payment) => (!daily || payment.day === day) && (!kind || payment.type === kind));
  const period = daily ? (day ? displayOrderDate(day) : "Pick a day") : longMonth(report.month);
  return (
    <section className="sales-card sales-payments">
      <div className="sales-head-row">
        <div><h2>Payment history</h2><small>{period}</small></div>
        <span className="pill">{payments.length} {payments.length === 1 ? "payment" : "payments"}</span>
      </div>
      {kind && <button type="button" className="sales-filter" onClick={() => onKind(null)} aria-label={`Showing only ${SALE_TYPES[kind].label}. Show every payment`}>
        <i style={{ background: SALE_TYPES[kind].color }} />Only {SALE_TYPES[kind].label}<X />
      </button>}
      {payments.length ? <ul>
        {(open ? payments : payments.slice(0, FIRST_ROWS)).map((payment) => (
          <li key={payment.id}>
            <SaleThumb photo={payment.items.map(({ name }) => photoOf(name)).find(Boolean)} type={payment.type} />
            <span><b>{itemSummary(payment)}</b><small>{payment.day === today ? "Today" : displayOrderDate(payment.day)} · {SALE_TYPES[payment.type].label}</small></span>
            <b>{money(payment.amount)}</b>
          </li>
        ))}
      </ul> : <p className="quiet">{daily ? "No payments on this day." : "No payments this month."}</p>}
      <ShowMore total={payments.length} open={open} onToggle={() => setOpen(!open)} />
    </section>
  );
}

function BestSellers({ report, photoOf, fail }) {
  const [months, setMonths] = useState(1);
  const [ranges, setRanges] = useState({});
  const [error, setError] = useState(null);
  const [retry, setRetry] = useState(0);
  const [open, setOpen] = useState(false);
  const month = report.month;
  const rangeKey = `${month}-${months}`;
  const range = ranges[rangeKey];

  useEffect(() => {
    if (months === 1 || range) return;
    let active = true;
    fetchBestSellers(month, months).then((response) => {
      if (!active) return;
      setRanges((current) => ({ ...current, [rangeKey]: response }));
      setError(null);
    }).catch((err) => { if (active) setError({ rangeKey, message: fail(err) }); });
    return () => { active = false; };
  }, [month, months, rangeKey, range, retry, fail]);

  const items = months === 1 ? report.topSets : range?.topSets;
  // An older server doesn't say what kind of item it is
  const typeOf = (name) => report.payments.find((payment) => payment.items.some((item) => item.name === name))?.type;
  const message = error?.rangeKey === rangeKey ? error.message : "";
  const first = moveMonth(month, 1 - months);
  const period = months === 1 ? longMonth(month)
    : `${(first.slice(0, 4) === month.slice(0, 4) ? shortMonth : shortMonthYear)(first)} to ${shortMonthYear(month)}`;
  const tryAgain = () => {
    setError(null);
    setRetry((value) => value + 1);
  };

  return (
    <section className="sales-card sales-best" aria-busy={!items && !message}>
      <div className="sales-head-row">
        <div><h2>Best sellers</h2><small>{period}</small></div>
        <Segments label="Best sellers from the last" value={months} options={[[1, "1 month"], [3, "3 months"], [6, "6 months"]]} onChange={(value) => {
          if (months === value && !message) return;
          setMonths(value);
          tryAgain();
        }} />
      </div>
      {message ? <div className="sales-problem"><p className="error" role="alert">{message}</p><button type="button" className="btn soft small" onClick={tryAgain}>Try again</button></div>
        : !items ? <div role="status" aria-label="Loading best sellers">{[1, 2, 3].map((n) => <div key={n} className="skeleton-row" />)}</div>
          : items.length ? <ol>
            {(open ? items : items.slice(0, FIRST_ROWS)).map(({ name, quantity, type }, index) => (
              <li key={name}>
                <span className="sales-rank"><SaleThumb photo={photoOf(name)} type={type || typeOf(name)} /><i>{index ? index + 1 : <Crown aria-label="1" />}</i></span>
                <span><b>{name}</b><span className="sales-best-bar" aria-hidden="true"><i style={{ width: `${quantity / items[0].quantity * 100}%` }} /></span></span>
                <b>{quantity}<small>sold</small></b>
              </li>
            ))}
          </ol> : <p className="quiet">Nothing sold in this time.</p>}
      {!message && items && <ShowMore total={items.length} open={open} onToggle={() => setOpen(!open)} />}
    </section>
  );
}

/** A finished month is compared fairly with the one before it; a month still running isn't */
function Comparison({ report, running }) {
  const { month, total, previousTotal } = report;
  if (!previousTotal) return null;
  const before = monthName(moveMonth(month, -1));
  if (running) return <p className="sales-compare">So far. All of {before} was {money(previousTotal)}</p>;
  const change = (total - previousTotal) / previousTotal * 100;
  return (
    <p className="sales-compare" data-trend={change > 0 ? "up" : change < 0 ? "down" : undefined}>
      {change > 0 ? <ArrowUpRight /> : change < 0 && <ArrowDownRight />}
      {change === 0 ? `Same as ${before}` : `${Math.abs(change).toFixed(1)}% ${change > 0 ? "more" : "less"} than ${before}`}
    </p>
  );
}

export function AdminSales({ items, fail }) {
  const thisMonth = shopDate().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [monthSelected, setMonthSelected] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [view, setView] = useState("monthly");
  const [selectedDay, setSelectedDay] = useState(null);
  const [kind, setKind] = useState(null); // the sale type picked on the donut
  const [report, setReport] = useState(null);
  const [error, setError] = useState(null);
  const [revision, setRevision] = useState(0);
  const [costRevision, setCostRevision] = useState(0);
  const photoOf = useMemo(() => photoFinder(items), [items]);

  useEffect(() => {
    let active = true;
    fetchMonthlySales(month).then((data) => {
      if (active) setReport(data);
    }).catch((err) => { if (active) setError({ month, message: fail(err) }); });
    return () => { active = false; };
  }, [month, revision, fail]);

  const navigate = (value) => {
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(value) || value > thisMonth) return;
    setMonthSelected(true);
    if (value === month) return;
    setError(null);
    setMonth(value);
    setSelectedDay(null);
    setKind(null);
  };

  const message = error?.month === month ? error.message : "";
  const switching = Boolean(report && report.month !== month);
  const loading = !message && (!report || switching);
  const hasRevenue = report?.trend.some(({ amount }) => amount > 0);
  const bestDay = report && Object.entries(report.daily).sort((a, b) => b[1] - a[1])[0];
  const activeDay = report && (selectedDay?.startsWith(report.month + "-")
    ? selectedDay : Object.keys(report.daily).sort().at(-1) ?? null);
  const listedKind = useDeferredValue(kind); // the donut moves first, the list below follows
  const changeView = (nextView) => {
    if (nextView === view) return;
    setView(nextView);
    setSelectedDay(null);
  };

  return (
    <div className="sales-screen">
      <header className="page-head sales-head">
        <div className="page-title"><h1>Sales</h1></div>
        <button type="button" className="btn small soft" onClick={() => setExportOpen(true)}><Download />Export CSV</button>
        <div className="sales-total" data-loading={loading} aria-busy={loading}>
          <small>Money received in {longMonth(month)}</small>
          <strong>{report ? money(report.total) : "₹—"}</strong>
          {report && <Comparison report={report} running={report.month === thisMonth} />}
        </div>
        <div className="stats" data-loading={loading}>
          <Stat icon={ReceiptText} value={report ? report.count : "—"} label="Paid sales" />
          <Stat icon={IndianRupee} value={report?.count ? money(Math.round(report.total / report.count)) : "—"} label="Average sale" />
          <Stat icon={CalendarDays} value={bestDay ? `${Number(bestDay[0].slice(-2))} ${shortMonth(report.month)}` : "—"} label={bestDay ? `Best day, ${shortMoney(bestDay[1])}` : "Best day"} tone="is-gold" />
        </div>
      </header>

      {message && <div className="notice" role="alert">{message}<button type="button" className="btn soft" onClick={() => {
        setError(null);
        setRevision((value) => value + 1);
      }}>Try again</button></div>}
      {!report && loading && <div className="sales-report" role="status" aria-label="Loading sales">{[1, 2, 3].map((n) => <div key={n} className="skeleton-row sales-skeleton" />)}</div>}

      {report && <div className="sales-report" aria-busy={loading}>
        {hasRevenue ? <RevenueChart report={report} onMonth={navigate} view={view} onView={changeView} day={activeDay} onDay={setSelectedDay} />
          : <section className="sales-card"><h2>Money in</h2><p className="quiet">Your chart appears after your first payment.</p></section>}
        <SalesMix report={report} picked={kind} onPick={setKind} />
        <PaymentHistory key={`${report.month}-${view}-${view === "daily" ? activeDay : ""}-${listedKind}`} report={report} view={view} day={activeDay} kind={listedKind} onKind={setKind} photoOf={photoOf} />
        <BestSellers report={report} photoOf={photoOf} fail={fail} />
        <MaterialCosts month={report.month} fail={fail} onChanged={() => setCostRevision((value) => value + 1)} onMonthChange={hasRevenue ? undefined : navigate} />
        <TotalEarnings fail={fail} revision={costRevision} />
      </div>}
      {exportOpen && <SalesExportSheet selectedMonth={monthSelected ? month : null} itemSummary={itemSummary} fail={fail} onClose={() => setExportOpen(false)} />}
    </div>
  );
}
