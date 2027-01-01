const whole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const short = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });

/** ₹699 or ₹629.10, never ₹629.1 */
export const money = (amount) => {
  const rounded = Math.round(amount * 100) / 100;
  return (Number.isInteger(rounded) ? whole : exact).format(rounded);
};
export const shortMoney = (amount) => short.format(amount);

const monthFormat = (options) => {
  const format = new Intl.DateTimeFormat("en-IN", { ...options, timeZone: "UTC" });
  return (month) => format.format(new Date(month + "-01"));
};
export const longMonth = monthFormat({ month: "long", year: "numeric" });
export const monthName = monthFormat({ month: "long" });
export const shortMonth = monthFormat({ month: "short" });
export const shortMonthYear = monthFormat({ month: "short", year: "numeric" });
export const moveMonth = (month, by) => {
  const [year, index] = month.split("-").map(Number);
  return new Date(Date.UTC(year, index - 1 + by, 1)).toISOString().slice(0, 7);
};

export const SALE_TYPES = {
  premade: { label: "Pre-made nails", color: "#8f2f5c", ink: "#fff" },
  custom: { label: "Custom orders", color: "#ee86a8", ink: "#461728" },
  jewellery: { label: "Jewellery", color: "#d9a441", ink: "#461728" }
};

/** Finds a product's photo from the name written on an order */
export const photoFinder = ({ nails, jewellery }) => {
  const photos = new Map([...jewellery, ...nails].map((item) => [item.name?.trim().toLowerCase(), item.image]));
  return (name) => photos.get(name?.trim().toLowerCase());
};
