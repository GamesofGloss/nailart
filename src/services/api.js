// ============================================================================
// GAMES OF GLOSS — FULL-STACK API SERVICE (MONGODB ATLAS + IMAGEKIT)
// Connects frontend to the Node.js backend for products and authentication
// ============================================================================

import { withSlugs } from "../../server/utils/slugs.js";

const TOKEN_KEY = "gog_admin_jwt";
const ADMIN_KEY = "gog_admin_user";

// Configurable API Base with smart local detection
export const getApiBase = () => {
  if (typeof window !== "undefined") {
    const isLocal =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    if (isLocal) {
      if (import.meta.env.VITE_API_URL && !import.meta.env.VITE_API_URL.includes("onrender.com")) {
        return import.meta.env.VITE_API_URL.replace(/\/$/, "");
      }
      return "http://localhost:5000";
    }
  }
  return (
    import.meta.env.VITE_API_URL || "https://nailart-85il.onrender.com"
  ).replace(/\/$/, "");
};

export const API_BASE = getApiBase();

/**
 * Authentication Helpers
 */
export const getAdminToken = () => {
  return localStorage.getItem(TOKEN_KEY) || "";
};

export const getAdminUser = () => {
  try {
    const raw = localStorage.getItem(ADMIN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const isAuthenticated = () => {
  try {
    const { exp } = JSON.parse(atob(getAdminToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return exp * 1000 > Date.now();
  } catch {
    return false;
  }
};

export const setAdminSession = (token, user) => {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ADMIN_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent("gog_admin_auth_changed", { detail: { authenticated: true, user } }));
};

export const clearAdminSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ADMIN_KEY);
  window.dispatchEvent(new CustomEvent("gog_admin_auth_changed", { detail: { authenticated: false, user: null } }));
};

export const getAuthHeaders = () => {
  const token = getAdminToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

/**
 * Admin Login
 * POST /api/admin/login
 */
export const adminLogin = async (username, password) => {
  try {
    const res = await fetch(`${API_BASE}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || "Invalid admin credentials");
    }
    setAdminSession(data.token, data.user);
    return data;
  } catch (err) {
    console.error("Admin login error:", err);
    throw err;
  }
};

/**
 * Admin: Change Password (hashed & updated in MongoDB)
 * PUT /api/admin/change-password
 */
export const changeAdminPassword = async ({
  currentPassword,
  newPassword,
  confirmPassword
}) => {
  const res = await fetch(`${API_BASE}/api/admin/change-password`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword })
  });

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      res.status === 401
        ? "Admin session expired. Please log out and log in again."
        : `Failed to change password (HTTP ${res.status})`
    );
  }

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to update password");
  }

  setAdminSession(data.token, getAdminUser()); // the old token stopped working

  return data;
};

/**
 * Admin Logout
 */
export const adminLogout = async () => {
  try {
    await fetch(`${API_BASE}/api/admin/logout`, {
      method: "POST",
      headers: { ...getAuthHeaders() }
    });
  } catch (err) {
    console.warn("Logout request failed:", err);
  } finally {
    clearAdminSession();
  }
};

/**
 * Fetch All Products from MongoDB Atlas
 * GET /api/products
 */
export const fetchProductsFromDb = async () => {
  try {
    const res = await fetch(`${API_BASE}/api/products`);
    if (!res.ok) throw new Error("Failed to fetch products from backend");
    const data = await res.json();
    return withSlugs(data.products || []);
  } catch (err) {
    console.error("Error fetching products from MongoDB:", err);
    throw err;
  }
};

/**
 * Upload Image(s) directly to ImageKit via backend
 * POST /api/upload
 * Returns array of ImageKit CDN URLs
 */
export const uploadImagesToImageKit = async (files) => {
  if (!files || !files.length) return [];

  const formData = new FormData();
  for (const file of files) {
    formData.append("images", file);
  }

  const res = await fetch(`${API_BASE}/api/upload`, {
    method: "POST",
    headers: {
      ...getAuthHeaders()
    },
    body: formData
  });

  let data = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await res.json();
  } else {
    const text = await res.text();
    throw new Error(
      res.status === 401
        ? "Admin session expired. Please log out and log in again."
        : `Upload failed (HTTP ${res.status}): ${text.slice(0, 120) || "Unexpected server response"}`
    );
  }

  if (!res.ok || !data?.success) {
    throw new Error(data?.message || "Failed to upload image(s) to ImageKit");
  }

  return data.urls || [];
};

/**
 * Create a new product in MongoDB Atlas
 * POST /api/products
 */
export const createProductInDb = async (productData) => {
  const res = await fetch(`${API_BASE}/api/products`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify(productData)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to save product in MongoDB");
  }

  return data.product;
};

/**
 * Update product in MongoDB Atlas
 * PUT /api/products/:id
 */
export const updateProductInDb = async (id, productData) => {
  const res = await fetch(`${API_BASE}/api/products/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify(productData)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to update product in MongoDB");
  }

  return data.product;
};

/**
 * Delete product in MongoDB Atlas
 * DELETE /api/products/:id
 */
export const deleteProductFromDb = async (id) => {
  const res = await fetch(`${API_BASE}/api/products/${id}`, {
    method: "DELETE",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to delete product from MongoDB");
  }

  return true;
};

/**
 * Clear All Products from MongoDB Atlas
 * DELETE /api/products/admin/clear-all
 */
export const clearAllProductsFromDb = async () => {
  const res = await fetch(`${API_BASE}/api/products/admin/clear-all`, {
    method: "DELETE",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to clear products from MongoDB");
  }

  return true;
};

/**
 * Seed Coquette Affair Demo Template into MongoDB Atlas
 * POST /api/products/admin/seed-demo
 */
export const seedDemoProductInDb = async () => {
  const res = await fetch(`${API_BASE}/api/products/admin/seed-demo`, {
    method: "POST",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to seed demo product in MongoDB");
  }

  return data.product;
};

// ============================================================================
// SPIN THE WHEEL LEADS API
// ============================================================================

/**
 * Public: Submit visitor contact info and record spin lead
 * POST /api/spin-leads
 */
export const submitSpinLead = async ({
  email,
  consent = true,
  fullName = "",
  phoneNumber,
  spinKey
}) => {
  const res = await fetch(`${API_BASE}/api/spin-leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fullName: fullName.trim(),
      phoneNumber: phoneNumber.trim(),
      email: email.trim().toLowerCase(),
      consent,
      spinKey
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    const error = new Error(data.message || "Failed to submit spin entry");
    error.alreadySpun = data.alreadySpun || res.status === 409;
    throw error;
  }

  return data;
};

/**
 * Admin: Fetch spin leads with pagination, search & sorting
 * GET /api/admin/spin-leads
 */
export const fetchSpinLeadsAdmin = async ({
  page = 1,
  limit = 20,
  search = "",
  sortBy = "createdAt",
  sortOrder = "desc",
  status = "all" // 'ready' (unused codes) | 'finished' (used or expired) | 'all'
} = {}) => {
  const query = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
    sortBy,
    sortOrder,
    status
  });

  const res = await fetch(`${API_BASE}/api/admin/spin-leads?${query.toString()}`, {
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to fetch spin leads from server");
  }

  return data;
};

/**
 * Admin: Export spin leads as CSV
 */
export const exportSpinLeadsCsv = async () => {
  const res = await fetch(`${API_BASE}/api/admin/spin-leads/export`, {
    headers: {
      ...getAuthHeaders()
    }
  });

  if (!res.ok) {
    throw new Error("Failed to export spin leads CSV");
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `games-of-gloss-spin-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
  return true;
};

/** Admin: The wheel's prizes, chances and live stock: { version, sections, lossName, prizes } */
const wheelRequest = async (options) => {
  const res = await fetch(`${API_BASE}/api/admin/spin-leads/wheel`, {
    ...options,
    headers: { "Content-Type": "application/json", ...getAuthHeaders() }
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 404 && !data.message) throw new Error("The shop's server is still running an older version. Restart or update it, then try again.");
  if (!res.ok || !data.success) {
    throw Object.assign(new Error(data.message || "The shop's server didn't answer properly. Please try again in a minute."), { prizeId: data.prizeId });
  }
  return data.wheel;
};
export const fetchWheelAdmin = () => wheelRequest();
export const saveWheelAdmin = (wheel) => wheelRequest({ method: "PUT", body: JSON.stringify(wheel) });

/**
 * Admin: Check whether a customer's code is real, used or expired
 */
export const checkSpinCoupon = async (code) => {
  const res = await fetch(`${API_BASE}/api/admin/spin-leads/coupon/${encodeURIComponent(code.trim())}`, {
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to check the code");
  }

  return data;
};

/**
 * Admin: Mark a spin coupon as redeemed, or undo it
 */
export const setSpinCouponRedeemed = async (id, redeemed) => {
  const res = await fetch(`${API_BASE}/api/admin/spin-leads/${id}/redeem`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify({ redeemed })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to update coupon");
  }

  return data.couponRedeemedAt;
};

/**
 * Admin: Delete a single lead
 */
export const deleteSpinLeadAdmin = async (id) => {
  const res = await fetch(`${API_BASE}/api/admin/spin-leads/${id}`, {
    method: "DELETE",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to delete lead");
  }

  return true;
};

// ============================================================================
// JEWELLERY ATELIER API
// ============================================================================

/**
 * Public: Fetch active jewellery products from database
 * GET /api/jewellery
 */
export const fetchJewelleryFromDb = async ({ category = "All", search = "", availableOnly = false } = {}) => {
  const params = new URLSearchParams();
  if (category && category !== "All" && category !== "All Pieces") {
    params.set("category", category);
  }
  if (search) {
    params.set("search", search);
  }
  if (availableOnly) {
    params.set("availableOnly", "true");
  }

  const queryStr = params.toString() ? `?${params.toString()}` : "";
  const res = await fetch(`${API_BASE}/api/jewellery${queryStr}`);
  if (!res.ok) {
    throw new Error("Failed to fetch jewellery products from backend");
  }

  const data = await res.json();
  return withSlugs(data.products || []);
};

/**
 * Public: Get single jewellery piece
 * GET /api/jewellery/:id
 */
export const fetchSingleJewelleryFromDb = async (id) => {
  const res = await fetch(`${API_BASE}/api/jewellery/${id}`);
  if (!res.ok) {
    throw new Error("Failed to fetch jewellery product details");
  }
  const data = await res.json();
  return data.product;
};

/**
 * Admin: Create jewellery product
 * POST /api/admin/jewellery
 */
export const createJewelleryInDb = async (productData) => {
  const res = await fetch(`${API_BASE}/api/admin/jewellery`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify(productData)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to save jewellery piece");
  }

  return data.product;
};

/**
 * Admin: Update jewellery product
 * PUT /api/admin/jewellery/:id
 */
export const updateJewelleryInDb = async (id, productData) => {
  const res = await fetch(`${API_BASE}/api/admin/jewellery/${id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify(productData)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to update jewellery piece");
  }

  return data.product;
};

/**
 * Admin: Delete jewellery product
 * DELETE /api/admin/jewellery/:id
 */
export const deleteJewelleryFromDb = async (id) => {
  const res = await fetch(`${API_BASE}/api/admin/jewellery/${id}`, {
    method: "DELETE",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to delete jewellery piece");
  }

  return true;
};

/**
 * Admin: Seed jewellery collection
 * POST /api/admin/jewellery/seed
 */
export const seedJewelleryInDb = async (force = false) => {
  const res = await fetch(`${API_BASE}/api/admin/jewellery/seed${force ? "?force=true" : ""}`, {
    method: "POST",
    headers: {
      ...getAuthHeaders()
    }
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to seed jewellery collection");
  }

  return data;
};

// ============================================================================
// SITE SETTINGS (HOMEPAGE FEATURED SET & COLLECTION COVERS) API
// ============================================================================

/**
 * Public: Fetch homepage featured set and collection covers
 * GET /api/settings
 */
export const fetchSiteSettings = async () => {
  const res = await fetch(`${API_BASE}/api/settings`);
  if (!res.ok) {
    throw new Error("Failed to fetch site settings");
  }
  const data = await res.json();
  return data.settings || null;
};

/**
 * Admin: Save homepage featured set and collection covers
 * PUT /api/admin/settings
 */
export const updateSiteSettings = async (settings) => {
  const res = await fetch(`${API_BASE}/api/admin/settings`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders()
    },
    body: JSON.stringify(settings)
  });

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      res.status === 401
        ? "Admin session expired. Please log out and log in again."
        : `Failed to save settings (HTTP ${res.status})`
    );
  }

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || "Failed to save homepage settings");
  }

  return data.settings;
};


// ============================================================================
// CUSTOMER REVIEWS API
// ============================================================================

const readReply = async (res, fallback) => {
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) throw new Error(data?.message || fallback);
  return data;
};

/** Approved reviews of one product, or the homepage's when no product is given: { reviews, summary } */
export const fetchReviews = async (productId = "") =>
  readReply(await fetch(`${API_BASE}/api/reviews${productId ? `?product=${encodeURIComponent(productId)}` : ""}`), "Couldn't load the reviews");

/** Send a customer's review. It shows in the shop once an admin approves it. */
export const submitReview = async (formData) =>
  readReply(await fetch(`${API_BASE}/api/reviews`, { method: "POST", body: formData }), "Your review didn't send. Please try again.");

export const fetchReviewsAdmin = async (status) =>
  readReply(await fetch(`${API_BASE}/api/admin/reviews/all?status=${status}`, { headers: getAuthHeaders() }), "Couldn't load the reviews");

export const updateReviewAdmin = async (id, changes) =>
  (await readReply(
    await fetch(`${API_BASE}/api/admin/reviews/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", ...getAuthHeaders() },
      body: JSON.stringify(changes)
    }),
    "Couldn't save that. Please try again."
  )).review;

export const deleteReviewAdmin = async (id) =>
  readReply(await fetch(`${API_BASE}/api/admin/reviews/${id}`, { method: "DELETE", headers: getAuthHeaders() }), "Couldn't delete that. Please try again.");

const orderRequest = async (path, { method = "GET", body, admin = false } = {}) => {
  const multipart = body instanceof FormData;
  return readReply(await fetch(`${API_BASE}/api/orders${path}`, {
    method,
    headers: { ...(admin ? getAuthHeaders() : {}), ...(body && !multipart ? { "Content-Type": "application/json" } : {}) },
    body: multipart ? body : body && JSON.stringify(body)
  }), "Couldn't reach the order service. Try again.");
};

export const previewOrder = (body) => orderRequest("/preview", { method: "POST", body });
export const sendCustomOrder = (body) => orderRequest("/custom", { method: "POST", body });
export const createAdminOrder = (body) => orderRequest("/admin", { method: "POST", admin: true, body });
export const fetchMonthlySales = (month) => orderRequest(`/admin/sales?month=${encodeURIComponent(month)}`, { admin: true });
export const fetchSalesPayments = (month) =>
  orderRequest(`/admin/sales/payments${month ? `?month=${encodeURIComponent(month)}` : ""}`, { admin: true });
export const fetchBestSellers = (month, months) =>
  orderRequest(`/admin/sales/best-sellers?month=${encodeURIComponent(month)}&months=${months}`, { admin: true });
export const fetchTotalEarnings = () => orderRequest("/admin/sales/earnings", { admin: true });
export const fetchMaterialPayments = (month) => orderRequest(`/admin/sales/materials?month=${encodeURIComponent(month)}`, { admin: true });
export const recordMaterialPayment = (body) => orderRequest("/admin/sales/materials", { method: "POST", admin: true, body });
export const deleteMaterialPayment = (id) => orderRequest(`/admin/sales/materials/${id}`, { method: "DELETE", admin: true });
export const listOrders = (mode) => orderRequest(`/admin?mode=${mode}`, { admin: true });
export const updateOrder = (reference, body) => orderRequest(`/admin/${reference}`, { method: "PATCH", admin: true, body });
export const getOrderPhoto = async (reference, index) => {
  const res = await fetch(`${API_BASE}/api/orders/admin/${reference}/photo/${index}`, { headers: getAuthHeaders() });
  if (!res.ok) throw new Error("Couldn't open the photo.");
  return res.blob();
};
