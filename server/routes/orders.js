import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { randomBytes } from "node:crypto";
import Order from "../models/Order.js";
import MaterialPayment from "../models/MaterialPayment.js";
import Product from "../models/Product.js";
import JewelleryProduct from "../models/JewelleryProduct.js";
import SpinWheelLead from "../models/SpinWheelLead.js";
import { isSameSet, readySets } from "../utils/readyMade.js";
import { discountOf } from "../utils/wheel.js";
import { requireAdmin } from "../middleware/auth.js";
import { customOrderLimiter, orderPreviewLimiter } from "../middleware/limits.js";

const router = express.Router();
const clean = (value, max = 180) => typeof value === "string" ? value.trim().slice(0, max) : "";
const round = (value) => Math.round(value * 100) / 100;
const invalid = (message, status = 400) => Object.assign(new Error(message), { status });

const handle = (fn) => async (req, res, next) => {
  res.set("Cache-Control", "no-store");
  try {
    await fn(req, res);
  } catch (err) {
    if (err.name === "VersionError") return res.status(409).json({ success: false, message: "The order changed. Refresh and try again." });
    if (err.status) return res.status(err.status).json({ success: false, message: err.message });
    next(err);
  }
};

const dateOnly = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value) ||
      !Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) throw invalid("Enter a valid date.");
  return value;
};

const sizes = (value) => {
  if (value == null) return undefined;
  if (!Array.isArray(value) || value.length !== 10 ||
      !value.every((mm) => typeof mm === "number" && mm >= 3 && mm <= 35)) throw invalid("Enter all ten nail widths in millimetres.");
  return value;
};

/** What she picked, if the set still comes in it. A bag can be older than the admin's last change. */
const pickOption = (name, picked, offered, usual) => {
  const value = clean(picked) || usual;
  if (value !== usual && offered?.length && !offered.includes(value)) {
    throw invalid(`${name} no longer comes in ${value}. Remove it from your bag, then add it again.`);
  }
  return value;
};

const priceCart = async (body) => {
  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 30) throw invalid("Add 1 to 30 lines to your bag.");
  const items = await Promise.all(body.items.map(async (line) => {
    const id = clean(line?.id);
    const quantity = Number(line?.quantity);
    if (!id || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) throw invalid("Check the quantities in your bag.");
    const jewellery = line.type === "jewellery";
    const model = jewellery ? JewelleryProduct : Product;
    const product = await model.findOne({
      isAvailable: { $ne: false },
      $or: [{ customId: id }, ...(mongoose.isValidObjectId(id) ? [{ _id: id }] : [])]
    }).lean();
    if (!product) throw invalid("An item in your bag is unavailable. Refresh the shop and update your bag.");
    const item = { name: product.name, price: product.price, quantity, type: jewellery ? "jewellery" : "nails" };
    if (!jewellery) {
      item.selectedShape = pickOption(product.name, line.selectedShape, product.availableShapes, product.shape);
      item.selectedLength = pickOption(product.name, line.selectedLength, product.availableLengths, product.defaultLength);
      item.selectedSize = pickOption(product.name, line.selectedSize, product.availableSizes, product.defaultSize);
      const made = readySets(product);
      const { selectedShape: shape, selectedLength: length, selectedSize: size } = item;
      if (made.length && !made.some((set) => isSameSet(set, { shape, length, size }))) {
        throw invalid(`${product.name} isn't available in ${shape}, ${length}, size ${size}. Remove it from your bag, then add it again.`);
      }
      if (item.selectedSize === "Custom") item.measurements = sizes(line.measurements);
    }
    return item;
  }));
  return priceOrder(items, body.coupon);
};

