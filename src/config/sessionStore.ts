import session from "express-session";
import MySQLStoreFactory from "express-mysql-session";
import { env } from "./env";

const MySQLStore = MySQLStoreFactory(session as any);

/**
 * Stockage des sessions en base MySQL plutot qu'en memoire du serveur.
 * Sans ca, chaque redemarrage du serveur (frequent en developpement, mais
 * aussi possible en production lors d'un redeploiement ou d'un plantage)
 * efface instantanement toutes les sessions actives -- ce qui casse la
 * protection CSRF pour quiconque avait deja une page ouverte, et deconnecte
 * tout le monde sans prevenir. La table "sessions" est creee
 * automatiquement au premier demarrage si elle n'existe pas encore.
 */
const dbUrl = new URL(env.DATABASE_URL);

export const sessionStore = new MySQLStore({
  host: dbUrl.hostname,
  port: Number(dbUrl.port || 3306),
  user: decodeURIComponent(dbUrl.username),
  password: decodeURIComponent(dbUrl.password || ""),
  database: dbUrl.pathname.replace("/", ""),
  createDatabaseTable: true,
  clearExpired: true,
  checkExpirationInterval: 1000 * 60 * 15,
  expiration: 1000 * 60 * 60 * 8,
});
