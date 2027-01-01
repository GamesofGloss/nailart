import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  ChevronRight,
  CircleSlash,
  Copy,
  Download,
  Gift,
  MessageCircle,
  RefreshCw,
  Search,
  Ticket,
  Users,
  XCircle
} from "lucide-react";
import {
  deleteSpinLeadAdmin,
  exportSpinLeadsCsv,
  fetchSpinLeadsAdmin,
  fetchWheelAdmin,
  setSpinCouponRedeemed
} from "../../services/api.js";
import { createWhatsAppUrl } from "../../utils/whatsapp.js";
import { resultOf, sliceNames } from "../../../server/utils/wheel.js";
import { ConfirmSheet, Segments, Sheet, Stat, formatDay } from "./AdminUi.jsx";
import { WheelEditor } from "./WheelEditor.jsx";

const PAGE_SIZE = 25;
const DAY_MS = 24 * 60 * 60 * 1000;
const SOON_DAYS = 3;
const SORTS = {
  newest: { label: "Newest first", query: { sortBy: "createdAt", sortOrder: "desc" } },
  oldest: { label: "Oldest first", query: { sortBy: "createdAt", sortOrder: "asc" } },
  ending: { label: "Ending soonest", query: { sortBy: "couponExpiresAt", sortOrder: "asc" } }
};

const getStatus = (lead) => {
  if (!lead.couponCode) return "lost";
  if (lead.couponRedeemedAt) return "used";
  return new Date(lead.couponExpiresAt) <= new Date() ? "expired" : "ready";
};

const daysLeft = (lead) => Math.ceil((new Date(lead.couponExpiresAt) - Date.now()) / DAY_MS);
export const endsSoon = (lead) => getStatus(lead) === "ready" && daysLeft(lead) <= SOON_DAYS;
const timeLeft = (lead) => (daysLeft(lead) === 1 ? "Less than a day left" : `${daysLeft(lead)} days left`);
const displayName = (lead) => (lead.fullName && lead.fullName !== "—" ? lead.fullName : "");

const whatsappLink = (lead) => {
  const text = `Hi${displayName(lead) ? ` ${displayName(lead)}` : ""}! You won ${lead.result} at Games of Gloss. Your code is ${lead.couponCode} (${lead.condition}). Use it before ${formatDay(lead.couponExpiresAt)}.`;
  return createWhatsAppUrl(text, `91${lead.phoneNumber.replace(/\D/g, "").slice(-10)}`);
};

/** The big words on the ticket stub: "20%", "₹500" or "FREE" */
const stubText = (result) => result.match(/\d+%|₹[\d,]+/)?.[0] || (/^free/i.test(result) ? "Free" : "");

/** One spin, drawn as the prize ticket it is */
export const SpinTicket = ({ lead, onOpen }) => {
  const status = getStatus(lead);
  const pill = {
    ready: () => (daysLeft(lead) === 1 ? "Ends soon" : timeLeft(lead)),
    used: () => "Used",
    expired: () => "Expired",
    lost: () => formatDay(lead.createdAt).replace(/ \d{4}$/, "")
  }[status]();

  return (
    <button type="button" className={`ticket is-${status}`} onClick={onOpen}>
      <span className="stub">
        {status === "lost" ? <CircleSlash /> : stubText(lead.result) || <Gift />}
      </span>
      <span className="ticket-body">
        <b>{lead.result}</b>
        <small>
          {displayName(lead)} {lead.phoneNumber && <span className="phone">{lead.phoneNumber}</span>}
        </small>
        <span className="ticket-foot">
          {lead.couponCode && <code>{lead.couponCode}</code>}
          <span className={`pill${endsSoon(lead) ? " warn" : status === "ready" ? " good" : " muted"}`}>{pill}</span>
        </span>
      </span>
    </button>
  );
};

const CopyLine = ({ label, value }) => {
  const [state, setState] = useState("");
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <span>{value}</span>
        <button
          type="button"
          className="copy"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              setState("Copied");
            } catch {
              setState("Couldn't copy");
            }
            setTimeout(() => setState(""), 1800);
          }}
        >
          <span aria-live="polite">{state}</span>
          <Copy />
        </button>
      </dd>
    </div>
  );
};

