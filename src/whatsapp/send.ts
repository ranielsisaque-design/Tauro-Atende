import "server-only";
import { requireEnv } from "@/src/env";

// Graph API version. Check the current one in the Meta app dashboard.
const DEFAULT_GRAPH_VERSION = "v23.0";

export type SendTextInput = {
  phoneNumberId: string;
  to: string;
  body: string;
  replyTo?: string; // wa_message_id to quote
};

export async function sendText(input: SendTextInput): Promise<void> {
  const version = process.env.WHATSAPP_GRAPH_API_VERSION || DEFAULT_GRAPH_VERSION;
  const token = requireEnv("META_ACCESS_TOKEN");
  const url = `https://graph.facebook.com/${version}/${input.phoneNumberId}/messages`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: input.to,
      type: "text",
      text: { preview_url: false, body: input.body },
      ...(input.replyTo ? { context: { message_id: input.replyTo } } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`WhatsApp send failed: ${res.status} ${detail}`);
  }
}
