import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Ban, ChevronDown, CircleCheck, Gem, Gift, IndianRupee, Minus, Plus, Trash2, Truck } from "lucide-react";
import { fetchWheelAdmin, saveWheelAdmin } from "../../services/api.js";
import {
  KINDS, MAX_NAME, MAX_SAVED, MAX_SECTIONS, MIN_SECTIONS, conditionOf, findProblem, lossChance, resultOf, roomProblem, sliceNames, standardName
} from "../../../server/utils/wheel.js";
import { SpinWheel } from "../SpinWheel.jsx";
import { ConfirmSheet, Segments, Sheet, SheetHead, Switch, onlyDigits } from "./AdminUi.jsx";
import { NailIcon } from "./SaleThumb.jsx";
import "./wheel.css";

const KIND_ICONS = { gift: Gift, money: IndianRupee, nails: NailIcon, jewellery: Gem, delivery: Truck };
const NEW_PRIZE = {
  gift: { name: "", value: "", minOrder: "999" },
  money: { name: "", value: "100", minOrder: "999" },
  nails: { name: "", value: "10", minOrder: "0" },
  jewellery: { name: "", value: "10", minOrder: "0" },
  delivery: { name: "", value: "", minOrder: "0" }
};

/** Boxes hold text while someone types, so a prize on this page keeps its numbers as text */
const toForm = ({ id, kind, name, value, minOrder, chance, isOn, inHand, left }) => ({
  id, kind, name, isOn, chance,
  value: String(value || ""), minOrder: String(minOrder),
  stock: inHand === null ? "" : String(inHand),
  savedStock: inHand === null ? "" : String(inHand),
  promised: inHand === null ? 0 : inHand - left
});
const tidy = (name) => name.replace(/\s+/g, " ").trim();
const SECTION_COUNTS = Array.from({ length: MAX_SECTIONS - MIN_SECTIONS + 1 }, (_, i) => [MIN_SECTIONS + i, MIN_SECTIONS + i]);
const toPrize = ({ id, kind, name, value, minOrder, chance, isOn, stock }) => ({
  id, kind, name: tidy(name), isOn, chance,
  value: Number(value), minOrder: Number(minOrder), stock: stock === "" ? null : Number(stock)
});
const leftOf = ({ stock, promised }) => (stock === "" ? null : Math.max(0, Number(stock) - promised));

const StockPill = ({ prize }) => {
  const left = leftOf(prize);
  if (prize.kind !== "gift") return null;
  if (left === null) return <span className="pill muted">No stock limit</span>;
  return left ? <span className={`pill ${left <= 3 ? "warn" : "good"}`}>{left} left to win</span> : <span className="pill is-out">Run out, not being won</span>;
};

const PrizeFields = ({ prize, onChange, onDelete }) => {
  const { kind, promised } = prize;
  const bind = (name) => ({ value: prize[name], inputMode: "numeric", autoComplete: "off", onChange: (e) => onChange({ [name]: onlyDigits(e.target.value).slice(0, 5) }) });
  return (
    <div className="prize-fields">
      <label>{kind === "gift" ? "Gift name" : "Name on the wheel"}
        <input value={prize.name} maxLength={MAX_NAME} placeholder={standardName(toPrize(prize)) || "e.g. Free Scrunchie"} autoComplete="off" onChange={(e) => onChange({ name: e.target.value })} />
      </label>
      {kind !== "gift" && <small>Leave empty to call it “{standardName(toPrize(prize))}”.</small>}
      <div className="two">
        {kind === "money" && <label>Rupees off (₹)<input {...bind("value")} /></label>}
        {(kind === "nails" || kind === "jewellery") && <label>Percent off (%)<input {...bind("value")} /></label>}
        {kind !== "delivery" && <label>Only on orders over (₹)<input {...bind("minOrder")} /></label>}
        {kind === "gift" && <label>How many do you have?<input {...bind("stock")} placeholder="No limit" /></label>}
      </div>
      {kind !== "delivery" && kind !== "money" && <small>Put 0 for any order.</small>}
      {kind === "gift" && (
        <small>
          Count every one you have with you. It stops being won when they run out. Leave empty for no limit.
          {promised > 0 && <b> {promised} of these {promised === 1 ? "is" : "are"} already promised to winners.</b>}
        </small>
      )}
      <p className="prize-says"><small>Customers will see</small><b>{resultOf(toPrize(prize)) || "Your gift's name"}</b>{conditionOf(toPrize(prize))}</p>
      <button type="button" className="btn small soft is-danger" onClick={onDelete}><Trash2 />Delete this prize</button>
    </div>
  );
};

