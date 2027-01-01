// The prize wheel's rules. Used by the server, the shop and the admin, so all three always agree.

export const LOSS = "Better Luck Next Time!";
export const FREE_DELIVERY_OVER = 999;
export const MIN_SECTIONS = 4;
export const MAX_SECTIONS = 8;
export const MAX_SAVED = 12;
export const MAX_NAME = 24;

export const KINDS = {
  gift: "Free gift",
  money: "Money off (₹)",
  nails: "% off nail sets",
  jewellery: "% off jewellery",
  delivery: "Free delivery"
};
const MAX_PERCENT = 50;
const MAX_ORDER = 50000;
const MAX_STOCK = 9999;

/** The prizes until the admin first saves their own. `chance` is out of 100; what's left over is LOSS. */
export const STARTING_PRIZES = [
  { id: "money300", kind: "money", name: "", value: 300, minOrder: 1999, chance: 1, isOn: true, stock: null },
  { id: "ring", kind: "gift", name: "Free Adjustable Ring", value: 0, minOrder: 999, chance: 8, isOn: true, stock: null },
  { id: "money100", kind: "money", name: "", value: 100, minOrder: 999, chance: 2, isOn: true, stock: null },
  { id: "mystery", kind: "gift", name: "Mystery Gift", value: 0, minOrder: 999, chance: 7, isOn: true, stock: null },
  { id: "delivery", kind: "delivery", name: "", value: 0, minOrder: 0, chance: 3, isOn: true, stock: null },
  { id: "jewellery", kind: "jewellery", name: "", value: 10, minOrder: 0, chance: 2, isOn: true, stock: null },
  { id: "nails", kind: "nails", name: "", value: 10, minOrder: 0, chance: 2, isOn: true, stock: null }
];

const rupees = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

/** A prize's name when the admin hasn't given it one. Gifts always need one. */
export const standardName = ({ kind, value }) =>
  ({
    money: `${rupees(value)} OFF`,
    nails: `${value}% OFF Nail Sets`,
    jewellery: `${value}% OFF Jewellery`,
    delivery: "Free Delivery"
  })[kind] || "";

/** What a prize is called everywhere: on the wheel, in the email and on the order */
export const resultOf = (prize) => prize.name || standardName(prize);

/** When the prize counts. A discount with its own name also says here what it really is. */
export const conditionOf = ({ kind, value, minOrder, name }) => {
  const over = `orders over ${rupees(minOrder)}`;
  const on = (offer) => (name ? `${offer} on` : "On");
  if (kind === "delivery") return `${on("Free delivery")} orders under ${rupees(FREE_DELIVERY_OVER)} (delivery is already free above that)`;
  if (kind === "gift") return minOrder ? `With ${over}` : "With any order";
  if (kind === "nails") return minOrder ? `${on(`${value}% off`)} nail sets, in ${over}` : `${on(`${value}% off`)} any nail set order`;
  if (kind === "jewellery") return minOrder ? `${on(`${value}% off`)} jewellery, in ${over}` : `${on(`${value}% off`)} any jewellery order`;
  return `${on(`${rupees(value)} off`)} ${over}`;
};

/** Rupees to take off this bag, or null when the prize doesn't apply to it */
export const discountOf = ({ kind, value, minOrder }, subtotal, nails) => {
  if (kind === "delivery") return subtotal < FREE_DELIVERY_OVER ? 0 : null;
  if (subtotal <= minOrder) return null;
  if (kind === "gift") return 0;
  if (kind === "money") return value;
  const part = kind === "nails" ? nails : subtotal - nails;
  return part > 0 ? (part * value) / 100 : null;
};

export const lossChance = (prizes) => 100 - prizes.reduce((sum, { isOn, chance }) => sum + (isOn ? chance : 0), 0);

const whole = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

const nameProblem = (name) => {
  if (!name) return "Give this a name";
  return name.length > MAX_NAME ? `Keep the name under ${MAX_NAME + 1} letters so it fits on the wheel` : "";
};

/** A discount's own name mustn't promise a different amount, like "₹500 Treat" for ₹300 off */
const saysOtherAmount = ({ kind, value, name }) => {
  if (kind === "gift" || !name) return false;
  const amounts = [...name.matchAll(/(?:₹|\brs\.?)\s*([\d,]+)|(\d+)\s*%/gi)];
  return amounts.some(([, money, percent]) => (kind === "money" ? Number(money?.replaceAll(",", "")) !== value : Number(percent) !== value));
};