/** One person's spin. With `isCheck`, it's the answer to "is this code real?" and `lead` may be missing. */
export const SpinSheet = ({ lead, code, isCheck = false, notify, onClose, onChanged }) => {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  if (!lead) {
    return (
      <Sheet label="Not a real code" onClose={onClose}>
        <div className="verdict bad">
          <XCircle />
          <div><h2>Not a real code</h2>Don't accept it</div>
        </div>
        <p>
          <strong>{code}</strong> was never given to anyone. Check for typing mistakes, or ask the customer to
          copy and paste it.
        </p>
        <div className="actions">
          <button type="button" className="btn soft" onClick={onClose}>Close</button>
        </div>
      </Sheet>
    );
  }

  const status = getStatus(lead);
  const [title, subtitle] = {
    ready: isCheck ? ["Yes, accept it", "This code is real and unused"] : ["Ready to use", timeLeft(lead)],
    used: ["Already used", `Used on ${formatDay(lead.couponRedeemedAt)}`],
    expired: ["Expired", `Ended on ${formatDay(lead.couponExpiresAt)}`],
    lost: ["No code", "This spin didn't give a code"]
  }[status];

  const setUsed = async (used) => {
    setIsBusy(true);
    setError("");
    try {
      await setSpinCouponRedeemed(lead.id, used);
      onChanged();
      onClose();
      notify(
        used ? "Marked as used" : "This code can be used again",
        used
          ? async () => {
              await setSpinCouponRedeemed(lead.id, false);
              onChanged();
            }
          : undefined
      );
    } catch (err) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  if (isDeleting) {
    return (
      <ConfirmSheet
        title="Delete this entry?"
        text={`${lead.couponCode ? "Their code will stop working. " : ""}You'll also lose their phone number and email. This can't be undone.`}
        action="Delete entry"
        onClose={() => setIsDeleting(false)}
        onConfirm={async () => {
          await deleteSpinLeadAdmin(lead.id);
          onChanged();
          onClose();
          notify("Entry deleted");
        }}
      />
    );
  }

  return (
    <Sheet label={title} onClose={onClose}>
      <div className={`verdict${status === "ready" ? "" : status === "lost" ? " neutral" : " bad"}`}>
        {status === "ready" ? <CheckCircle2 /> : <XCircle />}
        <div><h2>{title}</h2>{subtitle}</div>
      </div>
      <dl>
        <div><dt>Result</dt><dd>{lead.result}</dd></div>
        {lead.condition && <div><dt>Condition</dt><dd>{lead.condition}</dd></div>}
        {lead.couponCode && <CopyLine label="Code" value={lead.couponCode} />}
        {displayName(lead) && <div><dt>Name</dt><dd>{displayName(lead)}</dd></div>}
        {lead.phoneNumber && <CopyLine label="Phone" value={lead.phoneNumber} />}
        <CopyLine label="Email" value={lead.email} />
        <div><dt>Spun on</dt><dd>{formatDay(lead.createdAt)}</dd></div>
        {status === "ready" && <div><dt>Ends</dt><dd>{formatDay(lead.couponExpiresAt)}</dd></div>}
      </dl>
      {isCheck && status === "ready" && (
        <p className="tip">
          Before you accept it, make sure the WhatsApp message came from <strong>{lead.phoneNumber}</strong> and
          the order meets the condition.
        </p>
      )}
      <div className="actions">
        <p className="error" aria-live="polite">{error}</p>
        {status === "ready" && (
          <>
            <button type="button" className="btn" disabled={isBusy} onClick={() => setUsed(true)}>Mark as used</button>
            {lead.phoneNumber && (
              <a className="btn whatsapp" href={whatsappLink(lead)} target="_blank" rel="noreferrer">
                <MessageCircle />Message on WhatsApp
              </a>
            )}
          </>
        )}
        {status === "used" && (
          <button type="button" className="btn soft" disabled={isBusy} onClick={() => setUsed(false)}>
            Undo, it wasn't used
          </button>
        )}
        <div className="two">
          <button type="button" className="btn soft" onClick={() => setIsDeleting(true)}>Delete</button>
          <button type="button" className="btn soft" onClick={onClose}>Close</button>
        </div>
      </div>
    </Sheet>
  );
};

export const AdminSpins = ({ initialSort, fail, notify, onWheelChange }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [runOut, setRunOut] = useState([]); // names of gifts with none left
  const [status, setStatus] = useState("ready");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [list, setList] = useState({ leads: [], total: 0, page: 0, pages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [openLead, setOpenLead] = useState(null);
  const [counts, setCounts] = useState(null); // { ready, finished, all }
  const requestRef = useRef(0);
  const endRef = useRef(null);

  const loadPage = useCallback(
    async (page) => {
      const request = ++requestRef.current;
      setIsLoading(true);
      setError("");
      try {
        const data = await fetchSpinLeadsAdmin({ page, limit: PAGE_SIZE, search: search.trim(), status, ...SORTS[sort].query });
        if (request !== requestRef.current) return; // a newer search has replaced this one
        setList((prev) => ({
          // New spins can push rows onto the next page, so drop any already shown
          leads:
            page === 1
              ? data.leads
              : [...prev.leads, ...data.leads.filter((lead) => !prev.leads.some((shown) => shown.id === lead.id))],
          total: data.totalCount,
          page,
          pages: data.totalPages
        }));
      } catch (err) {
        if (request === requestRef.current) setError(fail(err));
      } finally {
        if (request === requestRef.current) setIsLoading(false);
      }
    },
    [search, sort, status, fail]
  );

  useEffect(() => {
    const timer = setTimeout(() => loadPage(1), search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [loadPage, search]);

  const loadCounts = useCallback(async () => {
    try {
      const [ready, finished, all] = await Promise.all(
        ["ready", "finished", "all"].map((name) => fetchSpinLeadsAdmin({ status: name, limit: 1 }))
      );
      setCounts({ ready: ready.totalCount, finished: finished.totalCount, all: all.totalCount });
    } catch {
      setCounts(null); // the list below reports the problem
    }
  }, []);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  const loadRunOut = useCallback(
    () => fetchWheelAdmin().then(({ prizes }) => setRunOut(prizes.filter(({ isOn, left }) => isOn && left === 0).map(resultOf))).catch(() => {}), // the editor reports the problem
    []
  );
  useEffect(() => {
    loadRunOut();
  }, [loadRunOut]);

  const refresh = () => {
    loadPage(1);
    loadCounts();
    loadRunOut();
  };

  const showStatus = (next) => {
    setStatus(next);
    if (sort === "ending") setSort("newest"); // only codes still in use have an end date worth sorting
  };

  const hasMore = list.page > 0 && list.page < list.pages;
  useEffect(() => {
    if (!hasMore || isLoading || error) return undefined;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && loadPage(list.page + 1), {
      rootMargin: "300px"
    });
    observer.observe(endRef.current);
    return () => observer.disconnect();
  }, [hasMore, isLoading, error, list.page, loadPage]);

  const handleExport = async () => {
    try {
      await exportSpinLeadsCsv();
      notify("Spin list downloaded");
    } catch (err) {
      notify(fail(err), undefined, "error");
    }
  };

  return (
    <>
      <header className="page-head">
        <div className="page-title">
          <h1>Spins</h1>
          <p>Everyone who played the wheel</p>
        </div>
        <div className="head-actions">
          <button type="button" className="icon-btn" onClick={refresh} aria-label="Refresh"><RefreshCw /></button>
          <button type="button" className="icon-btn" onClick={handleExport} aria-label="Download spin list"><Download /></button>
        </div>
        <div className="stats">
          <Stat icon={Ticket} tone="is-gold" value={counts?.ready ?? "–"} label="Codes to use" onClick={() => showStatus("ready")} />
          <Stat icon={CheckCircle2} value={counts?.finished ?? "–"} label="Finished" onClick={() => showStatus("finished")} />
          <Stat icon={Users} value={counts?.all ?? "–"} label="Players" onClick={() => showStatus("all")} />
        </div>
      </header>

      <button type="button" className="wheel-card" onClick={() => setIsEditing(true)}>
        <span className="mini-wheel" />
        <span>
          <b>Edit the wheel</b>
          <small>Change sections, names, prizes and chances</small>
          {runOut.length > 0 && <span className="pill is-out">Run out: {runOut.join(", ")}</span>}
        </span>
        <ChevronRight />
      </button>

      <h2 className="spins-list-title">Players and their codes</h2>
      <div className="toolbar">
        <Segments
          label="Show"
          value={status}
          options={[["ready", "To use"], ["finished", "Finished"], ["all", "Everyone"]]}
          onChange={showStatus}
        />
        <div className="search">
          <Search />
          <input
            type="search"
            aria-label="Search spins"
            placeholder="Code, name, phone or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="sort">
          <ArrowDownUp />
          <select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            {Object.entries(SORTS)
              .filter(([id]) => id !== "ending" || status === "ready")
              .map(([id, { label }]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </div>
      </div>

      <div className="tickets">
        {error && (
          <div className="notice">
            <span>{error}</span>
            <button type="button" className="btn soft" onClick={() => loadPage(Math.max(1, list.page))}>Try again</button>
          </div>
        )}
        {list.leads.map((lead) => (
          <SpinTicket key={lead.id} lead={lead} onOpen={() => setOpenLead(lead)} />
        ))}
        {isLoading && (list.page === 0 || hasMore) && <><div className="skeleton-row" /><div className="skeleton-row" /></>}
        {!isLoading && !error && !list.leads.length && (
          <p className="empty">{search ? "Nobody matches that search." : status === "ready" ? "No codes waiting to be used." : "Nobody here yet."}</p>
        )}
        <div ref={endRef} />
      </div>

      {isEditing && (
        <WheelEditor
          fail={fail}
          onClose={() => setIsEditing(false)}
          onSaved={(wheel) => {
            setIsEditing(false);
            loadRunOut();
            onWheelChange(sliceNames(wheel.prizes.filter(({ isOn, left }) => isOn && left !== 0), wheel));
            notify("Saved. Customers see the new wheel now");
          }}
        />
      )}
      {openLead && (
        <SpinSheet lead={openLead} notify={notify} onClose={() => setOpenLead(null)} onChanged={refresh} />
      )}
    </>
  );
};
