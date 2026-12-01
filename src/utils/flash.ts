import { Request } from "express";

export type FlashType = "success" | "error" | "info";

/**
 * Message "flash" : stocke en session, affiche UNE fois sur la page
 * suivante (apres une redirection), puis efface. Donne un retour visuel
 * apres chaque action (creation, suspension...) sans changer le flux
 * POST -> redirect existant.
 */
export function setFlash(req: Request, type: FlashType, message: string): void {
  req.session.flash = { type, message };
}
