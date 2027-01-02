import { useState } from "react";
import { previewOrder } from "../services/api.js";
import { createWhatsAppUrl } from "../utils/whatsapp.js";
import { formatWidths } from "../utils/orderDetails.js";
import { SizingPhotos } from "./SizingPhotos.jsx";
import { isReadyMade } from "../../server/utils/readyMade.js";
import { SavedNailSizes } from "./SavedNailSizes.jsx";
import { useSavedNailSizes } from "../utils/useSavedNailSizes.js";

export function WhatsAppOrderLink({ message, label, disabled = false }) {
  if (disabled) return <button type="button" className="btn-whatsapp order-action" disabled>{label}</button>;
  return <a className="btn-whatsapp order-action" href={createWhatsAppUrl(message)} target="_blank" rel="noopener noreferrer">{label}</a>;
}

function savedCoupon() {
  try {
    const prize = JSON.parse(localStorage.getItem("gog_spin_prize"));
    return new Date(prize?.couponExpiresAt) > new Date() ? prize.couponCode : "";
  } catch {
    return "";
  }
}

export function CartCheckout({ cartItems }) {
  const [widths, saveWidths] = useSavedNailSizes();
  const [useWidths, setUseWidths] = useState(true);
  const [code, setCode] = useState("");
  const [quote, setQuote] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  // Saved widths only work for sets that can be made to size. Pre-made ones stay as they are.
  const canResize = (item) => item.type !== "jewellery" && !isReadyMade(item) && (!item.availableSizes?.length || item.availableSizes.includes("Custom"));
  const items = cartItems.map((item) => {
    const { id, type, quantity, selectedShape, selectedLength, selectedSize } = item;
    const isSized = Boolean(widths && useWidths && canResize(item));
    return { id, type, quantity, selectedShape, selectedLength, selectedSize: isSized ? "Custom" : selectedSize, measurements: isSized ? widths : undefined };
  });
  const hasResizable = cartItems.some(canResize);
  const needsPhotos = items.some((item) => item.selectedSize === "Custom" && !item.measurements);
  const fingerprint = JSON.stringify(items);
  const couponCode = code.trim().toUpperCase();
  const applied = quote?.fingerprint === fingerprint && quote?.coupon?.code === couponCode ? quote : null;
  const saved = savedCoupon();

  const apply = async () => {
    setChecking(true);
    setError("");
    try {
      setQuote({ ...await previewOrder({ items, coupon: couponCode }), fingerprint });
    } catch (err) {
      setQuote(null);
      setError(err.message);
    } finally {
      setChecking(false);
    }
  };

  const message = (order) => {
    const lines = order.items.map((item) => {
      const options = item.type === "nails" ? ` — ${[item.selectedShape, item.selectedLength, item.selectedSize, formatWidths(item.measurements)].filter(Boolean).join(", ")}` : "";
      return `• ${item.quantity} × ${item.name}${options} (₹${item.price} each)`;
    });
    const benefit = order.coupon ? `\nCoupon: ${order.coupon.code} (${order.coupon.prize})` : "";
    return `Hi Games of Gloss! I'd like to order from the website:\n${lines.join("\n")}\nItems total: ₹${order.total}${benefit}${needsPhotos ? "\nFor my custom size, I'll send 2 photos in this chat: my thumb, and my four fingers, beside a coin." : ""}\nPlease confirm payment and pickup details.`;
  };

  return (
    <div className="order-handoff">
      {needsPhotos && (
        <SizingPhotos isFolded>
          <b>Custom size: send 2 photos on WhatsApp.</b> Tap “Order on WhatsApp” below, then add the photos in the chat that opens. They are not uploaded to this website.
        </SizingPhotos>
      )}
      {hasResizable && <>
        <SavedNailSizes value={widths} onChange={saveWidths} />
        {widths && <label className="order-check"><input type="checkbox" checked={useWidths} onChange={(event) => setUseWidths(event.target.checked)} />Use saved widths for the made-to-order nail sets in this bag</label>}
      </>}
      <div className="order-inline">
        <label>Spin coupon<input value={code} onChange={(event) => { setCode(event.target.value); setError(""); }} placeholder="GLOSS-…" maxLength={20} /></label>
        <button type="button" className="order-link" disabled={!couponCode || checking} onClick={apply}>{checking ? "Checking…" : "Apply"}</button>
      </div>
      {saved && !code && <button type="button" className="order-link" onClick={() => setCode(saved)}>Use my saved spin code</button>}
      {error && <p role="alert">{error}</p>}
      {applied && <p>{applied.coupon.prize} · {applied.coupon.discount > 0 && `−₹${applied.coupon.discount} · `}Items total ₹{applied.total} · Expires {new Date(applied.coupon.expiresAt).toLocaleDateString("en-IN")}</p>}
      {couponCode && !applied && <button type="button" className="order-link" onClick={() => { setCode(""); setError(""); }}>Continue without coupon</button>}
      <WhatsAppOrderLink
        message={message(applied || {
          items: items.map((item, index) => ({ ...cartItems[index], ...item })),
          total: cartItems.reduce((sum, item) => sum + Number(item.price) * (Number(item.quantity) || 1), 0)
        })}
        disabled={Boolean(couponCode && !applied)} label="Order on WhatsApp"
      />
    </div>
  );
}
