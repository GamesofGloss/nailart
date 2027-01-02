import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, ChevronRight, Clock, EyeOff, Gem, Heart, MessageCircleHeart, Package, Palette, Plus, Settings, Ticket, Users } from "lucide-react";
import { checkSpinCoupon, fetchReviewsAdmin, fetchSpinLeadsAdmin, listOrders } from "../../services/api.js";
import { Photo, Stat, isLive, itemId, rupees } from "./AdminUi.jsx";
import { SpinTicket, SpinSheet, endsSoon } from "./AdminSpins.jsx";

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
};

const AddCard = ({ title, text, image, onClick }) => (
  <button type="button" className="add-card" onClick={onClick}>
    {image && <img src={image} alt="" onError={(e) => e.target.remove()} />}
    <span><b>{title}</b><small>{text}</small></span>
    <i><Plus /></i>
  </button>
);

export const AdminToday = ({
  catalog,
  heroImage,
  fail,
  notify,
  onOpenSettings,
  onAdd,
  onEdit,
  onShowHidden,
  onShowEnding,
  onShowSpins,
  onShowReviews,
  onShowOrders,
  onShowAbout,
  onShowProducts
}) => {
  const [code, setCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [openSpin, setOpenSpin] = useState(null); // { lead, status, code, isCheck }
  const [spins, setSpins] = useState(null); // { ending, latest }
  const [spinsError, setSpinsError] = useState("");
  const [newReviews, setNewReviews] = useState(0);
  const [requests, setRequests] = useState(0);

  const loadSpins = useCallback(async () => {
    try {
      const [ready, latest] = await Promise.all([
        fetchSpinLeadsAdmin({ status: "ready", limit: 100, sortBy: "couponExpiresAt", sortOrder: "asc" }),
        fetchSpinLeadsAdmin({ limit: 6 })
      ]);
      setSpins({
        ending: ready.leads.filter(endsSoon).length,
        ready: ready.totalCount,
        players: latest.totalCount,
        latest: latest.leads
      });
      setSpinsError("");
    } catch (err) {
      setSpinsError(fail(err));
    }
  }, [fail]);

  useEffect(() => {
    loadSpins();
  }, [loadSpins]);

  useEffect(() => {
    fetchReviewsAdmin("pending").then(({ counts }) => setNewReviews(counts.pending)).catch(() => {}); // the Reviews screen shows any error
    listOrders("active").then(({ orders }) => setRequests(orders.filter((order) => order.status === "needs_quote").length)).catch(() => {}); // and Orders does too
  }, []);

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      setCodeError("Paste or type the code first");
      return;
    }
    setIsChecking(true);
    setCodeError("");
    try {
      setOpenSpin({ ...(await checkSpinCoupon(code)), isCheck: true });
    } catch (err) {
      setCodeError(fail(err));
    } finally {
      setIsChecking(false);
    }
  };

  const { nails, jewellery } = catalog.items;
  const hidden = [...nails, ...jewellery].filter((item) => !isLive(item)).length;
  const showcase = [...nails, ...jewellery].filter(isLive).slice(0, 10);
  const isReady = catalog.status === "ready" && spins;

  return (
    <>
      <header className="hero">
        <div className="hero-photo"><img src={heroImage} alt="" /></div>
        <div className="hero-top">
          <div><h1>{greeting()}</h1><p>Here's your shop today</p></div>
          <button type="button" className="icon-btn" onClick={onOpenSettings} aria-label="Settings">
            <Settings />
          </button>
        </div>
        <form onSubmit={handleCheck}>
          <label htmlFor="admin-code"><Ticket />Check a customer's prize code</label>
          <div className="code-box">
            <input
              id="admin-code"
              value={code}
              placeholder="GLOSS-"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck="false"
              onChange={(e) => {
                setCode(e.target.value);
                setCodeError("");
              }}
            />
            <button className="btn" disabled={isChecking}>{isChecking ? "Checking…" : "Check"}</button>
          </div>
          <p className="code-error" aria-live="polite">{codeError}</p>
        </form>
      </header>

      <div className="today">
        <div className="stats">
          <Stat icon={Package} value={catalog.status === "ready" ? nails.filter(isLive).length : "–"} label="Nail sets in shop" onClick={() => onShowProducts("nails")} />
          <Stat icon={Gem} value={catalog.status === "ready" ? jewellery.filter(isLive).length : "–"} label="Jewellery in shop" onClick={() => onShowProducts("jewellery")} />
          <Stat icon={Ticket} tone="is-gold" value={spins?.ready ?? "–"} label="Codes to use" onClick={onShowSpins} />
          <Stat icon={Users} value={spins?.players ?? "–"} label="Wheel players" onClick={onShowSpins} />
        </div>

        <section className="needs panel">
          <h2>Needs you</h2>
          {spinsError && (
            <div className="notice">
              <span>{spinsError}</span>
              <button type="button" className="btn soft" onClick={loadSpins}>Try again</button>
            </div>
          )}
          {!isReady && !spinsError && catalog.status !== "error" && <div className="skeleton-row" />}
          {requests > 0 && (
            <button type="button" className="row" onClick={onShowOrders}>
              <span className="dot warn"><Palette /></span>
              <span>
                <b>{requests} custom {requests === 1 ? "order needs" : "orders need"} a price</b>
                <small>Read the request and send a quote</small>
              </span>
              <ChevronRight />
            </button>
          )}
          {newReviews > 0 && (
            <button type="button" className="row" onClick={onShowReviews}>
              <span className="dot"><MessageCircleHeart /></span>
              <span>
                <b>{newReviews} new {newReviews === 1 ? "review" : "reviews"}</b>
                <small>Read and approve {newReviews === 1 ? "it" : "them"} for your shop</small>
              </span>
              <ChevronRight />
            </button>
          )}
          {spins?.ending > 0 && (
            <button type="button" className="row" onClick={onShowEnding}>
              <span className="dot warn"><Clock /></span>
              <span>
                <b>{spins.ending} {spins.ending === 1 ? "code ends" : "codes end"} soon</b>
                <small>Send a reminder before they expire</small>
              </span>
              <ChevronRight />
            </button>
          )}
          {hidden > 0 && (
            <button type="button" className="row" onClick={onShowHidden}>
              <span className="dot muted"><EyeOff /></span>
              <span>
                <b>{hidden} {hidden === 1 ? "product is" : "products are"} hidden</b>
                <small>Customers can't see {hidden === 1 ? "it" : "them"}</small>
              </span>
              <ChevronRight />
            </button>
          )}
          {isReady && !spins.ending && !hidden && !newReviews && !requests && (
            <div className="row">
              <span className="dot good"><CheckCircle2 /></span>
              <span>
                <b>All caught up</b>
                <small>Nothing needs your attention</small>
              </span>
            </div>
          )}
        </section>

        <section className="adding">
          <h2>Add to your shop</h2>
          <div className="two">
            <AddCard title="Nail set" text="Photos, shapes, sizes" image="/images/lilac_nail.jpg" onClick={() => onAdd("nails")} />
            <AddCard title="Jewellery" text="Rings, jhumkas, chains" image={jewellery.find(isLive)?.image} onClick={() => onAdd("jewellery")} />
          </div>
        </section>

        {showcase.length > 0 && (
          <section className="showcase">
            <div className="section-head">
              <h2>In your shop now</h2>
              <button type="button" className="text-btn" onClick={() => onShowProducts("nails")}>See all<ArrowRight /></button>
            </div>
            <div className="shelf">
              {showcase.map((item) => (
                <button key={itemId(item)} type="button" onClick={() => onEdit(nails.includes(item) ? "nails" : "jewellery", item)} aria-label={`Edit ${item.name}`}>
                  <span className="photo"><Photo src={item.image} /></span>
                  <b>{item.name}</b>
                  <small>{rupees(item.price)}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="panel">
          <button type="button" className="row" onClick={onShowReviews}>
            <span className="dot"><MessageCircleHeart /></span>
            <span><b>Customer reviews</b><small>Approve, reply to or hide them</small></span>
            <ChevronRight />
          </button>
          <button type="button" className="row" onClick={onShowAbout}>
            <span className="dot"><Heart /></span>
            <span><b>About us page</b><small>Change its words, photos and questions</small></span>
            <ChevronRight />
          </button>
        </section>

        <section className="latest">
          <div className="section-head">
            <h2>Latest spins</h2>
            <button type="button" className="text-btn" onClick={onShowSpins}>See all<ArrowRight /></button>
          </div>
          <div className="tickets">
          {spins?.latest.map((lead) => (
            <SpinTicket key={lead.id} lead={lead} onOpen={() => setOpenSpin({ lead })} />
          ))}
          </div>
          {spins?.latest.length === 0 && <p className="quiet">Nobody has spun the wheel yet.</p>}
        </section>
      </div>

      {openSpin && (
        <SpinSheet
          {...openSpin}
          notify={notify}
          onClose={() => setOpenSpin(null)}
          onChanged={loadSpins}
        />
      )}
    </>
  );
};
