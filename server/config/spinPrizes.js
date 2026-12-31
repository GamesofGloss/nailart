import { randomInt } from "crypto";

export const COUPON_VALID_DAYS = 7;

// `weight` is the chance in 100; the weights must add up to 100.
// `result` must match a segment in src/components/SpinWheelModal.jsx, or the wheel can't land on it.
export const SPIN_PRIZES = [
  { result: "Free Delivery", condition: "On orders under ₹999 (delivery is already free above that)", weight: 25 },
  { result: "Better Luck Next Time!", condition: "", weight: 25, isLoss: true },
  { result: "10% OFF Nail Sets", condition: "On any nail set order", weight: 20 },
  { result: "₹100 OFF", condition: "On orders over ₹999", weight: 10 },
  { result: "Free Adjustable Ring", condition: "With orders over ₹999", weight: 8 },
  { result: "20% OFF Jewellery", condition: "On any jewellery order", weight: 5 },
  { result: "₹500 OFF", condition: "On orders over ₹1,999", weight: 5 },
  { result: "Mystery Gift", condition: "With orders over ₹999", weight: 2 }
];

const TOTAL_WEIGHT = SPIN_PRIZES.reduce((sum, prize) => sum + prize.weight, 0);
if (TOTAL_WEIGHT !== 100) {
  throw new Error(`Spin prize weights must add up to 100, got ${TOTAL_WEIGHT}`);
}

export function pickPrize() {
  let roll = randomInt(TOTAL_WEIGHT);
  for (const prize of SPIN_PRIZES) {
    if (roll < prize.weight) return prize;
    roll -= prize.weight;
  }
  throw new Error("Unreachable: roll exceeded total prize weight");
}

// No 0/O or 1/I, so codes survive being read aloud or retyped
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function createCouponCode() {
  const suffix = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]);
  return `GLOSS-${suffix.join("")}`;
}