/** Too many prizes for the number of sections? Says what to do about it. */
export const roomProblem = (prizes, sections) => {
  const needed = prizes.filter(({ isOn }) => isOn).length + (lossChance(prizes) > 0 ? 1 : 0);
  const extra = needed - sections;
  if (extra <= 0) return "";
  const turnOff = `turn off ${extra} prize${extra === 1 ? "" : "s"}`;
  return needed > MAX_SECTIONS
    ? `That's too many for the wheel. Please ${turnOff}.`
    : `That's too many for ${sections} sections. Choose ${needed} sections, or ${turnOff}.`;
};

/**
 * The first thing wrong with this wheel as { id, message }, or null.
 * `id` is a prize's id, "loss" for the no-win name, or missing when it's about the whole wheel.
 */
export const findProblem = ({ prizes, sections, lossName }) => {
  if (nameProblem(lossName)) return { id: "loss", message: nameProblem(lossName) };
  const names = new Set([lossName.toLowerCase()]);
  for (const prize of prizes) {
    const { id, kind, value, minOrder, chance, stock } = prize;
    const wrong = (message) => ({ id, message });
    if (nameProblem(resultOf(prize))) return wrong(nameProblem(resultOf(prize)));
    if ((kind === "nails" || kind === "jewellery") && !whole(value, 1, MAX_PERCENT)) return wrong(`Choose a discount from 1% to ${MAX_PERCENT}%`);
    if (kind === "money" && !whole(value, 1, MAX_ORDER / 2)) return wrong("Enter how many rupees to take off");
    if (!whole(minOrder, 0, MAX_ORDER)) return wrong(`The smallest order can be up to ${rupees(MAX_ORDER)}`);
    if (kind === "money" && value * 2 > minOrder) return wrong(`${rupees(value)} off needs a smallest order of ${rupees(value * 2)} or more, so you never give away over half the bill`);
    if (!whole(chance, 1, 100)) return wrong("The chance must be 1 or more. To stop a prize, turn it off instead.");
    if (stock !== null && !whole(stock, 0, MAX_STOCK)) return wrong("Enter how many you have, as a number");
    if (saysOtherAmount(prize)) return wrong(`The name says a different discount than the real one (${standardName(prize)}). Change one of them.`);
    const result = resultOf(prize).toLowerCase();
    if (names.has(result)) return wrong(`"${resultOf(prize)}" is already on your list`);
    names.add(result);
  }
  const on = prizes.filter((prize) => prize.isOn);
  if (prizes.length > MAX_SAVED) return { message: `You can keep up to ${MAX_SAVED} prizes` };
  if (!on.length) return { message: "Keep at least one prize turned on" };
  if (!whole(sections, MIN_SECTIONS, MAX_SECTIONS)) return { message: `Choose from ${MIN_SECTIONS} to ${MAX_SECTIONS} sections` };
  if (lossChance(prizes) < 0) return { message: `The chances add up to ${100 - lossChance(prizes)}. Bring them down to 100 or less.` };
  const tooMany = roomProblem(prizes, sections);
  if (tooMany) return { message: tooMany };
  if (on.every(({ stock }) => stock !== null)) return { message: "Keep one prize with no stock limit, so there's always something to win" };
  return null;
};

/**
 * What's written on the wheel, clockwise. Leave out prizes that have run out before calling this.
 * Spare sections say `lossName` again, or repeat the prizes when every spin wins.
 */
export const sliceNames = (prizes, { sections = MAX_SECTIONS, lossName = LOSS } = {}) => {
  const won = prizes.filter(({ isOn }) => isOn).map(resultOf);
  if (lossChance(prizes) <= 0 && won.length) {
    const names = Array.from({ length: Math.max(sections, won.length) }, (_, i) => won[i % won.length]);
    const last = names.length - 1;
    // The last section sits next to the first, so don't let them match
    if (won.length > 2 && names[last] === names[0]) [names[last - 1], names[last]] = [names[last], names[last - 1]];
    return names;
  }
  const losses = Math.max(1, sections - won.length);
  const count = losses + won.length;
  let next = 0;
  return Array.from({ length: count }, (_, i) => ((i * losses) % count < losses ? lossName : won[next++])); // evenly spaced
};
