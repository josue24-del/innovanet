import { Router } from "express";
import { showLoginPage, login, logout } from "../controllers/auth.controller";
import { loginRateLimiter } from "../middlewares/rateLimit.middleware";

const router = Router();

router.get("/login", showLoginPage);
router.post("/login", loginRateLimiter, login);
router.post("/logout", logout);

export default router;
