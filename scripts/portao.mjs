// Portão: lint, typecheck, testes, evals (se o atendente mudou), segredos e .env.example.
// Imprime só contagens e nomes de arquivos, nunca o valor de um segredo. Sai com 1 se algo falhar.
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const results = [];
const record = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "OK    " : "FALHOU"} ${name}${detail ? ` - ${detail}` : ""}`);
};

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const run = (name, cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit" });
  record(name, r.status === 0);
  return r.status === 0;
};

// 1. Segredos nos arquivos versionados
const SECRET_PATTERNS = [
  ["chave Anthropic", /sk-ant-[A-Za-z0-9_-]{10,}/],
  ["token Meta", /\bEAA[A-Za-z0-9]{40,}/],
  ["chave Asaas", /\$aact_[A-Za-z0-9_-]{10,}/],
  ["chave Resend", /\bre_[A-Za-z0-9]{20,}/],
  ["JWT (Supabase)", /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/],
];
const files = git("ls-files").split("\n").filter(Boolean);
const textFiles = files.filter((f) => !/\.(png|jpe?g|gif|ico|webp|woff2?|bundle)$/i.test(f) && f !== "package-lock.json");
let hits = 0;
for (const f of textFiles) {
  let content;
  try { content = readFileSync(f, "utf8"); } catch { continue; }
  for (const [label, re] of SECRET_PATTERNS) {
    if (re.test(content)) { hits++; console.log(`  possível ${label} em ${f}`); }
  }
}
record("busca de segredos", hits === 0, `${textFiles.length} arquivos, ${hits} achados`);

// 2. .env.example sem valores
const filled = readFileSync(".env.example", "utf8")
  .split("\n")
  .filter((l) => /^[A-Z_]+=./.test(l.trim()));
record(".env.example sem valores", filled.length === 0, `${filled.length} linhas preenchidas`);
if (filled.length) filled.forEach((l) => console.log(`  ${l.split("=")[0]} tem valor`));

// 3. lint, typecheck, testes
run("lint", "npm", ["run", "lint", "--silent"]);
run("typecheck", "npm", ["run", "typecheck", "--silent"]);
run("testes", "npm", ["test", "--silent"]);

// 4. evals: só se o atendente ou o prompt mudou em relação ao commit anterior
let agentChanged = false;
try {
  const changed = git("status", "--porcelain", "--", "src/agent", "evals") +
    git("diff", "--name-only", "HEAD~1", "HEAD", "--", "src/agent", "evals");
  agentChanged = changed.length > 0;
} catch { /* repositório com um commit só */ }
if (agentChanged) run("evals", "npm", ["run", "evals", "--silent"]);
else record("evals", true, "src/agent não mudou, pulado");

const failed = results.filter((r) => !r.ok).length;
console.log(`\nPortão: ${results.length - failed} ok, ${failed} falhou`);
process.exit(failed ? 1 : 0);
