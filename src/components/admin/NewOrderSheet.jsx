import { useEffect, useRef, useState } from "react";
import { Check, Gem, ImagePlus, Minus, Plus, Sparkles, Trash2, X } from "lucide-react";
import { createAdminOrder } from "../../services/api.js";
import { shopDate } from "../../utils/orderDetails.js";
import { ConfirmSheet, Photo, Sheet, Switch, isLive, itemId } from "./AdminUi.jsx";
import { NailIcon } from "./SaleThumb.jsx";
import { money } from "./salesFormat.js";

const blankItem = () => ({ id: crypto.randomUUID(), name: "", quantity: "1", price: "" });
const isBlank = (item) => !item.name.trim() && item.price === "";
const daysFromNow = (days) => new Date(Date.parse(shopDate()) + days * 86400000).toISOString().slice(0, 10);

function SalePhotoPicker({ title, file, onChange, required = false }) {
  const field = useRef(null);
  const preview = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!file || !preview.current) return;
    const url = URL.createObjectURL(file);
    preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const select = (event) => {
    const next = event.currentTarget.files[0];
    if (!next) return;
    if (next.size > 4 * 1024 * 1024 || !/\.(jpe?g|png|webp)$/i.test(next.name)) {
      event.currentTarget.value = "";
      setError("Choose a JPG, PNG or WebP photo up to 4 MB.");
      return;
    }
    setError("");
    onChange(next);
  };

  const remove = () => {
    if (field.current) field.current.value = "";
    setError("");
    onChange(null);
    field.current?.focus();
  };

  return (
    <div className="sale-photo">
      <label data-attached={Boolean(file)}>
        <input ref={field} type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          required={required && !file} aria-label={file ? `Replace ${title.toLowerCase()}` : title} onChange={select} />
        {file ? <img ref={preview} alt="" /> : <ImagePlus />}
        <b>{title}</b>
        <small>{file ? "Tap to replace" : required ? "Needed" : "Optional"}</small>
      </label>
      {file && <button type="button" aria-label={`Remove ${title.toLowerCase()}`} onClick={remove}><Trash2 /></button>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

export function NewOrderSheet({ items: catalog, fail, onClose, onCreated }) {
  const [form, setForm] = useState({
    customer: "", kind: "cart", notes: "", finalDate: "", followUp: "",
    description: "", coupon: "", paid: false, paidOn: shopDate(), collected: false
  });
  const [items, setItems] = useState(() => [blankItem()]);
  const [busy, setBusy] = useState(false);
  const [sizing, setSizing] = useState(null);
  const [inspiration, setInspiration] = useState(null);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const requestKey = useRef(null);
  const saving = useRef(false);
  const isCustom = form.kind === "custom";
  const isJewellery = form.kind === "jewellery";
  const hasCoupon = Boolean(form.coupon.trim());
  const products = isCustom ? [] : catalog[isJewellery ? "jewellery" : "nails"].filter(isLive);

  const edit = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const editItem = (id, field, value) => {
    setItems((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };
  const countOf = (product) => items.filter((item) => item.name === product.name).reduce((sum, item) => sum + Number(item.quantity), 0);
  const pickProduct = ({ name, price }) => setItems((current) => {
    const match = current.find((item) => item.name === name);
    if (match) return current.map((item) => item === match ? { ...item, quantity: String(Math.min(99, Number(item.quantity) + 1)) } : item);
    const filled = current.filter((item) => !isBlank(item));
    return filled.length >= 30 ? current : [...filled, { ...blankItem(), name, price: String(price) }];
  });
  const changeKind = (kind) => {
    if (kind === form.kind) return;
    // A product picked from one list doesn't belong in the other
    const picked = new Set(products.map(({ name }) => name));
    setItems((current) => {
      const kept = current.filter((item) => !picked.has(item.name));
      return kept.length ? kept : [blankItem()];
    });
    edit("kind", kind);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError("");
    try {
      requestKey.current ||= crypto.randomUUID();
      const data = { ...form, key: requestKey.current, items };
      let body = data;
      if (isCustom) {
        body = new FormData();
        body.append("payload", JSON.stringify(data));
        if (sizing) body.append("sizing", sizing);
        if (inspiration) body.append("inspiration", inspiration);
      }
      const result = await createAdminOrder(body);
      onCreated(result.order);
    } catch (err) {
      setError(fail(err));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  };

  const close = () => {
    if (saving.current) return;
    const started = items.some((item) => !isBlank(item)) || sizing || inspiration || hasCoupon ||
      form.customer || form.description || form.notes || form.finalDate || form.followUp;
    if (started) setAsking(true);
    else onClose();
  };
  const total = items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.price), 0);

  return (
    <Sheet label="New sale" onClose={close} className="order-sheet">
      <form className="order-form" onSubmit={submit}>
        <header className="order-bar-head">
          <h2>New sale</h2>
          <button type="button" className="icon-btn" onClick={close} disabled={busy} aria-label="Close new sale"><X /></button>
        </header>
        <div className="order-scroll">
          <div className="order-panels">
            <div className="sale-kinds" role="group" aria-label="What did you sell?">
              {[["cart", "Pre-made", NailIcon], ["custom", "Custom", Sparkles], ["jewellery", "Jewellery", Gem]].map(([kind, label, Icon]) => (
                <button key={kind} type="button" aria-pressed={form.kind === kind} onClick={() => changeKind(kind)}><Icon />{label}</button>
              ))}
            </div>

            {isCustom && (
              <section className="order-panel">
                <h3>Customer</h3>
                <label>Customer name<input required maxLength={120} value={form.customer} onChange={(e) => edit("customer", e.target.value)} /></label>
                <div className="two">
                  <SalePhotoPicker title="Nail sizing photo" file={sizing} onChange={setSizing} required />
                  <SalePhotoPicker title="Inspiration photo" file={inspiration} onChange={setInspiration} />
                </div>
                <small>JPG, PNG or WebP, up to 4 MB each</small>
                <label>Design notes (optional)<textarea maxLength={1500} value={form.description}
                  onChange={(e) => edit("description", e.target.value)} placeholder="Shape, length, colour or sizing notes" /></label>
              </section>
            )}

            <section className="order-panel">
              <h3>{isCustom ? "What are you making?" : "What did you sell?"}</h3>
              {products.length > 0 && <>
                <small>Tap to add. Tap again for one more.</small>
                <div className="sale-shelf" role="group" aria-label="Your products">
                  {products.map((product) => {
                    const added = countOf(product);
                    return (
                      <button key={itemId(product)} type="button" aria-label={`Add ${product.name}, ${money(product.price)}`} data-added={added > 0} onClick={() => pickProduct(product)}>
                        <span><Photo src={product.image} />{added > 0 && <i>{added}</i>}</span>
                        <b>{product.name}</b><small>{money(product.price)}</small>
                      </button>
                    );
                  })}
                </div>
              </>}
              {items.map(({ id, name, quantity, price }, index) => (
                <div className="sale-item" key={id} role="group" aria-label={`Item ${index + 1}`}>
                  <label>{isJewellery ? "Jewellery name" : "Nail set name"}<input required maxLength={180} value={name} onChange={(e) => editItem(id, "name", e.target.value)} placeholder={isJewellery ? "e.g. Pearl earrings" : "e.g. Chrome French tips"} /></label>
                  <div>
                    <div className="sale-count"><span className="field-label">How many</span><span className="sale-stepper">
                      <button type="button" aria-label="One less" disabled={Number(quantity) <= 1} onClick={() => editItem(id, "quantity", String(Number(quantity) - 1))}><Minus /></button>
                      <input type="number" required min="1" max="99" step="1" inputMode="numeric" aria-label="How many"
                        value={quantity} onChange={(e) => editItem(id, "quantity", e.target.value)} />
                      <button type="button" aria-label="One more" disabled={Number(quantity) >= 99} onClick={() => editItem(id, "quantity", String(Number(quantity) + 1))}><Plus /></button>
                    </span></div>
                    <label>Price each (₹)<input type="number" required min="0" max="1000000" step="0.01" inputMode="decimal"
                      value={price} onChange={(e) => editItem(id, "price", e.target.value)} /></label>
                    {items.length > 1 && <button type="button" className="icon-btn" onClick={() => setItems((current) => current.filter((item) => item.id !== id))}
                      aria-label={`Remove item ${index + 1}`}><Trash2 /></button>}
                  </div>
                </div>
              ))}
              <button type="button" className="btn small soft" disabled={items.length >= 30}
                onClick={() => setItems((current) => [...current, blankItem()])}><Plus />Add something else</button>
              <label>Spin coupon (optional)<input maxLength={20} value={form.coupon} autoCapitalize="characters" autoComplete="off"
                onChange={(e) => setForm((current) => ({ ...current, coupon: e.target.value, paid: e.target.value.trim() ? false : current.paid }))}
                placeholder="GLOSS-…" /></label>
              {hasCoupon && <p className="tip">The discount is worked out when you save. Then record the payment on the saved order to use up the coupon.</p>}
            </section>

            <section className="order-panel">
              <h3>When is pickup?</h3>
              <div className="ideas">
                {[[0, "Today"], [1, "Tomorrow"], [3, "In 3 days"], [7, "In a week"]].map(([days, label]) => {
                  const day = daysFromNow(days);
                  return <button key={days} type="button" aria-pressed={form.finalDate === day} onClick={() => edit("finalDate", day)}>{label}</button>;
                })}
              </div>
              <label>Pickup date<input required type="date" value={form.finalDate} onChange={(e) => edit("finalDate", e.target.value)} /></label>
              {isCustom && <label>Follow up on (optional)<input type="date" value={form.followUp} onChange={(e) => edit("followUp", e.target.value)} /></label>}
            </section>

            <section className="order-panel">
              <div className="setting"><span><b>Already paid</b>{hasCoupon && <small>Save first when there's a coupon</small>}</span>
                <Switch label="Already paid" checked={form.paid && !hasCoupon} disabled={hasCoupon} onChange={(on) => edit("paid", on)} /></div>
              {form.paid && !hasCoupon && <label>Paid on<input required type="date" max={shopDate()} value={form.paidOn}
                onChange={(e) => edit("paidOn", e.target.value)} /></label>}
              <div className="setting"><b>Already collected</b><Switch label="Already collected" checked={form.collected} onChange={(on) => edit("collected", on)} /></div>
              <label>Private notes (optional)<textarea maxLength={2000} value={form.notes} onChange={(e) => edit("notes", e.target.value)} placeholder="Only you can see this" /></label>
            </section>
          </div>
        </div>
        <footer className="order-foot">
          <p className="error" role="alert">{error}</p>
          <div>
            <span className="sale-total"><small>{hasCoupon ? "Before coupon" : "Total"}</small><b>{money(total || 0)}</b></span>
            <button type="submit" className="btn" disabled={busy}><Check />{busy ? "Saving…" : "Save sale"}</button>
          </div>
        </footer>
      </form>
      {asking && <ConfirmSheet title="Throw away this sale?" text="You haven't saved it yet." action="Throw it away" keep="Keep editing" onConfirm={onClose} onClose={() => setAsking(false)} />}
    </Sheet>
  );
}
