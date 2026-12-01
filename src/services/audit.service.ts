import { prisma } from "../config/db";

/**
 * Enregistre une action sensible dans le journal d'audit.
 * Un echec de journalisation ne doit JAMAIS faire echouer l'action metier
 * elle-meme -- on logue l'erreur cote serveur et on continue.
 */
export async function logAction(
  actorId: number,
  actionType: string,
  targetType: string,
  targetId?: number,
  details?: string
): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: { actorId, actionType, targetType, targetId, details },
    });
  } catch (err) {
    console.error("Erreur lors de l'ecriture du journal d'audit :", err);
  }
}
