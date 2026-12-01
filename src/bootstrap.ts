import { prisma } from "./config/db";
import { hashPassword } from "./utils/password";

/**
 * Premier demarrage en ligne : sur un hebergeur sans terminal, on ne peut
 * pas lancer "npm run create-admin". Si ADMIN_NAME, ADMIN_PHONE et
 * ADMIN_PASSWORD sont definis ET qu'aucun administrateur n'existe encore,
 * le compte est cree automatiquement. Des qu'un admin existe, ces variables
 * sont ignorees (donc inoffensives) -- mais il faut les supprimer ensuite.
 */
export async function bootstrapAdmin(): Promise<void> {
  const name = process.env.ADMIN_NAME?.trim();
  const phone = process.env.ADMIN_PHONE?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!name || !phone || !password) return;

  if (password.length < 8) {
    console.error("ADMIN_PASSWORD : 8 caracteres minimum. Admin non cree.");
    return;
  }

  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });
  if (adminCount > 0) return;

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    console.error("ADMIN_PHONE est deja utilise par un autre compte. Admin non cree.");
    return;
  }

  const passwordHash = await hashPassword(password);
  const admin = await prisma.user.create({
    data: { name, phone, passwordHash, role: "ADMIN", status: "ACTIVE" },
  });
  console.log(`Administrateur cree automatiquement : ${admin.name} (${admin.phone}). Supprimez maintenant ADMIN_PASSWORD des variables.`);
}
