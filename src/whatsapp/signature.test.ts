import { describe, expect, it } from "vitest";
import { computeSignature, isValidSignature } from "./signature";

const secret = "app-secret-de-teste";
const body = JSON.stringify({ object: "whatsapp_business_account", entry: [] });

describe("isValidSignature", () => {
  it("aceita a assinatura correta", () => {
    expect(isValidSignature(body, computeSignature(body, secret), secret)).toBe(true);
  });

  it("calcula o mesmo formato da Meta: sha256= + hex", () => {
    expect(computeSignature("abc", "key")).toBe(
      "sha256=9c196e32dc0175f86f4b1cb89289d6619de6bee699e4c378e68309ed97a1a6ab",
    );
  });

  it("rejeita assinatura ausente", () => {
    expect(isValidSignature(body, null, secret)).toBe(false);
  });

  it("rejeita assinatura sem o prefixo sha256=", () => {
    const hexOnly = computeSignature(body, secret).slice("sha256=".length);
    expect(isValidSignature(body, hexOnly, secret)).toBe(false);
  });

  it("rejeita assinatura feita com outro segredo", () => {
    expect(isValidSignature(body, computeSignature(body, "outro"), secret)).toBe(false);
  });

  it("rejeita corpo alterado depois de assinado", () => {
    const sig = computeSignature(body, secret);
    expect(isValidSignature(body + " ", sig, secret)).toBe(false);
  });

  it("rejeita tudo quando o segredo está vazio", () => {
    expect(isValidSignature(body, computeSignature(body, ""), "")).toBe(false);
  });
});
