import { beforeEach, describe, expect, it, vi } from "vitest";

const insert = vi.fn();
vi.mock("@/src/db/admin", () => ({
  getAdminClient: () => ({ from: () => ({ insert }) }),
}));

import { claimMessage } from "./dedupe";

beforeEach(() => insert.mockReset());

describe("claimMessage", () => {
  it("devolve true para mensagem nova", async () => {
    insert.mockResolvedValue({ error: null });
    expect(await claimMessage("wamid.1")).toBe(true);
    expect(insert).toHaveBeenCalledWith({ wa_message_id: "wamid.1" });
  });

  it("devolve false quando o id já existe (violação de unicidade)", async () => {
    insert.mockResolvedValue({ error: { code: "23505", message: "duplicate key" } });
    expect(await claimMessage("wamid.1")).toBe(false);
  });

  it("lança erro para qualquer outra falha do banco", async () => {
    insert.mockResolvedValue({ error: { code: "08006", message: "connection failure" } });
    await expect(claimMessage("wamid.1")).rejects.toThrow("08006");
  });
});