const priceOrder = async (items, coupon) => {
  const subtotal = round(items.reduce((sum, item) => sum + item.quantity * item.price, 0));
  const code = clean(coupon).toUpperCase();
  if (!code) return { items, subtotal, total: subtotal };
  if (!/^GLOSS-[2-9A-HJ-NP-Z]{6}$/.test(code)) throw invalid("Enter a valid GLOSS coupon code.");
  const lead = await SpinWheelLead.findOne({
    couponCode: code, couponExpiresAt: { $gt: new Date() }, couponRedeemedAt: { $exists: false }
  }).lean();
  if (!lead) throw invalid("That coupon is invalid, expired or redeemed.");
  const nails = round(items.reduce((sum, item) => sum + (item.type === "nails" ? item.price * item.quantity : 0), 0));
  const rules = { // codes won before the wheel could be edited
    "10% OFF Nail Sets": [nails > 0, nails * 0.1],
    "20% OFF Jewellery": [subtotal > nails, (subtotal - nails) * 0.2],
    "₹100 OFF": [subtotal > 999, 100],
    "₹500 OFF": [subtotal > 1999, 500],
    "Free Delivery": [subtotal < 999, 0],
    "Free Adjustable Ring": [subtotal > 999, 0],
    "Mystery Gift": [subtotal > 999, 0]
  };
  const [eligible, oldAmount] = rules[lead.result] || [];
  const amount = lead.prize ? discountOf(lead.prize, subtotal, nails) : eligible ? oldAmount : null;
  if (amount === null) throw invalid(lead.condition || "This coupon does not apply to your bag.");
  const discount = round(amount);
  return { items, subtotal, total: round(subtotal - discount), coupon: {
    code, discount, prize: lead.result, expiresAt: lead.couponExpiresAt
  } };
};

const pickupStatus = (status) => ({
  ready_to_ship: "ready_for_pickup", shipped: "ready_for_pickup", delivered: "collected"
}[status] || status);

const paymentDate = (order) => order.paidAt ||
  order.history.find(({ status }) => status === "paid")?.at ||
  (order.status === "paid" ? order.updatedAt : null);
const collectionDate = (order) => order.history.findLast(({ status }) => pickupStatus(status) === "collected")?.at;
const completedDate = (order) => {
  const paid = paymentDate(order);
  if (!paid || pickupStatus(order.status) !== "collected") return null;
  const collected = collectionDate(order) || order.updatedAt;
  return paid > collected ? paid : collected;
};
const canRecordPayment = (status) => ["awaiting_payment", "paid", "in_production", "ready_for_pickup", "collected"].includes(status);

const saleKind = (order) => {
  if (order.kind === "custom" || order.kind === "jewellery") return order.kind;
  return order.items?.length && order.items.every(({ type }) => type === "jewellery") ? "jewellery" : "cart";
};

const adminView = (order) => ({
  reference: order.reference, kind: saleKind(order), status: pickupStatus(order.status), items: order.items,
  subtotal: order.subtotal, total: order.total, coupon: order.coupon, finalDate: order.finalDate,
  paidAt: paymentDate(order), collectedAt: collectionDate(order), completedAt: completedDate(order), refundedAt: order.refundedAt,
  quote: order.quote, design: order.design,
  history: order.history.map(({ status, at }) => ({ status: pickupStatus(status), at })), version: order.__v,
  brief: order.brief, customer: order.customer, followUp: order.followUp,
  notes: order.notes, couponPaymentPending: order.couponPaymentPending, photos: (order.photos || []).map(({ purpose }) => purpose || "inspiration"), createdAt: order.createdAt
});
const exists = (order) => order && (!order.expires || order.expires > new Date());
const changeStatus = (order, status) => {
  order.status = status;
  order.history.push({ status, at: new Date() });
};

router.post("/preview", orderPreviewLimiter, handle(async (req, res) => {
  res.json({ success: true, ...await priceCart(req.body || {}) });
}));

const MAX_INSPIRATION = 3;
const receivePhotos = multer({
  limits: { files: 2, fileSize: 4 * 1024 * 1024, fields: 1, fieldSize: 32_768 }
}).fields([{ name: "sizing", maxCount: 1 }, { name: "inspiration", maxCount: 1 }]);
// The shop shrinks photos before sending them, so these are small
const receiveInspiration = multer({
  limits: { files: MAX_INSPIRATION, fileSize: 2 * 1024 * 1024, fields: 1, fieldSize: 16_384 }
}).fields([{ name: "inspiration", maxCount: MAX_INSPIRATION }]);

