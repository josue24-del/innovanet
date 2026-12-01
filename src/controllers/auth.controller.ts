import { Request, Response } from "express";
import { z } from "zod";
import { authenticate } from "../services/auth.service";

const loginSchema = z.object({
  phone: z.string().min(1, "Le numero de telephone est requis"),
  password: z.string().min(1, "Le mot de passe est requis"),
});

export function showLoginPage(req: Request, res: Response) {
  if (req.session.userId) {
    return res.redirect("/dashboard");
  }
  res.render("auth/login", { error: null });
}

export async function login(req: Request, res: Response) {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).render("auth/login", {
      error: "Merci de renseigner un numero et un mot de passe.",
    });
  }

  const { phone, password } = parsed.data;
  const result = await authenticate(phone, password);

  if (!result.success) {
    const message =
      result.reason === "suspended"
        ? "Ce compte est suspendu. Contacte l'administrateur."
        : "Numero ou mot de passe incorrect.";
    return res.status(401).render("auth/login", { error: message });
  }

  // Regenere l'identifiant de session a chaque connexion : empeche la
  // reutilisation d'un identifiant de session capture avant la connexion.
  req.session.regenerate((err) => {
    if (err) {
      console.error(err);
      return res.status(500).render("auth/login", { error: "Erreur serveur, reessaie." });
    }
    req.session.userId = result.user.id;
    req.session.role = result.user.role;
    res.redirect("/dashboard");
  });
}

export function logout(req: Request, res: Response) {
  req.session.destroy(() => {
    res.redirect("/login");
  });
}
