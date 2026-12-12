import "server-only";

/**
 * Reads a required environment variable. Each feature asks only for the
 * variables it uses, so a missing Asaas key does not break the WhatsApp webhook.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente ausente: ${name}. Veja .env.example.`);
  }
  return value;
}