const readForm = (receive, problem) => (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();
  receive(req, res, (err) => {
    if (err) return res.status(400).json({ success: false, message: problem });
    try {
      req.body = JSON.parse(req.body.payload);
    } catch {
      return res.status(400).json({ success: false, message: "Invalid order form." });
    }
    next();
  });
};

const readOrderForm = readForm(receivePhotos, "Use one sizing photo and one optional inspiration photo, up to 4 MB each.");
const readCustomOrder = readForm(receiveInspiration, `Add up to ${MAX_INSPIRATION} photos, 2 MB each.`);

const orderPhoto = (file, purpose) => {
  const header = file.buffer.subarray(0, 12).toString("hex");
  let mime;
  if (header.startsWith("ffd8ff")) mime = "image/jpeg";
  if (header.startsWith("89504e470d0a1a0a")) mime = "image/png";
  if (header.startsWith("52494646") && header.endsWith("57454250")) mime = "image/webp";
  if (!mime) throw invalid("Choose a JPG, PNG or WebP photo.");
  return { data: file.buffer, mime, purpose };
};

const CUSTOM_CHOICES = {
  shape: ["Almond", "Square", "Coffin / Ballerina", "Oval", "Stiletto"],
  length: ["Short", "Medium", "Long", "Extra Long"],
  size: ["XS", "S", "M", "L", "Custom"]
};
const MAX_CUSTOM_A_DAY = 100; // photos take up room in the database, so nobody can fill it

/** A customer asks for a custom set. It waits in the admin for a quote. */
router.post("/custom", customOrderLimiter, readCustomOrder, handle(async (req, res) => {
  const body = req.body || {};
  const key = clean(body.key);
  if (!/^[\da-f-]{36}$/i.test(key)) throw invalid("Please reopen the form and try again.");
  const sent = (order) => res.status(201).json({ success: true, reference: order.reference });
  if (clean(body.website)) return sent({ reference: "GOG-THANKYOU" }); // only bots can see that box

  const customKey = "web:" + key;
  const existing = await Order.findOne({ key: customKey }).select("reference");
  if (existing) return sent(existing);

  const customer = clean(body.name, 120);
  if (!customer) throw invalid("Add your name.");
  const phone = clean(body.phone, 30).replace(/\D/g, "").replace(/^(?:0091|91|0)(?=\d{10}$)/, "");
  if (!/^[6-9]\d{9}$/.test(phone)) throw invalid("Enter your 10-digit WhatsApp number.");
  const brief = { phone };
  for (const [part, choices] of Object.entries(CUSTOM_CHOICES)) {
    if (!choices.includes(body[part])) throw invalid(`Choose a ${part}.`);
    brief[part] = body[part];
  }
  if (brief.size === "Custom") brief.measurements = sizes(body.measurements);
  brief.aesthetic = clean(body.aesthetic, 60);
  brief.budget = clean(body.budget, 30);
  brief.inspirationNote = clean(body.description, 1500);
  brief.neededBy = dateOnly(body.neededBy);
  const now = new Date();
  if (brief.neededBy && brief.neededBy < new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now)) throw invalid("Choose a date that hasn't passed.");
  const photos = (req.files?.inspiration || []).map((file) => orderPhoto(file, "inspiration"));
  if (!brief.inspirationNote && !photos.length) throw invalid("Describe your set or add an inspiration photo.");

  const today = await Order.countDocuments({ key: /^web:/, createdAt: { $gt: new Date(now - 86_400_000) } });
  if (today >= MAX_CUSTOM_A_DAY) throw invalid("We have lots of requests right now. Please send yours on WhatsApp.", 429);
  try {
    sent(await Order.create({
      key: customKey, kind: "custom", status: "needs_quote", history: [{ status: "needs_quote", at: now }], customer, brief, photos, items: [],
      token: randomBytes(24).toString("hex"), reference: "GOG-" + randomBytes(5).toString("hex").toUpperCase()
    }));
  } catch (err) {
    if (err.code !== 11000) throw err;
    const twin = await Order.findOne({ key: customKey }).select("reference"); // tapped twice
    if (!twin) throw err;
    sent(twin);
  }
}));