const PrizeCard = ({ prize, isOpen, problem, onOpen, onChange, onDelete }) => {
  const Icon = KIND_ICONS[prize.kind];
  const clean = toPrize(prize);
  const title = resultOf(clean) || "New gift";
  return (
    <li id={`prize-${prize.id}`} className={`prize-card${prize.isOn ? "" : " is-off"}`}>
      <div className="prize-top">
        <i data-kind={prize.kind}><Icon /></i>
        <span><b>{title}</b><small>{conditionOf(clean)}</small></span>
        <div className="prize-switch"><Switch checked={prize.isOn} label={`${title} on the wheel`} onChange={(isOn) => onChange({ isOn })} /><small>{prize.isOn ? "On" : "Off"}</small></div>
      </div>
      {prize.isOn && (
        <div className="prize-chance" role="group" aria-label={`Chance to win ${title}`}>
          <span><b>Chance to win</b><small>out of 100 spins</small></span>
          <span className="sale-stepper">
            <button type="button" aria-label="Lower the chance" disabled={prize.chance <= 1} onClick={() => onChange({ chance: prize.chance - 1 })}><Minus /></button>
            <input aria-label={`Chance to win ${title}, out of 100`} inputMode="numeric" value={prize.chance || ""} onChange={(e) => onChange({ chance: Number(onlyDigits(e.target.value).slice(0, 3)) })} />
            <button type="button" aria-label="Raise the chance" disabled={prize.chance >= 100} onClick={() => onChange({ chance: prize.chance + 1 })}><Plus /></button>
          </span>
        </div>
      )}
      <div className="prize-foot">
        <StockPill prize={prize} />
        <button type="button" className="text-btn" aria-expanded={isOpen} onClick={onOpen}>{isOpen ? "Close" : prize.kind === "gift" ? "Change name or stock" : "Change name or prize"}<ChevronDown /></button>
      </div>
      {isOpen && <PrizeFields prize={prize} onChange={onChange} onDelete={onDelete} />}
      {problem && <p className="error" role="alert">{problem}</p>}
    </li>
  );
};

/** The wheel as customers will see it, with practice spins at the real chances */
const WheelPreview = ({ prizes, sections, lossName }) => {
  const wheelRef = useRef(null);
  const [trial, setTrial] = useState(""); // '' | 'spinning' | what it landed on
  const winnable = prizes.filter((prize) => prize.isOn && leftOf(prize) !== 0).map(toPrize);
  const slices = sliceNames(winnable, { sections, lossName });

  const spin = async () => {
    setTrial("spinning");
    wheelRef.current.start();
    let roll = Math.floor(Math.random() * 100);
    const won = winnable.find(({ chance }) => (roll -= chance) < 0);
    const name = won ? resultOf(won) : lossName;
    await wheelRef.current.land(Math.max(0, slices.indexOf(name)), { win: Boolean(won) });
    setTrial(name);
  };

  return (
    <div className="wheel-preview">
      <SpinWheel ref={wheelRef} slices={slices} />
      <button type="button" className="btn small soft" disabled={trial === "spinning"} onClick={spin}>{trial === "spinning" ? "Spinning…" : "Try a practice spin"}</button>
      <p aria-live="polite">{trial && trial !== "spinning" ? <>It landed on <b>{trial}</b></> : "Just for you. Nothing is won or saved."}</p>
    </div>
  );
};

const AddPrize = ({ onAdd, onClose }) => (
  <Sheet label="Add a prize" onClose={onClose}>
    <SheetHead title="What kind of prize?" onClose={onClose} />
    <div className="prize-kinds">
      {Object.entries(KINDS).map(([kind, label]) => {
        const Icon = KIND_ICONS[kind];
        return <button key={kind} type="button" onClick={() => onAdd(kind)}><i data-kind={kind}><Icon /></i><b>{label}</b></button>;
      })}
    </div>
  </Sheet>
);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** One line per section name, old against new. Chances are 0 for anything that isn't on the wheel. */
const compareWheels = (before, after) => {
  const chanceOf = (prize) => (prize?.isOn ? prize.chance : 0);
  const row = (id, old, now) => {
    const notes = [];
    if (!old) notes.push(now.isOn ? "New prize" : "New, turned off");
    else if (!now) notes.push("Deleted");
    else {
      if (resultOf(old) !== resultOf(now)) notes.push(`Was “${resultOf(old)}”`);
      if (old.isOn !== now.isOn) notes.push(now.isOn ? "Turned on" : "Turned off");
      if (conditionOf(old) !== conditionOf(now)) notes.push(conditionOf(now));
      if (old.stock !== now.stock) notes.push(now.stock === null ? "No stock limit" : `You have ${now.stock}`);
    }
    return { id, name: resultOf(now || old), old: chanceOf(old), now: chanceOf(now), notes };
  };
  const gone = before.prizes.filter(({ id }) => !after.prizes.some((prize) => prize.id === id));
  return [
    {
      id: "loss", name: after.lossName, old: lossChance(before.prizes), now: lossChance(after.prizes),
      notes: before.lossName === after.lossName ? [] : [`Was “${before.lossName}”`]
    },
    ...after.prizes.map((prize) => row(prize.id, before.prizes.find(({ id }) => id === prize.id), prize)),
    ...gone.map((prize) => row(prize.id, prize, null))
  ].filter(({ old, now, notes }) => old || now || notes.length);
};

