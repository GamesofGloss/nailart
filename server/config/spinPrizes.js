import { randomInt } from "crypto";

export const COUPON_VALID_DAYS = 7;

/** One of these prizes, or null for no win. Each `chance` is out of 100. */
export function pickPrize(prizes) {
  let roll = randomInt(100);
  for (const prize of prizes) {
    if (roll < prize.chance) return prize;
    roll -= prize.chance;
  }
  return null;
}

// No 0/O or 1/I, so codes survive being read aloud or retyped
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function createCouponCode() {
  const suffix = Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]);
  return `GLOSS-${suffix.join("")}`;
}