const paidOnDate = (value, now) => {
  if (!value) return now;
  const day = dateOnly(value);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
  if (day > today) throw invalid("Payment date cannot be in the future.");
  return day === today ? now : new Date(day + "T12:00:00+05:30");
};

router.post("/admin", requireAdmin, readOrderForm, handle(async (req, res) => {
  const body = req.body || {};
  const key = clean(body.key);
  if (!/^[\da-f-]{36}$/i.test(key)) throw invalid("Reopen New order and try again.");
  const manualKey = "admin:" + key;
  const existing = await Order.findOne({ key: manualKey }).select("-photos.data");
  if (existing) return res.json({ success: true, order: adminView(existing) });

  if (!["cart", "custom", "jewellery"].includes(body.kind)) throw invalid("Choose a sale type.");
  const kind = body.kind;
  const isCustom = kind === "custom";
  const customer = isCustom ? clean(body.customer, 120) : undefined;
  if (isCustom && !customer) throw invalid("Enter the customer's name.");
  const finalDate = dateOnly(body.finalDate);
  if (!finalDate) throw invalid("Enter a pickup date.");
  const followUp = dateOnly(body.followUp);
  const paid = body.paid === true;
  const collected = body.collected === true;
  const now = new Date();
  const paidAt = paid ? paidOnDate(body.paidOn, now) : undefined;
  const details = { kind, customer, finalDate, followUp, notes: clean(body.notes, 2000) };
  const initialStatus = "awaiting_payment";

  if (isCustom) {
    const sizing = req.files?.sizing?.[0];
    if (!sizing) throw invalid("Add the customer's nail sizing photo.");
    const inspiration = req.files?.inspiration?.[0];
    details.photos = [orderPhoto(sizing, "sizing")];
    if (inspiration) details.photos.push(orderPhoto(inspiration, "inspiration"));
    const description = clean(body.description, 1500);
    if (description) details.brief = { inspirationNote: description };
  }

  if (!Array.isArray(body.items) || !body.items.length || body.items.length > 30) throw invalid("Add between 1 and 30 items.");
  details.items = body.items.map((line) => {
    const name = clean(line?.name);
    const quantity = Number(line?.quantity);
    const price = Number(line?.price);
    if (!name || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 ||
        line.price === "" || line.price == null || !Number.isFinite(price) || price < 0 || price > 1_000_000) {
      throw invalid("Each item needs a name, quantity and unit price.");
    }
    const type = kind === "jewellery" ? "jewellery" : "nails";
    return { name, quantity, price: round(price), type };
  });
  Object.assign(details, await priceOrder(details.items, body.coupon));
  if (paid && details.coupon) throw invalid("Save the order first, then record payment to redeem the coupon.");

  const status = collected ? "collected" : initialStatus;
  const history = [{ status: initialStatus, at: now }];
  if (collected) history.push({ status, at: now });
  let order;
  try {
    order = await Order.create({
      ...details, key: manualKey, status, history, paidAt,
      token: randomBytes(24).toString("hex"), reference: "GOG-" + randomBytes(5).toString("hex").toUpperCase()
    });
  } catch (err) {
    if (err.code !== 11000) throw err;
    order = await Order.findOne({ key: manualKey }).select("-photos.data");
    if (!order) throw err;
  }
  res.status(201).json({ success: true, order: adminView(order) });
}));

router.get("/admin", requireAdmin, handle(async (req, res) => {
  const mode = req.query.mode;
  const collected = { status: { $in: ["collected", "delivered"] } };
  const paid = { $or: [{ paidAt: { $type: "date" } }, { "history.status": "paid" }] };
  let filter = { $and: [{ status: { $nin: ["draft", "cancelled"] } }, { $nor: [{ $and: [collected, paid] }] }] };
  if (mode === "completed" || mode === "closed") filter = { $and: [collected, paid] };
  if (mode === "cancelled") filter = { status: "cancelled" };
  const orders = (await Order.find(filter).select("-photos.data").sort({ updatedAt: -1 })).map(adminView);
  if (mode === "completed" || mode === "closed") orders.sort((a, b) => b.completedAt - a.completedAt);
  res.json({ success: true, orders });
}));

