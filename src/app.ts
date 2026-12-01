// DOIT etre importe avant express et avant toute route : patche Express
// pour qu'une erreur survenant dans un controller "async" (ex: une requete
// Prisma qui echoue) soit transformee en reponse d'erreur normale au lieu
// de faire planter tout le serveur Node -- c'est ce qui causait le "site
// inaccessible" apres une action qui echouait.
import "express-async-errors";

import express from "express";
import path from "path";
import session from "express-session";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import { sessionStore } from "./config/sessionStore";
import { applySecurityMiddlewares } from "./middlewares/security.middleware";
import { errorHandler } from "./middlewares/errorHandler.middleware";
import { loadUser } from "./middlewares/loadUser.middleware";
import { doubleCsrfProtection } from "./middlewares/csrf.middleware";
import routes from "./routes";
import { viewHelpers } from "./utils/view-helpers";

const app = express();

// Derriere le proxy HTTPS d'un hebergeur (Railway, Render...), Express doit
// lui faire confiance : sinon il croit etre en HTTP et refuse de poser le
// cookie de session "secure" -> impossible de se connecter en production.
if (env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

applySecurityMiddlewares(app);

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
// Helpers d'affichage (montants, dates, badges...) disponibles dans toutes les vues sous "h".
app.locals.h = viewHelpers;
app.use(express.static(path.join(__dirname, "public")));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

app.use(
  session({
    store: sessionStore,
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      maxAge: 1000 * 60 * 60 * 8,
    },
  })
);

app.use(loadUser);

// Message flash (confirmation apres une action + redirection) : lu une
// seule fois puis efface de la session, expose aux vues via res.locals.flash.
app.use((req, res, next) => {
  res.locals.flash = req.session.flash ?? null;
  if (req.session.flash) {
    delete req.session.flash;
  }
  next();
});

app.use(doubleCsrfProtection);

// Genere un jeton CSRF frais et le rend disponible a TOUTES les vues via
// res.locals.csrfToken -- aucun controller n'a besoin d'y penser lui-meme,
// exactement comme pour res.locals.user.
app.use((req, res, next) => {
  if (req.csrfToken) {
    res.locals.csrfToken = req.csrfToken();
  }
  next();
});

app.use(routes);
app.use(errorHandler);

export default app;
