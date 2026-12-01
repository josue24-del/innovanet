import { prisma } from "../config/db";
import { verifyPassword } from "../utils/password";
import { User } from "@prisma/client";

export type LoginResult =
  | { success: true; user: User }
  | { success: false; reason: "invalid_credentials" | "suspended" };

/**
 * Verifie un couple telephone/mot de passe.
 * Retourne toujours une raison generique "invalid_credentials" quand le
 * telephone n'existe pas OU que le mot de passe est faux, pour ne jamais
 * reveler a un attaquant si un numero donne correspond a un compte reel.
 */
export async function authenticate(phone: string, password: string): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { phone } });

  if (!user) {
    return { success: false, reason: "invalid_credentials" };
  }

  if (user.status === "SUSPENDED") {
    return { success: false, reason: "suspended" };
  }

  const passwordMatches = await verifyPassword(password, user.passwordHash);
  if (!passwordMatches) {
    return { success: false, reason: "invalid_credentials" };
  }

  return { success: true, user };
}