// Money given back isn't income
const paidOrders = { status: { $ne: "draft" }, refundedAt: null, reference: { $not: /^GOG-SAMPLE-/ } };
const paidOrderFilter = (window) => ({
  ...paidOrders,
  $or: [
    { paidAt: window },
    { paidAt: null, history: { $elemMatch: { status: "paid", at: window } } },
    { paidAt: null, status: "paid", updatedAt: window }
  ]
});

const countItems = (popular, { items }, kind) => {
  for (const { name, quantity, type } of items || []) {
    if (!name || !Number.isFinite(quantity) || quantity <= 0) continue;
    const key = name.trim().toLowerCase();
    if (!key) continue;
    const item = popular.get(key) || { name: name.trim(), quantity: 0, type: type === "jewellery" ? type : kind === "cart" ? "premade" : kind };
    item.quantity += quantity;
    popular.set(key, item);
  }
};
const sortedItems = (popular) =>
  [...popular.values()].sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));

const salesPaymentDate = { $ifNull: [
  "$paidAt",
  { $arrayElemAt: [{ $map: {
    input: { $filter: { input: { $ifNull: ["$history", []] }, as: "entry", cond: { $eq: ["$$entry.status", "paid"] } } },
    as: "entry", in: "$$entry.at"
  } }, 0] },
  { $cond: [{ $eq: ["$status", "paid"] }, "$updatedAt", null] }
] };

router.get("/admin/sales", requireAdmin, handle(async (req, res) => {
  const month = clean(req.query.month);
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) throw invalid("Choose a valid sales month.");
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(month + "-01T00:00:00+05:30");
  const end = new Date(Date.UTC(year, monthNumber, 1) - 330 * 60_000);
  const previousStart = new Date(Date.UTC(year, monthNumber - 2, 1) - 330 * 60_000);
  const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
  const [currentYear, currentMonth] = dateFormatter.format(new Date()).slice(0, 7).split("-").map(Number);
  const monthIndex = year * 12 + monthNumber - 1;
  const currentIndex = currentYear * 12 + currentMonth - 1;
  const monthStamp = (index) => new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));
  const reportWindow = { $gte: previousStart, $lt: end };
  const [rows, history] = await Promise.all([
    Order.find(paidOrderFilter(reportWindow)).select("kind status items total subtotal paidAt history updatedAt").lean(),
    Order.aggregate([
      { $match: paidOrders },
      { $project: {
        recordedAt: salesPaymentDate,
        amount: { $ifNull: ["$total", "$subtotal", 0] }
      } },
      { $match: { recordedAt: { $gte: new Date("2000-01-01T00:00:00+05:30"), $lt: new Date(monthStamp(currentIndex + 1).getTime() - 330 * 60_000) } } },
      { $group: {
        _id: { $dateToString: { format: "%Y-%m", date: "$recordedAt", timezone: "Asia/Kolkata" } },
        amount: { $sum: "$amount" }, count: { $sum: 1 }
      } },
      { $sort: { _id: 1 } }
    ])
  ]);
  const firstMonth = monthStamp(Math.min(monthIndex, currentIndex - 11)).toISOString().slice(0, 7);
  const [firstYear, firstIndex] = (history[0]?._id < firstMonth ? history[0]._id : firstMonth).split("-").map(Number);
  const startIndex = Math.max(2000 * 12, firstYear * 12 + firstIndex - 1);
  const historyByMonth = new Map(history.map(({ _id, amount, count }) => [_id, { amount: round(amount), count }]));
  const trend = Array.from({ length: currentIndex - startIndex + 1 }, (_, index) => {
    const period = monthStamp(startIndex + index).toISOString().slice(0, 7);
    return { month: period, ...(historyByMonth.get(period) || { amount: 0, count: 0 }) };
  });
  const sales = { premade: { count: 0, amount: 0 }, custom: { count: 0, amount: 0 }, jewellery: { count: 0, amount: 0 } };
  const daily = {};
  const popular = new Map();
  const payments = [];
  let previousTotal = 0;
  for (const row of rows) {
    const paidAt = paymentDate(row);
    if (!paidAt || paidAt < previousStart || paidAt >= end) continue;
    const amount = row.total ?? row.subtotal ?? 0;
    if (paidAt < start) {
      previousTotal += amount;
      continue;
    }
    const day = dateFormatter.format(paidAt);
    const kind = saleKind(row);
    const type = kind === "cart" ? "premade" : kind;
    sales[type].count += 1;
    sales[type].amount += amount;
    daily[day] = (daily[day] || 0) + amount;
    const items = (row.items || []).map(({ name, quantity }) => ({ name, quantity }));
    payments.push({ id: String(row._id), paidAt, day, type, amount, items });

    countItems(popular, row, kind);
  }
  for (const group of Object.values(sales)) group.amount = round(group.amount);
  for (const day of Object.keys(daily)) daily[day] = round(daily[day]);
  payments.sort((a, b) => b.paidAt - a.paidAt || a.id.localeCompare(b.id));
  const topSets = sortedItems(popular);
  res.json({
    success: true, month, sales, total: round(Object.values(sales).reduce((sum, group) => sum + group.amount, 0)),
    count: payments.length, previousTotal: round(previousTotal),
    daily, trend, topSets, payments
  });
}));

