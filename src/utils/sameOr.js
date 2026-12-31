/** Keeps what is on screen when the fresh copy says the same, so the page isn't drawn again for nothing */
export const sameOr = (shown, fresh) => (JSON.stringify(shown) === JSON.stringify(fresh) ? shown : fresh);
