import { afterEach, describe, expect, it, vi } from "vitest";
import { sendText } from "./send";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("sendText", () => {
  it("chama a Graph API com o corpo de mensagem de texto", async () => {
    vi.stubEnv("META_ACCESS_TOKEN", "token-de-teste");
    vi.stubEnv("WHATSAPP_GRAPH_API_VERSION", "v23.0");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await sendText({ phoneNumberId: "PHONE_ID", to: "5571999990000", body: "Eco: oi", replyTo: "wamid.ABC" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v23.0/PHONE_ID/messages");
    expect(init.headers.Authorization).toBe("Bearer token-de-teste");
    expect(JSON.parse(init.body)).toEqual({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5571999990000",
      type: "text",
      text: { preview_url: false, body: "Eco: oi" },
      context: { message_id: "wamid.ABC" },
    });
  });

  it("lança erro quando a Meta recusa", async () => {
    vi.stubEnv("META_ACCESS_TOKEN", "token-de-teste");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("bad", { status: 400 })));
    await expect(sendText({ phoneNumberId: "P", to: "1", body: "x" })).rejects.toThrow("400");
  });

  it("falha com mensagem clara sem META_ACCESS_TOKEN", async () => {
    vi.stubEnv("META_ACCESS_TOKEN", "");
    await expect(sendText({ phoneNumberId: "P", to: "1", body: "x" })).rejects.toThrow(
      "META_ACCESS_TOKEN",
    );
  });
});