router.get("/admin/sales/payments", requireAdmin, handle(async (req, res) => {
  const now = new Date();
  const dateFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" });
  const today = dateFormatter.format(now);
  const window = { $type: "date", $lte: now };
  const materialWindow = { $lte: today };
  if ("month" in req.query) {
    const month = clean(req.query.month);
    if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) throw invalid("Choose a valid sales month.");
    const [year, monthNumber] = month.split("-").map(Number);
    window.$gte = new Date(month + "-01T00:00:00+05:30");
    window.$lt = new Date(Date.UTC(year, monthNumber, 1) - 330 * 60_000);
    materialWindow.$gte = month + "-01";
    materialWindow.$lte = today < month + "-31" ? today : month + "-31";
  }

  const readPayments = async () => {
    const rows = Order.aggregate([
      { $match: paidOrders },
      { $project: {
        kind: 1, "items.name": 1, "items.quantity": 1, "items.type": 1,
        paidAt: salesPaymentDate, amount: { $ifNull: ["$total", "$subtotal", 0] }
      } },
      { $match: { paidAt: window } },
      { $sort: { paidAt: -1, _id: 1 } }
    ]).cursor();
    const payments = [];
    for await (const row of rows) {
      const kind = saleKind(row);
      payments.push({
        day: dateFormatter.format(row.paidAt),
        type: kind === "cart" ? "premade" : kind,
        amount: row.amount,
        items: (row.items || []).map(({ name, quantity }) => ({ name, quantity }))
      });
    }
    return payments;
  };

  const [payments, materialRows] = await Promise.all([
    readPayments(),
    MaterialPayment.find({ paidOn: materialWindow }).sort({ paidOn: -1, createdAt: -1 }).lean()
  ]);
  const materials = materialRows.map(materialView);
  const revenuePaise = payments.reduce((sum, payment) => sum + Math.round(payment.amount * 100), 0);
  const materialPaise = materials.reduce((sum, payment) => sum + payment.amountPaise, 0);
  res.json({
    success: true, payments, materials,
    summary: { revenuePaise, materialPaise, earningsPaise: revenuePaise - materialPaise }
  });
}));

router.get("/admin/sales/best-sellers", requireAdmin, handle(async (req, res) => {
  const month = clean(req.query.month);
  const range = clean(req.query.months);
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || !["1", "3", "6"].includes(range)) {
    throw invalid("Choose a sales month and a 1-, 3-, or 6-month range.");
  }
  const months = Number(range);
  const [year, monthNumber] = month.split("-").map(Number);
  const firstMonth = new Date(Date.UTC(year, monthNumber - months, 1)).toISOString().slice(0, 7);
  const start = new Date(firstMonth + "-01T00:00:00+05:30");
  const end = new Date(Date.UTC(year, monthNumber, 1) - 330 * 60_000);
  const sales = Order.find(paidOrderFilter({ $gte: start, $lt: end }))
    .select("status kind items.name items.quantity items.type paidAt history updatedAt").lean().cursor();
  const popular = new Map();
  for await (const sale of sales) {
    const paidAt = paymentDate(sale);
    if (paidAt && paidAt >= start && paidAt < end) countItems(popular, sale, saleKind(sale));
  }
  res.json({ success: true, month, firstMonth, months, topSets: sortedItems(popular) });
}));

