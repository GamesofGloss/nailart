import SpinWheel from "../models/SpinWheel.js";
import SpinWheelLead from "../models/SpinWheelLead.js";
import { KINDS, LOSS, MAX_SAVED, MAX_SECTIONS, STARTING_PRIZES, findProblem, resultOf, sliceNames } from "../utils/wheel.js";

/**
 * How many of a gift are in hand, and how many of those nobody has won yet.
 * Worked out from the codes, so a code that runs out unused puts its gift back by itself.
 */
async function countStock(prize) {
  if (prize.stock === null) return { inHand: null, left: null };
  // Codes from before the wheel could be edited have no prizeId
  const mine = { $or: [{ prizeId: prize.id }, { prizeId: { $exists: false }, result: resultOf(prize) }] };
  const [given, promised] = await Promise.all([
    SpinWheelLead.countDocuments({ ...mine, couponRedeemedAt: { $gte: new Date(prize.stockAt) } }),
    SpinWheelLead.countDocuments({
      ...mine,
      couponCode: { $exists: true },
      couponRedeemedAt: { $exists: false },
      couponExpiresAt: { $gt: new Date() }
    })
  ]);
  const inHand = Math.max(0, prize.stock - given);
  return { inHand, left: Math.max(0, inHand - promised) };
}

/** The saved wheel, with live stock: { version, sections, lossName, prizes } */
export async function loadWheel() {
  const saved = await SpinWheel.findOne({ key: "default" }).lean();
  const prizes = saved?.prizes || STARTING_PRIZES;
  const stock = await Promise.all(prizes.map(countStock));
  return {
    version: saved?.version || 0,
    sections: saved?.sections || MAX_SECTIONS,
    lossName: saved?.lossName || LOSS,
    prizes: prizes.map((prize, index) => ({ ...prize, ...stock[index] }))
  };
}

const canWin = ({ isOn, left }) => isOn && left !== 0;
export const winnable = (prizes) => prizes.filter(canWin);

/** What customers see: names only, never the chances or the stock */
export const publicSlices = async () => {
  const wheel = await loadWheel();
  return sliceNames(winnable(wheel.prizes), wheel);
};

let queue = Promise.resolve();
/** Runs `give` only if one is still left. One at a time, so two people can't win the last one. */
export const withStock = (prize, give) => {
  const turn = queue.then(async () => ((await countStock(prize)).left > 0 ? give() : null));
  queue = turn.catch(() => {});
  return turn;
};

export class WheelError extends Error {
  constructor(message, status = 400, id) {
    super(message);
    Object.assign(this, { status, id });
  }
}

const readName = (sent) => (typeof sent === "string" ? sent.replace(/\s+/g, " ").trim() : "");

/** Only known fields, in the right shape. The values themselves are checked by findProblem. */
const readPrize = (sent, current) => {
  const kind = Object.hasOwn(KINDS, sent?.kind) ? sent.kind : null;
  const id = typeof sent?.id === "string" && /^[\w-]{1,40}$/.test(sent.id) ? sent.id : null;
  if (!kind || !id) throw new WheelError("Something's wrong with one of the prizes. Reopen this page and try again.");
  const before = current.find((prize) => prize.id === id);
  // Stock is only sent when the admin typed a new count; otherwise the running count carries on
  const stock = kind !== "gift" ? null : sent.stock === undefined ? before?.stock ?? null : sent.stock;
  return {
    id,
    kind,
    name: readName(sent.name),
    value: ["gift", "delivery"].includes(kind) ? 0 : sent.value,
    minOrder: kind === "delivery" ? 0 : sent.minOrder,
    chance: sent.chance,
    isOn: sent.isOn === true,
    stock,
    ...(stock !== null && { stockAt: sent.stock === undefined && before?.stockAt ? before.stockAt : new Date() })
  };
};

export async function saveWheel({ prizes, version, sections, lossName: sentLossName } = {}) {
  if (!Array.isArray(prizes) || prizes.length > MAX_SAVED || !Number.isInteger(version)) {
    throw new WheelError("The wheel didn't arrive properly. Please try again.");
  }
  const saved = await SpinWheel.findOne({ key: "default" }).lean();
  const next = prizes.map((prize) => readPrize(prize, saved?.prizes || STARTING_PRIZES));
  if (new Set(next.map(({ id }) => id)).size !== next.length) throw new WheelError("Two prizes got mixed up. Reopen this page and try again.");
  const wheel = { prizes: next, sections, lossName: readName(sentLossName) };
  const problem = findProblem(wheel);
  if (problem) throw new WheelError(problem.message, 400, problem.id);

  const changed = new WheelError("The wheel was changed on another device. Reopen this page to see it, then make your change.", 409);
  if (version === 0) {
    await SpinWheel.create(wheel).catch((error) => {
      throw error.code === 11000 ? changed : error;
    });
  } else {
    const { matchedCount } = await SpinWheel.updateOne({ key: "default", version }, { $set: wheel, $inc: { version: 1 } });
    if (!matchedCount) throw changed;
  }
  return loadWheel();
}
