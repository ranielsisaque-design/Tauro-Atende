import { after } from "next/server";
import { requireEnv } from "@/src/env";
import { claimMessage } from "@/src/whatsapp/dedupe";
import { sendText } from "@/src/whatsapp/send";
import { createWhatsAppWebhook } from "@/src/whatsapp/webhook";

// Fase 0: echoes every text message back to the sender.
const webhook = createWhatsAppWebhook({
  verifyToken: () => requireEnv("META_VERIFY_TOKEN"),
  appSecret: () => requireEnv("META_APP_SECRET"),
  schedule: (task) => after(task),
  claimMessage,
  onTextMessage: async (msg) => {
    // Only answer for our own test number.
    if (msg.phoneNumberId !== requireEnv("WHATSAPP_PHONE_NUMBER_ID")) return;
    await sendText({
      phoneNumberId: msg.phoneNumberId,
      to: msg.from,
      body: `Eco: ${msg.body}`,
      replyTo: msg.waMessageId,
    });
  },
});

export const GET = webhook.GET;
export const POST = webhook.POST;