router.get("/admin/sales/earnings", requireAdmin, handle(async (req, res) => {
  const now = new Date();
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
  const sumRevenue = async () => {
    const totals = { premade: 0, custom: 0, jewellery: 0 };
    const sales = Order.aggregate([
      { $match: paidOrders },
      { $project: {
        kind: 1, "items.type": 1, recordedAt: salesPaymentDate,
        amount: { $ifNull: ["$total", "$subtotal", 0] }
      } },
      { $match: { recordedAt: { $type: "date", $lte: now } } }
    ]).cursor();
    for await (const sale of sales) {
      const kind = saleKind(sale);
      totals[kind === "cart" ? "premade" : kind] += Math.round(sale.amount * 100);
    }
    return totals;
  };
  const [revenuePaise, [materials]] = await Promise.all([
    sumRevenue(),
    MaterialPayment.aggregate([
      { $match: { paidOn: { $lte: today } } },
      { $group: { _id: null, amountPaise: { $sum: "$amountPaise" } } }
    ])
  ]);
  const materialPaise = materials?.amountPaise || 0;
  const earningsPaise = Object.values(revenuePaise).reduce((sum, amount) => sum + amount, 0) - materialPaise;
  res.json({ success: true, revenuePaise, materialPaise, earningsPaise });
}));

const materialView = (payment) => ({
  id: String(payment._id), paidOn: payment.paidOn, amountPaise: payment.amountPaise, note: payment.note
});

router.get("/admin/sales/materials", requireAdmin, handle(async (req, res) => {
  const month = clean(req.query.month);
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) throw invalid("Choose a valid sales month.");
  const payments = await MaterialPayment.find({
    paidOn: { $gte: month + "-01", $lte: month + "-31" }
  }).sort({ paidOn: -1, createdAt: -1 }).lean();
  res.json({
    success: true, payments: payments.map(materialView),
    totalPaise: payments.reduce((sum, payment) => sum + payment.amountPaise, 0)
  });
}));

router.post("/admin/sales/materials", requireAdmin, handle(async (req, res) => {
  const body = req.body || {};
  const key = clean(body.key);
  if (!/^[\da-f-]{36}$/i.test(key)) throw invalid("Reopen material costs and try again.");
  const existing = await MaterialPayment.findOne({ key });
  if (existing) return res.json({ success: true, payment: materialView(existing) });

  const paidOn = dateOnly(body.paidOn);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
  if (!paidOn || paidOn > today || paidOn < "2000-01-01") throw invalid("Enter the date you paid for the materials.");
  const amount = typeof body.amount === "string" || typeof body.amount === "number" ? String(body.amount) : "";
  const amountPaise = Math.round(Number(amount) * 100);
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(amount) || amountPaise < 1 || amountPaise > 100_000_000) {
    throw invalid("Enter a positive amount up to ₹10,00,000, with at most two decimal places.");
  }

  let payment;
  try {
    payment = await MaterialPayment.create({ key, paidOn, amountPaise, note: clean(body.note, 160) });
  } catch (err) {
    if (err.code !== 11000) throw err;
    payment = await MaterialPayment.findOne({ key });
    if (!payment) throw err;
  }
  res.status(201).json({ success: true, payment: materialView(payment) });
}));

router.delete("/admin/sales/materials/:id", requireAdmin, handle(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id) || !await MaterialPayment.findByIdAndDelete(id)) throw invalid("That cost was already removed.", 404);
  res.json({ success: true });
}));

router.get("/admin/:reference/photo/:index", requireAdmin, handle(async (req, res) => {
  const index = Number(req.params.index);
  if (!Number.isInteger(index) || index < 0) throw invalid("Photo not found.", 404);
  const order = await Order.findOne({ reference: req.params.reference }).select("photos");
  const photo = order?.photos[index];
  if (!photo) throw invalid("Photo not found.", 404);
  res.set("X-Content-Type-Options", "nosniff").type(photo.mime).send(photo.data);
}));

