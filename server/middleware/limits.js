import { ipKeyGenerator, rateLimit } from "express-rate-limit";

/**
 * The visitor's address. Every request to Render comes through Cloudflare, which sets this header
 * itself. Anywhere else a visitor could fake it, so it is ignored.
 */
export const clientIp = (req) => (process.env.RENDER && req.headers["cf-connecting-ip"]) || req.ip || "";

const limiter = (options) =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => ipKeyGenerator(clientIp(req)),
    ...options
  });

/** Wrong passwords only: signing in correctly never uses up a try */
export const passwordLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { success: false, message: "Too many wrong tries. Please wait 15 minutes and try again." }
});

/** Generous, because many phones on one mobile network can share an address */
export const spinLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  message: { success: false, message: "Lots of spins are coming from your network. Please try again in an hour." }
});

export const reviewLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  message: { success: false, message: "Lots of reviews are coming from your network. Please try again in an hour." }
});

export const customOrderLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 15,
  message: { success: false, message: "Lots of requests are coming from your network. Please try again in an hour, or message us on WhatsApp." }
});

export const orderPreviewLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  limit: 100,
  message: { success: false, message: "Too many requests. Try again later." }
});
