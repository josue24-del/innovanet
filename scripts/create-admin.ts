import readline from "readline";
import { prisma } from "../src/config/db";
import { hashPassword } from "../src/utils/password";

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  console.log("=== Creation du compte administrateur InnovaNet ===");

  const name = await ask("Nom complet : ");
  const phone = await ask("Numero de telephone (identifiant de connexion) : ");
  const password = await ask("Mot de passe (8 caracteres minimum) : ");

  if (password.length < 8) {
    console.error("Le mot de passe doit contenir au moins 8 caracteres. Operation annulee.");
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    console.error("Un compte avec ce numero existe deja. Operation annulee.");
    process.exit(1);
  }

  const passwordHash = await hashPassword(password);

  const admin = await prisma.user.create({
    data: { name, phone, passwordHash, role: "ADMIN", status: "ACTIVE" },
  });

  console.log(`Compte administrateur cree avec succes : ${admin.name} (${admin.phone}).`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Erreur lors de la creation de l'administrateur :", err);
  process.exit(1);
});
