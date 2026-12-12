import { describe, expect, it, vi } from "vitest";
import { BLOCKED_HOSTS, isBlockedUrl } from "./setup";

describe("bloqueio de chamadas externas", () => {
  it.each(BLOCKED_HOSTS)("bloqueia %s", async (host) => {
    expect(() => fetch(`https://${host}/qualquer`)).toThrow("bloqueada");
  });

  it("bloqueia subdomínios e Request", () => {
    expect(isBlockedUrl("https://x.api.anthropic.com/v1")).toBe(true);
    expect(() => fetch(new Request("https://graph.facebook.com/v23.0/1/messages"))).toThrow("bloqueada");
  });

  it("não bloqueia hosts locais", () => {
    expect(isBlockedUrl("http://localhost:3000/api")).toBe(false);
  });

  it("um mock explícito continua funcionando", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("ok")));
    const res = await fetch("https://graph.facebook.com/x");
    expect(await res.text()).toBe("ok");
  });
});
