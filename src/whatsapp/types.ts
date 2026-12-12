// Subset of the WhatsApp Cloud API webhook payload used so far.
// Reference: Meta's official SDK (github.com/WhatsApp/WhatsApp-Nodejs-SDK, src/types/webhooks.ts).

export type WebhookPayload = {
  object: string; // "whatsapp_business_account"
  entry?: WebhookEntry[];
};

export type WebhookEntry = {
  id: string; // WABA id
  changes?: WebhookChange[];
};

export type WebhookChange = {
  field: string; // "messages"
  value: WebhookValue;
};

export type WebhookValue = {
  messaging_product: "whatsapp";
  metadata: { display_phone_number: string; phone_number_id: string };
  contacts?: { wa_id: string; profile?: { name?: string } }[];
  messages?: IncomingMessage[];
  statuses?: unknown[];
};

export type IncomingMessage = {
  id: string; // wa_message_id
  from: string; // customer wa_id
  timestamp: string;
  type: string; // "text", "audio", "image", ...
  text?: { body: string };
};

/** A text message ready to be handled, flattened from the payload. */
export type IncomingText = {
  waMessageId: string;
  from: string;
  phoneNumberId: string;
  body: string;
};

export function extractTextMessages(payload: WebhookPayload): IncomingText[] {
  const result: IncomingText[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      if (change.field !== "messages") continue;
      const phoneNumberId = change.value?.metadata?.phone_number_id;
      for (const msg of change.value?.messages ?? []) {
        if (msg.type === "text" && msg.text?.body && phoneNumberId) {
          result.push({
            waMessageId: msg.id,
            from: msg.from,
            phoneNumberId,
            body: msg.text.body,
          });
        }
      }
    }
  }
  return result;
}
