import { afterEach, beforeEach, vi } from "vitest";

// Rule 17: tests never call Meta, Asaas, Anthropic or Resend for real.
// Any fetch to these hosts fails the test, unless the test replaced fetch with a mock.
export const BLOCKED_HOSTS = [
  "graph.facebook.com",
  "api.asaas.com",
  "sandbox.asaas.com",
  "api.anthropic.com",
  "api.resend.com",
];

const realFetch = globalThis.fetch;

export function isBlockedUrl(input: string | URL | Request): boolean {
  const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    const host = new URL(raw).hostname;
    return BLOCKED_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

beforeEach(() => {
  globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
    if (isBlockedUrl(input)) {
      throw new Error(
        `Chamada externa bloqueada nos testes: ${String(typeof input === "object" && "url" in input ? input.url : input)}. Use mock (vi.stubGlobal("fetch", ...)).`,
      );
    }
    return realFetch(input, init);
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  vi.unstubAllGlobals();
});
