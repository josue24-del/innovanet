import rateLimit from "express-rate-limit";

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "Trop de tentatives de connexion. Reessaie dans 15 minutes.",
  standardHeaders: true,
  legacyHeaders: false,
});