const moves = {
  needs_quote: ["design_review", "cancelled"],
  design_review: ["awaiting_payment", "changes_requested", "cancelled"],
  changes_requested: ["design_review", "cancelled"],
  awaiting_payment: ["paid", "in_production", "ready_for_pickup", "cancelled"],
  paid: ["in_production", "ready_for_pickup", "cancelled"],
  in_production: ["ready_for_pickup", "cancelled"],
  ready_for_pickup: ["collected", "cancelled"],
  collected: [], cancelled: []
};

router.patch("/admin/:reference", requireAdmin, handle(async (req, res) => {
  const order = await Order.findOne({ reference: req.params.reference }).select("-photos.data");
  if (!exists(order)) throw invalid("Order not found.", 404);
  const body = req.body || {};
  if (order.__v !== body.version) throw invalid("The order changed. Refresh and try again.", 409);
  const current = pickupStatus(order.status);
  const status = clean(body.status) || current;
  const alreadyPaid = Boolean(paymentDate(order));
  const recordPayment = !alreadyPaid && (body.recordPayment === true || (status === "paid" && current !== "paid"));
  if (recordPayment && (!canRecordPayment(current) || status === "cancelled")) throw invalid("Confirm the order or quote before recording payment.");
  if (order.couponPaymentPending && !recordPayment) {
    throw invalid("Retry recording payment to finish checking this coupon.", 409);
  }
  if (status !== current && !moves[current]?.includes(status)) throw invalid("That status is unavailable.");
  for (const field of ["finalDate", "followUp"]) {
    if (field in body) order[field] = dateOnly(body[field]);
  }
  for (const field of ["customer", "notes"]) {
    if (field in body) order[field] = clean(body[field], field === "customer" ? 120 : 2000);
  }
  if (["needs_quote", "changes_requested"].includes(order.status)) {
    if ("design" in body) order.design = clean(body.design, 2000);
    if ("quote" in body && body.quote !== "") {
      const quote = Number(body.quote);
      if (!Number.isFinite(quote) || quote <= 0 || quote > 1_000_000) throw invalid("Enter a valid quote.");
      order.total = order.quote = round(quote);
    }
  }
  if (status === "design_review" && (!order.quote || !order.design)) throw invalid("Enter the quote and design details.");
  if (status !== current && ["in_production", "ready_for_pickup"].includes(status) && !order.finalDate) throw invalid("Set the promised pickup date.");
  if (body.removeCoupon === true && canRecordPayment(current) && !alreadyPaid && !recordPayment && status === current) {
    if (await SpinWheelLead.exists({ couponOrder: order._id })) throw invalid("This coupon is already claimed for this order. Retry marking it paid.");
    order.total = order.subtotal;
    order.coupon = undefined;
  }
  const recordedAt = recordPayment ? paidOnDate(body.paidOn, new Date()) : null;
  if (recordPayment && order.coupon) {
    if (!order.couponPaymentPending) {
      order.couponPaymentPending = true;
      await order.save();
    }
    const confirmedAt = order.history.find(({ status }) => status === "awaiting_payment")?.at || new Date();
    const lead = await SpinWheelLead.findOneAndUpdate({
      couponCode: order.coupon.code,
      $or: [{ couponOrder: order._id }, { couponExpiresAt: { $gt: confirmedAt }, couponRedeemedAt: { $exists: false } }]
    }, { $set: { couponOrder: order._id, couponRedeemedAt: new Date() } });
    order.couponPaymentPending = undefined;
    if (!lead) {
      await order.save();
      throw invalid("This coupon expired or was used elsewhere. Refresh, then remove it before recording payment.", 409);
    }
  }
  if (recordPayment) order.paidAt = recordedAt;
  if (status !== current) {
    changeStatus(order, status);
    if (status === "cancelled" && alreadyPaid && body.refunded === true) order.refundedAt = new Date();
    order.expires = undefined;
  } else if (order.status !== current) {
    order.status = current;
  }
  await order.save();
  res.json({ success: true, order: adminView(order) });
}));

export default router;
