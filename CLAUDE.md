# Tauro Atende

Atendente de IA no WhatsApp para pequenos negócios (primeiro nicho: barbearias e salões).
Responde clientes, informa preços e marca horários. O dono supervisiona pelo painel.
Desenho completo: docs/desenho.md. Jeito de trabalhar: docs/PACOTE_PROCESSO.md. Leia antes de qualquer tarefa grande.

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
1. Todo webhook da Meta valida X-Hub-Signature-256 sobre o corpo cru (req.text()) antes de qualquer coisa.
2. Toda tabela com tenant_id tem RLS ligado e teste de isolamento.
3. Código que usa service_role filtra tenant_id na consulta, com teste próprio (service_role ignora o RLS).
4. Idempotência: wa_message_id e id de evento do Asaas são únicos.
5. O webhook responde 200 rápido; a IA roda depois (after() ou fila), com trava por conversa.
6. Preços e horários vêm do banco via ferramentas, nunca do texto do prompt; regras valem no servidor.
7. Agendamento sobreposto é barrado pelo banco (restrição de exclusão), não só pelo código.
8. Estado de pagamento vem da consulta à API do Asaas, nunca só do evento recebido.
9. Atraso nunca deixa o cliente final sem resposta: carência e modo reduzido, sem bloqueio automático.
10. O atendente só trata do negócio do cliente (política da Meta contra chatbot de uso geral).
11. Nenhum segredo no código. Variáveis em .env.local; .env.example sem valores.
12. service_role do Supabase só no servidor.
13. Mudou o prompt ou as ferramentas: rode os evals antes de concluir.
14. Registre tokens e mensagens enviadas em usage_monthly.
15. Nunca dizer "feito" sem medir o efeito (linha no banco, id da Meta, estado do Asaas).
16. Logs só com ids e contagens; nunca texto de conversa, telefone ou nome do cliente final.
17. Testes não chamam Meta, Asaas, Anthropic nem Resend de verdade (evals são a exceção, só Anthropic).
18. Deploy em produção, modelo de mensagem e cobrança real: só com o "sim" do dono.

## Jeito de trabalhar
- Antes de código grande, apresente um plano curto e espere aprovação.
- Estado vivo em docs/ponte/ESTADO_ATUAL.md, atualizado e commitado a cada etapa; tarefas grandes em cartões (docs/ponte/cartoes/).
- Uma tarefa por vez, commits pequenos com mensagem clara.
- Ao terminar uma tarefa: rode `npm run portao` (lint, typecheck, testes, evals, segredos); diga o que mudou e como testar.
- Textos que o usuário final vê: português do Brasil. Código e nomes: inglês.
- Em dúvida sobre a API da Meta ou do Asaas, consulte a documentação oficial antes de supor.

## Ponte e cartões
- Estado vivo em docs/ponte/ESTADO_ATUAL.md. Atualize e commite ao fim de CADA etapa (não só no fim da sessão).
- Tarefa grande = cartão em docs/ponte/cartoes/<ID>.md (modelo em docs/ponte/MODELO_CARTAO.md).
  Estados: rascunho -> aprovado -> executado -> revisado. Só executa cartão "aprovado" pelo dono.
- Commit de cartão leva "Cartão: <ID>" na mensagem.

## Modelos no desenvolvimento (não confundir com os modelos do produto)
- Opus: desenho e revisão, só quando o dono pedir.
- Sonnet: escreve código, corrige testes, faz migrações.
- Haiku (subagente): só trabalho braçal: rodar evals/testes e devolver contagens, conferir listas. Nunca escreve código.

## Privacidade nos textos
- Teste anti-vazamento: falha se texto voltado ao cliente contiver nome/e-mail do dono, caminho pessoal (C:\Users\...),
  chave, ou nomes internos de outros projetos.

## Produção x ensaio
- Ensaio usa: número de teste da Meta, projeto Supabase de teste, Asaas em sandbox. Nunca misturar.

## Documentos
- CLAUDE.md só com regra vigente. Histórico datado vai para docs/HISTORICO.md.
- Documento de rodada nasce com data no nome; vai para docs/arquivo/ quando a rodada fecha.

## Variáveis de ambiente
META_APP_ID, META_APP_SECRET, META_VERIFY_TOKEN, META_ACCESS_TOKEN,
WHATSAPP_PHONE_NUMBER_ID, ANTHROPIC_API_KEY,
NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY,
ASAAS_API_KEY, ASAAS_WEBHOOK_TOKEN, RESEND_API_KEY, ENCRYPTION_KEY
Opcional: WHATSAPP_GRAPH_API_VERSION (padrão v23.0)

## Comandos
npm run dev | npm run lint | npm run typecheck | npm test | npm run evals | npm run portao
