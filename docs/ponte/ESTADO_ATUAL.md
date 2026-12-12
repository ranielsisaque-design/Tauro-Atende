# Estado atual (atualize a cada etapa)

## Fase: 0 — Preparação
## Agora
- Fazendo: Fase 0 do código concluída; falta o dono ligar Meta, Vercel e Supabase (docs/fase-0.md) e liberar o GitHub
- Último commit: ver `git log -1`
## Feito na Fase 0
- Next.js 16.5 + TypeScript estrito + ESLint + Vitest
- Webhook do WhatsApp: GET verifica o token; POST valida X-Hub-Signature-256 sobre o corpo cru, responde 200 e faz eco via after()
- Supabase: pasta do projeto, cliente service_role (só servidor) e cliente do navegador; sem tabelas
- docs/fase-0.md: passo a passo das contas (Meta, Vercel, Supabase)
- Testes bloqueiam chamadas reais à Meta, Asaas, Anthropic e Resend (tests/setup.ts)
- Idempotência: tabela inbound_messages (migração 20261212000000); mensagem repetida é ignorada; falha do banco responde 500
- `npm run portao`: segredos, .env.example, lint, typecheck, testes, evals (pulado enquanto src/agent não existe)
## Próximos passos (ordem)
1. Enviar o repositório ao GitHub (depende do dono)
2. Dono cumpre o critério de pronto da Fase 0 com o número de teste real; então marcar Fase 1 no CLAUDE.md
3. Fase 1: plano em cartões (tabela messages com tenant_id e RLS, seed, ferramentas, agrupador com trava, evals)
## Pendente do dono (só ele pode)
- [ ] Dar acesso do app do Claude ao repositório no GitHub (ou enviar pelo arquivo .bundle)
- [ ] Aplicar a migração: `npx supabase link` e `npx supabase db push`
- [ ] Contas e configuração do docs/fase-0.md (Meta, Vercel, Supabase)
- [ ] Confirmar a situação no Estatuto da PM-BA (caminho crítico antes da Fase 3)
## Decisões tomadas (data — decisão — motivo)
- 12/12 — o cliente paga a Meta direto — preço simples, sem risco de repasse
- 12/12 — atraso: carência e modo reduzido, nunca silêncio — não fazer o negócio perder clientes
- 12/12 — inbound_messages sem tenant_id na Fase 0 — só guarda o id da Meta; messages completa vem na Fase 1
- 12/12 — versão padrão da Graph API v23.0, ajustável por WHATSAPP_GRAPH_API_VERSION — docs da Meta inacessíveis na sessão; conferir no painel
## Números (só contagens)
- Testes: 34 passaram / 0 falharam (12/12)
- Portão: 6 ok / 0 falhou (12/12)
- Evals: ainda não existem (Fase 1)
