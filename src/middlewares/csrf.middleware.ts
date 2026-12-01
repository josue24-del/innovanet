import { doubleCsrf } from "csrf-csrf";
import { Request } from "express";
import { env } from "../config/env";

/**
 * Protection CSRF par "double soumission de cookie" : un jeton est stocke
 * dans un cookie httpOnly ET dans un champ cache de chaque formulaire.
 * Une page malveillante exterieure peut faire soumettre un formulaire au
 * nom de l'utilisateur, mais elle ne peut pas lire ni reproduire le cookie
 * httpOnly -- donc les deux valeurs ne correspondront jamais, et la
 * requete est rejetee.
 *
 * getCsrfTokenFromRequest lit le jeton depuis le champ cache du formulaire
 * (name="_csrf") plutot que depuis un en-tete HTTP, car nos formulaires
 * sont de simples <form> HTML, pas des requetes fetch/AJAX.
 */
const { doubleCsrfProtection, generateCsrfToken } = doubleCsrf({
  getSecret: () => env.SESSION_SECRET,
  getSessionIdentifier: (req: Request) => req.sessionID,
  cookieName: env.NODE_ENV === "production" ? "__Host-innovanet.csrf" : "innovanet.csrf",
  cookieOptions: {
    sameSite: "lax",
    secure: env.NODE_ENV === "production",
    httpOnly: true,
    path: "/",
  },
  getCsrfTokenFromRequest: (req: Request) => req.body?._csrf,
});

export { doubleCsrfProtection, generateCsrfToken };
