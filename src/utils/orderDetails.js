export const ORDER_LABELS = {
  draft: "Waiting for WhatsApp confirmation",
  needs_quote: "Prepare quote and design",
  design_review: "Waiting for design approval",
  changes_requested: "Revise the design",
  awaiting_payment: "Confirmed",
  paid: "Paid",
  in_production: "In production",
  ready_for_pickup: "Ready for pickup",
  collected: "Collected",
  ready_to_ship: "Ready for pickup",
  shipped: "Ready for pickup",
  delivered: "Collected",
  cancelled: "Cancelled"
};

export const shopDate = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
export const displayOrderDate = (day) => new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC"
}).format(new Date(day));

export const formatWidths = (widths) => widths
  ? `Left ${widths.slice(0, 5).join("/")}; right ${widths.slice(5).join("/")} mm (thumb to pinky)`
  : "";
