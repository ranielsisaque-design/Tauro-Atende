import { describe, expect, it, vi } from "vitest";
import { computeSignature } from "./signature";
import type { IncomingText } from "./types";
import { createWhatsAppWebhook } from "./webhook";

const SECRET = "app-secret-de-teste";
const VERIFY = "verify-token-de-teste";
const URL_BASE = "https://example.test/api/webhooks/whatsapp";

function setup() {
  const tasks: Array<() => Promise<void>> = [];
  const onTextMessage = vi.fn<(m: IncomingText) => Promise<void>>().mockResolvedValue();
  const seen = new Set<string>();
  const claimMessage = vi.fn(async (id: string) => {
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  const webhook = createWhatsAppWebhook({
    verifyToken: () => VERIFY,
    appSecret: () => SECRET,
    schedule: (t) => tasks.push(t),
    claimMessage,
    onTextMessage,
    log: () => {},
  });
  const runScheduled = async () => {
    for (const t of tasks) await t();
  };
  return { webhook, tasks, onTextMessage, claimMessage, runScheduled };
}

function textPayload(body = "oi, quanto é o corte?") {
  return {
    object: "whatsapp_business_account",
    entry: [
      {
        id: "WABA_ID",
        changes: [
          {
            field: "messages",
            value: {
              messaging_product: "whatsapp",
              metadata: { display_phone_number: "15550000000", phone_number_id: "PHONE_ID" },
              contacts: [{ wa_id: "5571999990000", profile: { name: "Cliente" } }],
              messages: [
                {
                  id: "wamid.ABC",
                  from: "5571999990000",
                  timestamp: "1765500000",
                  type: "text",
                  text: { body },
                },
              ],
            },
          },
        ],
      },
    ],
  };
}

function post(rawBody: string, signature?: string | null) {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (signature) headers.set("X-Hub-Signature-256", signature);
  return new Request(URL_BASE, { method: "POST", headers, body: rawBody });
}

describe("GET (verificação do webhook)", () => {
  it("devolve o challenge quando o token confere", async () => {
    const { webhook } = setup();
    const res = await webhook.GET(
      new Request(`${URL_BASE}?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=12345`),
    );
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("12345");
  });

  it("recusa token errado", async () => {
    const { webhook } = setup();
    const res = await webhook.GET(
      new Request(`${URL_BASE}?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=12345`),
    );
    expect(res.status).toBe(403);
  });

  it("recusa modo diferente de subscribe", async () => {
    const { webhook } = setup();
    const res = await webhook.GET(
      new Request(`${URL_BASE}?hub.mode=outro&hub.verify_token=${VERIFY}&hub.challenge=1`),
    );
    expect(res.status).toBe(403);
  });
});

describe("POST (eventos)", () => {
  it("rejeita sem assinatura e não agenda nada", async () => {
    const { webhook, tasks, onTextMessage } = setup();
    const res = await webhook.POST(post(JSON.stringify(textPayload())));
    expect(res.status).toBe(401);
    expect(tasks).toHaveLength(0);
    expect(onTextMessage).not.toHaveBeenCalled();
  });

  it("rejeita assinatura inválida", async () => {
    const { webhook, tasks } = setup();
    const raw = JSON.stringify(textPayload());
    const res = await webhook.POST(post(raw, computeSignature(raw, "segredo-errado")));
    expect(res.status).toBe(401);
    expect(tasks).toHaveLength(0);
  });

  it("responde 200 antes de tratar a mensagem e trata depois", async () => {
    const { webhook, onTextMessage, runScheduled } = setup();
    const raw = JSON.stringify(textPayload("quanto é a barba?"));
    const res = await webhook.POST(post(raw, computeSignature(raw, SECRET)));

    expect(res.status).toBe(200);
    expect(onTextMessage).not.toHaveBeenCalled();

    await runScheduled();
    expect(onTextMessage).toHaveBeenCalledTimes(1);
    expect(onTextMessage).toHaveBeenCalledWith({
      waMessageId: "wamid.ABC",
      from: "5571999990000",
      phoneNumberId: "PHONE_ID",
      body: "quanto é a barba?",
    });
  });

  it("ignora eventos de status (nada para responder)", async () => {
    const { webhook, tasks } = setup();
    const payload = textPayload();
    const value = payload.entry[0].changes[0].value as Record<string, unknown>;
    delete value.messages;
    value.statuses = [{ id: "wamid.ABC", status: "delivered" }];
    const raw = JSON.stringify(payload);
    const res = await webhook.POST(post(raw, computeSignature(raw, SECRET)));
    expect(res.status).toBe(200);
    expect(tasks).toHaveLength(0);
  });

  it("ignora mensagens que não são texto", async () => {
    const { webhook, tasks } = setup();
    const payload = textPayload();
    const msg = payload.entry[0].changes[0].value.messages[0] as Record<string, unknown>;
    msg.type = "audio";
    delete msg.text;
    const raw = JSON.stringify(payload);
    await webhook.POST(post(raw, computeSignature(raw, SECRET)));
    expect(tasks).toHaveLength(0);
  });

  it("devolve 400 para JSON inválido com assinatura válida", async () => {
    const { webhook } = setup();
    const raw = "não é json";
    const res = await webhook.POST(post(raw, computeSignature(raw, SECRET)));
    expect(res.status).toBe(400);
  });

  it("um erro ao tratar uma mensagem não derruba as outras", async () => {
    const { webhook, onTextMessage, runScheduled } = setup();
    onTextMessage.mockRejectedValueOnce(new Error("falhou"));
    const payload = textPayload();
    const value = payload.entry[0].changes[0].value;
    value.messages.push({ ...value.messages[0], id: "wamid.DEF" });
    const raw = JSON.stringify(payload);
    await webhook.POST(post(raw, computeSignature(raw, SECRET)));
    await runScheduled();
    expect(onTextMessage).toHaveBeenCalledTimes(2);
  });

  it("a mesma mensagem entregue duas vezes é tratada uma vez só", async () => {
    const { webhook, onTextMessage, runScheduled } = setup();
    const raw = JSON.stringify(textPayload());
    const sig = computeSignature(raw, SECRET);

    const first = await webhook.POST(post(raw, sig));
    const second = await webhook.POST(post(raw, sig));
    await runScheduled();

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(onTextMessage).toHaveBeenCalledTimes(1);
  });

  it("devolve 500 quando o banco falha, para a Meta reenviar", async () => {
    const { webhook, claimMessage, tasks } = setup();
    claimMessage.mockRejectedValueOnce(new Error("banco fora do ar"));
    const raw = JSON.stringify(textPayload());
    const res = await webhook.POST(post(raw, computeSignature(raw, SECRET)));
    expect(res.status).toBe(500);
    expect(tasks).toHaveLength(0);
  });

  it("assinatura inválida não chega a tocar no banco", async () => {
    const { webhook, claimMessage } = setup();
    const raw = JSON.stringify(textPayload());
    await webhook.POST(post(raw, "sha256=errada"));
    expect(claimMessage).not.toHaveBeenCalled();
  });
});
