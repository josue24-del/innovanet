import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production"]).default("development"),
  PORT: z.string().default("3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL manquant dans le fichier .env"),
  SESSION_SECRET: z.string().min(16, "SESSION_SECRET trop court (16 caracteres minimum)"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Erreur de configuration .env :", parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
