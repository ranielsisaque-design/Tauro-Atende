import "server-only";
import { getAdminClient } from "@/src/db/admin";

/**
 * Records a wa_message_id. Returns true if it is new (process it),
 * false if Meta already delivered it (ignore). Throws on database errors,
 * so the webhook can answer 500 and Meta retries later.
 */
export async function claimMessage(waMessageId: string): Promise<boolean> {
  const { error } = await getAdminClient()
    .from("inbound_messages")
    .insert({ wa_message_id: waMessageId });

  if (!error) return true;
  if (error.code === "23505") return false; // unique_violation: already seen
  throw new Error(`Falha ao registrar mensagem recebida: ${error.code ?? error.message}`);
}
