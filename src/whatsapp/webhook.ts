import { isValidSignature } from "./signature";
import { extractTextMessages, type IncomingText, type WebhookPayload } from "./types";

export type WebhookDeps = {
  verifyToken: () => string;
  appSecret: () => string;
  /** Runs work after the response is sent (next/server `after` in production). */
  schedule: (task: () => Promise<void>) => void;
  /** Returns true if the message is new, false if it was already received. Throws on failure. */
  claimMessage: (waMessageId: string) => Promise<boolean>;
  onTextMessage: (msg: IncomingText) => Promise<void>;
  log?: (message: string, extra?: unknown) => void;
};

/** Builds the GET/POST handlers. Dependencies are injected so tests run without Next or Meta. */
export function createWhatsAppWebhook(deps: WebhookDeps) {
  const log = deps.log ?? ((m, e) => console.error(m, e ?? ""));

  async function GET(request: Request): Promise<Response> {
    const params = new URL(request.url).searchParams;
    const mode = params.get("hub.mode");
    const token = params.get("hub.verify_token");
    const challenge = params.get("hub.challenge");

    if (mode === "subscribe" && token && token === deps.verifyToken() && challenge) {
      return new Response(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
    }
    return new Response("Forbidden", { status: 403 });
  }

  async function POST(request: Request): Promise<Response> {
    // Rule 1: validate the signature on the raw body before anything else.
    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");
    if (!isValidSignature(rawBody, signature, deps.appSecret())) {
      return new Response("Invalid signature", { status: 401 });
    }

    let payload: WebhookPayload;
    try {
      payload = JSON.parse(rawBody) as WebhookPayload;
    } catch {
      return new Response("Bad request", { status: 400 });
    }

    // Idempotency: keep only messages never seen before. If the database fails,
    // answer 500 so Meta redelivers instead of losing the message.
    const messages: IncomingText[] = [];
    try {
      for (const msg of extractTextMessages(payload)) {
        if (await deps.claimMessage(msg.waMessageId)) messages.push(msg);
      }
    } catch (err) {
      log("Falha ao registrar mensagens recebidas", err);
      return new Response("Server error", { status: 500 });
    }

    if (messages.length > 0) {
      // Rule 4: answer 200 now, do the work afterwards.
      deps.schedule(async () => {
        for (const msg of messages) {
          try {
            await deps.onTextMessage(msg);
          } catch (err) {
            log(`Falha ao tratar a mensagem ${msg.waMessageId}`, err);
          }
        }
      });
    }

    return new Response("OK", { status: 200 });
  }

  return { GET, POST };
}