/** The last look before customers get the new wheel */
const ReviewChanges = ({ before, after, isSaving, onSave, onClose }) => {
  const rows = compareWheels(before, after);
  const total = (key) => rows.reduce((sum, row) => sum + row[key], 0);
  return (
    <Sheet label="Check your changes" onClose={onClose}>
      <SheetHead title="Check your changes" onClose={onClose} />
      <div className="wheel-review">
        <p>Sections on the wheel: {before.sections === after.sections ? <b>{after.sections}</b> : <b>{before.sections} → {after.sections}</b>}</p>
        <table>
          <thead><tr><th scope="col">Name</th><th scope="col">Old</th><th scope="col">New</th></tr></thead>
          <tbody>
            {rows.map(({ id, name, old, now, notes }) => (
              <tr key={id} className={old !== now || notes.length ? "is-changed" : undefined}>
                <th scope="row">{name}{notes.map((note) => <small key={note}>{note}</small>)}</th>
                <td>{old}%</td>
                <td>{now}%</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row">Total</th><td>{total("old")}%</td><td>{total("now")}%</td></tr></tfoot>
        </table>
        {total("now") === 100 && <p className="review-ok"><CircleCheck />The new chances add up to exactly 100%</p>}
        <div className="actions">
          <button type="button" className="btn" disabled={isSaving} onClick={onSave}>{isSaving ? "Saving…" : "Save and update the live wheel"}</button>
          <button type="button" className="btn soft" disabled={isSaving} onClick={onClose}>Keep editing</button>
        </div>
      </div>
    </Sheet>
  );
};

/** Spins > Edit the wheel. Nothing changes for customers until Save. */
export const WheelEditor = ({ fail, onClose, onSaved }) => {
  const [saved, setSaved] = useState(null); // { version, wheel } as it was loaded
  const [wheel, setWheel] = useState(null); // { sections, lossName, prizes }, with the prizes as text
  const [openId, setOpenId] = useState("");
  const [problem, setProblem] = useState(null); // { id, message }
  const [sheet, setSheet] = useState(""); // 'add' | 'leave' | 'review'
  const [isSaving, setIsSaving] = useState(false);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let isGone = false;
    fetchWheelAdmin()
      .then(({ version, sections, lossName, prizes: loaded }) => {
        if (isGone) return;
        const form = { sections, lossName, prizes: loaded.map(toForm) };
        setSaved({ version, wheel: form });
        setWheel(form);
      })
      .catch((err) => !isGone && setProblem({ message: fail(err) }));
    return () => { isGone = true; };
  }, [fail, tries]);

  const { prizes = [], sections, lossName = "" } = wheel || {};
  const isDirty = Boolean(saved) && !same(wheel, saved.wheel);
  const clean = prizes.map(toPrize);
  const next = { sections, lossName: tidy(lossName), prizes: clean };
  const tooMany = saved && roomProblem(clean, sections);
  const setPrizes = (update) => setWheel((current) => ({ ...current, prizes: update(current.prizes) }));
  const loss = lossChance(clean);
  const onCount = prizes.filter(({ isOn }) => isOn).length;
  const leave = () => (isDirty ? setSheet("leave") : onClose());
  const change = (id) => (values) => {
    setPrizes((list) => list.map((prize) => (prize.id === id ? { ...prize, ...values } : prize)));
    setProblem(null);
  };
  const show = (id) => requestAnimationFrame(() => document.getElementById(`prize-${id}`)?.scrollIntoView({
    block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
  }));

  const add = (kind) => {
    const id = crypto.randomUUID?.() || `prize-${Date.now()}`;
    setPrizes((list) => [...list, { id, kind, ...NEW_PRIZE[kind], chance: 1, isOn: true, stock: "", savedStock: "", promised: 0 }]);
    setProblem(null);
    setOpenId(id);
    setSheet("");
    show(id);
  };

  const report = (found) => {
    setProblem(found);
    if (!found.id) return;
    setOpenId(found.id);
    show(found.id);
  };

  const review = (e) => {
    e.preventDefault();
    const found = findProblem(next);
    if (found) report(found);
    else setSheet("review");
  };

  const save = async () => {
    setIsSaving(true);
    try {
      const sent = prizes.map((prize, index) => {
        const { stock, ...rest } = clean[index];
        return prize.stock === prize.savedStock ? rest : { ...rest, stock }; // an untouched count keeps running on the server
      });
      onSaved(await saveWheelAdmin({ ...next, version: saved.version, prizes: sent }));
    } catch (err) {
      setSheet("");
      report({ id: err.prizeId, message: `Not saved. ${fail(err)}` });
      setIsSaving(false);
    }
  };

  return (
    <Sheet full label="Edit the wheel" onClose={leave}>
      <form className="editor wheel-editor" onSubmit={review} noValidate>
        <header>
          <button type="button" className="icon-btn" onClick={leave} aria-label="Back to Spins"><ArrowLeft /></button>
          <h2>Edit the wheel</h2>
          <span />
        </header>

        {!saved ? (
          <div className="editor-body wheel-loading">
            {problem ? <div className="notice"><span>{problem.message}</span><button type="button" className="btn soft" onClick={() => { setProblem(null); setTries(tries + 1); }}>Try again</button></div> : <div className="skeleton-row" />}
          </div>
        ) : (
          <div className="editor-body">
            <WheelPreview key={JSON.stringify(next)} prizes={prizes} sections={sections} lossName={next.lossName} />
            <div className="editor-fields">
              <section>
                <h2>Sections on the wheel</h2>
                <Segments label="Sections on the wheel" value={sections} options={SECTION_COUNTS} onChange={(count) => { setWheel({ ...wheel, sections: count }); setProblem(null); }} />
                {tooMany
                  ? <p className="error" role="alert">{tooMany}</p>
                  : <p className="quiet">{onCount} {onCount === 1 ? "prize" : "prizes"} turned on. {loss > 0 ? `“${next.lossName}” fills the other ${sections - onCount === 1 ? "section" : `${sections - onCount} sections`}.` : "Every spin wins, so spare sections repeat your prizes."}</p>}
              </section>
              <section>
                <h2>Prizes and chances</h2>
                <p className="quiet">Customers see your changes only after you tap Save. Codes people already won keep their prize.</p>
                <div className="wheel-odds">
                  <div aria-hidden="true">{clean.filter(({ isOn }) => isOn).map(({ id, kind, chance }) => <i key={id} data-kind={kind} style={{ flexGrow: chance }} />)}<i style={{ flexGrow: Math.max(0, loss) }} /></div>
                  <p><b>{100 - loss}</b> of every 100 spins win a prize</p>
                </div>
                <div id="prize-loss" className={`prize-loss${loss < 0 ? " is-over" : ""}`}>
                  <i><Ban /></i>
                  <span><b>{next.lossName || "No prize"}</b><small>{loss < 0 ? `Your prizes add up to ${100 - loss}. Lower some to 100 or less.` : "No prize. This is set for you: it's whatever your prizes don't use up."}</small></span>
                  <strong>{Math.max(0, loss)}</strong>
                  <label>Name when nobody wins
                    <input value={lossName} maxLength={MAX_NAME} autoComplete="off" onChange={(e) => { setWheel({ ...wheel, lossName: e.target.value }); setProblem(null); }} />
                  </label>
                  {problem?.id === "loss" && <p className="error" role="alert">{problem.message}</p>}
                </div>
                <ul className="prize-list">
                  {prizes.map((prize) => (
                    <PrizeCard
                      key={prize.id}
                      prize={prize}
                      isOpen={openId === prize.id}
                      problem={problem?.id === prize.id ? problem.message : ""}
                      onOpen={() => setOpenId(openId === prize.id ? "" : prize.id)}
                      onChange={change(prize.id)}
                      onDelete={() => { setPrizes((list) => list.filter(({ id }) => id !== prize.id)); setProblem(null); }}
                    />
                  ))}
                </ul>
                {prizes.length < MAX_SAVED && <button type="button" className="btn soft" onClick={() => setSheet("add")}><Plus />Add a prize</button>}
                <p className="quiet wheel-count">Turn a prize off to keep it for later.</p>
              </section>
            </div>
          </div>
        )}

        <footer>
          <p className="error" aria-live="polite">{saved && problem && !problem.id ? problem.message : ""}</p>
          <button className="btn" disabled={!isDirty}>{isDirty ? "Check and save" : "No changes to save"}</button>
        </footer>
      </form>

      {sheet === "add" && <AddPrize onAdd={add} onClose={() => setSheet("")} />}
      {sheet === "review" && <ReviewChanges before={{ ...saved.wheel, prizes: saved.wheel.prizes.map(toPrize) }} after={next} isSaving={isSaving} onSave={save} onClose={() => !isSaving && setSheet("")} />}
      {sheet === "leave" && (
        <ConfirmSheet title="Leave without saving?" text="Your changes to the wheel will be lost. Customers will keep seeing the old wheel."
          action="Leave without saving" keep="Keep editing" onConfirm={onClose} onClose={() => setSheet("")} />
      )}
    </Sheet>
  );
};
