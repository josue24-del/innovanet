import crypto from "crypto";
import { Prisma } from "@prisma/client";

// Alphabet sans caracteres ambigus : pas de O/0 ni de I/1, pour que le
// revendeur puisse dicter ou recopier un code sans risque de confusion.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 8;

function generateCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) {
    const idx = crypto.randomInt(0, CODE_ALPHABET.length);
    code += CODE_ALPHABET[idx];
  }
  return code;
}

/**
 * Genere `quantity` tickets uniques pour une demande validee, a l'interieur
 * d'une transaction. L'espace de codes possibles (33^8 ~ 1300 milliards)
 * rend une collision quasi impossible pour le volume attendu, donc on ne
 * gere pas de retry ici pour le MVP.
 */
export async function generateTicketsForRequest(
  tx: Prisma.TransactionClient,
  requestId: number,
  packageId: number,
  quantity: number
): Promise<void> {
  const codes = new Set<string>();
  while (codes.size < quantity) {
    codes.add(generateCode());
  }

  await tx.ticket.createMany({
    data: Array.from(codes).map((code) => ({
      code,
      packageId,
      requestId,
      status: "GENERATED",
    })),
  });
}
