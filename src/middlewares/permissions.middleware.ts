import { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRole = req.session.role;
    if (!userRole || !roles.includes(userRole)) {
      return res.status(403).send("Acces refuse.");
    }
    next();
  };
}
