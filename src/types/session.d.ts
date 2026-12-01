import "express-session";
import { Role } from "@prisma/client";

declare module "express-session" {
  interface SessionData {
    userId?: number;
    role?: Role;
    flash?: { type: "success" | "error" | "info"; message: string };
  }
}
