import helmet from "helmet";
import cors from "cors";
import { Express } from "express";

export function applySecurityMiddlewares(app: Express) {
  app.use(helmet());
  // Pas d'API publique externe pour le MVP : tout passe par les pages rendues cote serveur
  app.use(cors({ origin: false }));
}
