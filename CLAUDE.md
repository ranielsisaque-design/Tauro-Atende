# Tauro Atende

Atendente de IA no WhatsApp para pequenos negócios (primeiro nicho: barbearias e salões).
Responde clientes, informa preços e marca horários. O dono supervisiona pelo painel.
Desenho completo: docs/desenho.md. Leia antes de qualquer tarefa grande.

## Fase atual
Fase 0 (atualize esta linha a cada fase concluída)

## Stack
- TypeScript estrito, Next.js (App Router) na Vercel
- Supabase: Postgres, Auth, RLS; migrações em supabase/migrations
- API da Anthropic: claude-haiku-5-5 padrão, claude-sonnet-5-5 para casos difíceis
- WhatsApp Cloud API da Meta (oficial, sem intermediário)
- Asaas (assinaturas), Resend (e-mails)
- Testes: Vitest

## Estrutura
- app/(site): landing page
- app/painel: painel do dono
- app/api/webhooks/whatsapp: recebe mensagens (GET verificação, POST eventos)
- app/api/webhooks/asaas: eventos de pagamento
- src/agent: montagem do prompt, ferramentas, orquestração da conversa
- src/whatsapp: envio, validação de assinatura, tipos da API
- src/billing: integração Asaas
- src/db: cliente Supabase e tipos gerados
- evals: conversas de teste do atendente

## Regras invioláveis
1. Todo webhook da Meta valida X-Hub-Signature-256 antes de qualquer coisa.
2. Toda tabela com tenant_id tem RLS ligado e teste de isolamento.
3. Idempotência: wa_message_id e id de evento do Asaas são únicos.
4. O webhook responde 200 rápido; a IA roda depois (after() ou fila).
5. Preços e horários vêm do banco via ferramentas, nunca do texto do prompt.
6. O atendente só trata do negócio do cliente (política da Meta contra chatbot de uso geral).
7. Nenhum segredo no código. Variáveis em .env.local; .env.example sem valores.
8. service_role do Supabase só no servidor.
9. Mudou o prompt ou as ferramentas: rode os evals antes de concluir.
10. Registre tokens e mensagens enviadas em usage_monthly.

## Jeito de trabalhar
- Antes de código grande, apresente um plano curto e espere aprovação.
- Uma tarefa por vez, commits pequenos com mensagem clara.
- Ao terminar uma tarefa: rode lint, typecheck e testes; diga o que mudou e como testar.
- Textos que o usuário final vê: português do Brasil. Código e nomes: inglês.
- Em dúvida sobre a API da Meta ou do Asaas, consulte a documentação oficial antes de supor.

## Variáveis de ambiente
META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN, META_ACCESS_TOKEN,
WHATSAPP_PHONE_NUMBER_ID, ANTHROPIC_API_KEY,
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN, RESEND_API_KEY, ENCRYPTION_KEY
Opcional: WHATSAPP_GRAPH_API_VERSION (padrão v23.0)

## Comandos
npm run dev | npm run lint | npm run typecheck | npm test | npm run evals
