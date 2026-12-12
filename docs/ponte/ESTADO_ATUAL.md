# Estado atual (atualize a cada etapa)

## Fase: 0 — Preparação
## Agora
- Fazendo: incorporar o desenho revisado e o pacote de processo; aguardando aprovação do plano das novas entregas da Fase 0
- Último commit: ver `git log -1`
## Feito na Fase 0
- Next.js 16.5 + TypeScript estrito + ESLint + Vitest
- Webhook do WhatsApp: GET verifica o token; POST valida X-Hub-Signature-256 sobre o corpo cru, responde 200 e faz eco via after()
- Supabase: pasta do projeto, cliente service_role (só servidor) e cliente do navegador; sem tabelas
- docs/fase-0.md: passo a passo das contas (Meta, Vercel, Supabase)
## Próximos passos (ordem)
1. Setup do Vitest que bloqueia chamadas externas (Meta, Asaas, Anthropic, Resend)
2. Idempotência: mensagem repetida processada uma vez só (primeira migração)
3. `npm run portao`
4. Enviar o repositório ao GitHub
## Pendente do dono (só ele pode)
- [ ] Dar acesso do app do Claude ao repositório no GitHub (ou enviar pelo arquivo .bundle)
- [ ] Contas e configuração do docs/fase-0.md (Meta, Vercel, Supabase)
- [ ] Confirmar a situação no Estatuto da PM-BA (caminho crítico antes da Fase 3)
## Decisões tomadas (data — decisão — motivo)
- 12/12 — o cliente paga a Meta direto — preço simples, sem risco de repasse
- 12/12 — atraso: carência e modo reduzido, nunca silêncio — não fazer o negócio perder clientes
- 12/12 — versão padrão da Graph API v23.0, ajustável por WHATSAPP_GRAPH_API_VERSION — docs da Meta inacessíveis na sessão; conferir no painel
## Números (só contagens)
- Testes: 20 passaram / 0 falharam (12/12)
- Evals: ainda não existem (Fase 1)
