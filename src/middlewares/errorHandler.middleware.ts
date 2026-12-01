import { Request, Response, NextFunction } from "express";

export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (err && err.code === "EBADCSRFTOKEN") {
    console.warn("Jeton CSRF invalide ou expire pour", req.method, req.originalUrl);
    return res
      .status(403)
      .send("Ta session a expire ou la page etait ouverte depuis trop longtemps. Reviens en arriere et reessaie.");
  }

  console.error(err);
  res.status(500).send("Une erreur interne est survenue.");
}
