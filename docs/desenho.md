# Tauro Atende - desenho do produto e guia para o Claude Code

Dec 12, 2026 · @Isaque

O Tauro Atende é um atendente de IA no WhatsApp para pequenos negócios: responde clientes, informa preços e marca horários sozinho, e o dono só supervisiona.

## Decisões principais

| Decisão | Escolha | Motivo |
| --- | --- | --- |
| Produto | Atendente de IA no WhatsApp, vendido como serviço feito para o cliente (instalação + mensalidade) | O dono não quer aprender uma plataforma, quer o problema resolvido |
| Primeiro nicho | Barbearias e salões de beleza | Agenda simples, preços fixos e nenhum dado de saúde |
| Nichos a evitar no começo | Clínicas e escritórios de advocacia | Clínicas tratam dados de saúde (dado sensível na LGPD); advocacia tem as regras da OAB sobre publicidade e captação de clientes |
| Relação com o ORION | Repositório novo sob a marca Tauro, não um branch do ORION | O ORION é um app de Windows; o Atende é um serviço web. Um branch de git divergiria e nunca voltaria a ser mesclado |
| Escopo do atendente | Só assuntos do negócio do cliente | A Meta proíbe chatbots de propósito geral na API; atendimento ao cliente continua permitido |
| Primeiro cliente | O próprio Tauro | O atendente que vende o Tauro Atende é a melhor demonstração do produto |

O que o ORION empresta ao Atende são ideias, não código: o jeito de orquestrar a IA, de dividir planejamento e execução entre modelos e de testar novidades antes (a DIANA vira o número de testes).

## Como funciona

```text
Cliente no WhatsApp -> Cloud API da Meta -> Webhook na Vercel (valida assinatura, salva, responde 200)
  -> Agrupador (espera alguns segundos por mensagens picadas)
  -> Bot pausado?
       sim -> Dono responde pelo painel ou celular; o bot fica em silêncio
       não -> Atendente (Claude) <-> Ferramentas + Supabase (serviços, horários livres, agendamentos)
              -> Envia a resposta pela Cloud API ao cliente e registra o consumo
              -> (em dúvida ou a pedido) transfere ao dono
```

O webhook só guarda a mensagem e responde à Meta; todo o trabalho da IA acontece depois. A transferência funciona assim: quando o atendente não sabe ou o cliente pede uma pessoa, a conversa passa para o dono e o bot se cala.

## Stack

Tudo em TypeScript, numa só aplicação Next.js: painel, landing page e webhooks no mesmo repositório. Uma linguagem só deixa o Claude Code mais rápido e você com menos coisas para entender.

| Parte | Ferramenta | Por quê |
| --- | --- | --- |
| Aplicação (painel, landing, API) | Next.js (App Router) na Vercel | Uma base de código para tudo; deploy automático a cada push |
| Banco, login e arquivos | Supabase (Postgres + Auth + RLS) | Row Level Security isola os dados de cada cliente no próprio banco |
| Cérebro do atendente | API da Anthropic: `claude-haiku-5-5` por padrão, `claude-sonnet-5-5` para casos difíceis | Haiku é rápido e barato para conversa de balcão; tool use para agenda e transferência |
| WhatsApp | WhatsApp Cloud API da Meta, direto, sem intermediário | Sem taxa de revendedor; API oficial não derruba o número |
| Processamento das mensagens | `after()` do Next.js no MVP; fila (Supabase Queues) quando houver volume | O webhook responde 200 na hora e a IA trabalha depois |
| Cobrança | Asaas: assinaturas com Pix, boleto e cartão | Cobrança mensal automática; oferece Pix Automático ao pagador |
| E-mails | Resend | Avisos ao dono (conversa transferida, pagamento atrasado) |
| Domínio e DNS | Cloudflare | Barato e rápido |
| Busca de clientes | Apify (Google Maps) | Lista de barbearias e salões da região para abordagem pessoal |

Fica de fora de propósito: n8n (um SaaS com vários clientes fica mais simples e seguro em código), Instantly (dono de salão não lê e-mail) e soluções não oficiais de WhatsApp.

## Modelo de dados

Toda tabela de negócio tem `tenant_id` e uma política RLS que só libera as linhas do próprio negócio. Tenant = um negócio cliente (uma barbearia).

| Tabela | O que guarda | Campos principais |
| --- | --- | --- |
| `tenants` | Cada negócio cliente | nome, nicho, plano, status, fuso, `waba_id`, `phone_number_id`, token da Meta cifrado, `bot_ativo` |
| `tenant_members` | Quem acessa o painel | `user_id`, `tenant_id`, papel (dono, funcionário) |
| `business_profile` | O que o atendente sabe do negócio | endereço, link do mapa, horário de funcionamento, políticas (atraso, cancelamento), tom de voz, perguntas frequentes |
| `services` | Cardápio de serviços | nome, duração em minutos, preço, ativo |
| `professionals` | Barbeiros ou profissionais | nome, serviços que faz, horários de trabalho |
| `customers` | Clientes finais do negócio | telefone (`wa_id`), nome, `opt_out`, criado em |
| `conversations` | Uma conversa por cliente | status (bot, humano, encerrada), `last_customer_message_at` para a janela de 24 h |
| `messages` | Cada mensagem | direção, tipo, conteúdo, `wa_message_id` único (evita processar duas vezes), tokens usados |
| `appointments` | Agendamentos | cliente, profissional, serviço, início, fim, status, lembrete enviado |
| `usage_monthly` | Consumo por mês | mensagens enviadas, tokens de entrada e saída, custo estimado |
| `subscriptions` | Pagamento do plano | `asaas_customer_id`, `asaas_subscription_id`, status, próximo vencimento |

## O atendente

O atendente só fala do negócio do cliente, nunca inventa preço ou horário e passa para um humano sempre que estiver em dúvida.

**Como o prompt é montado.** A cada mensagem, o sistema junta: a identidade ("assistente virtual da Barbearia X"), os dados de `business_profile`, as regras abaixo e as últimas mensagens da conversa. Preços e horários não ficam escritos no prompt: o atendente consulta o banco pelas ferramentas, então uma mudança no painel vale na hora.

**Ferramentas (tool use):**

| Ferramenta | O que faz |
| --- | --- |
| `listar_servicos` | Devolve serviços, duração e preço |
| `consultar_horarios_livres` | Recebe serviço, data e profissional (opcional); devolve horários vagos |
| `criar_agendamento` | Grava o horário depois que o cliente confirma |
| `remarcar_ou_cancelar` | Altera ou cancela um agendamento do próprio cliente |
| `enviar_endereco` | Manda endereço e link do mapa |
| `transferir_para_humano` | Pausa o bot nessa conversa e avisa o dono, com o motivo |

**Regras de comportamento:**

1. Na primeira mensagem, se apresenta como assistente virtual do negócio.
2. Preço, horário e endereço só saem de ferramenta ou de `business_profile`; se não souber, diz que vai confirmar e transfere.
3. Assunto fora do negócio: recusa com educação e volta ao atendimento. É o que mantém o produto dentro da política da Meta.
4. Cliente pede humano, reclama ou parece irritado: transfere na hora.
5. Antes de gravar um agendamento, repete serviço, profissional, dia e hora e espera o "sim".
6. Respostas curtas, no tom de WhatsApp, sem listas longas.
7. Não pede CPF, dados de saúde nem nada além de nome e telefone.

**Detalhes que fazem diferença:**

- **Mensagens picadas.** Cliente manda "oi", "quanto é", "o corte" em três mensagens. O sistema espera alguns segundos sem mensagem nova antes de responder tudo de uma vez (valor ajustável).
- **Áudio.** Muita gente manda áudio. No MVP, o atendente pede com educação para escrever; a transcrição de áudio entra numa fase posterior.
- **Conversa assumida.** Quando o dono responde pelo painel ou pelo celular, o bot fica pausado naquela conversa até o dono liberar.
- **Testes do atendente.** Uma pasta `evals/` com pelo menos 30 conversas de teste (preço, agendamento, assunto proibido, cliente bravo, pedido de humano). Toda mudança no prompt roda esses testes antes de ir para produção.

## Regras e custos do WhatsApp

Responder clientes deixou de ser de graça: desde 1º de outubro de 2026, cada número tem 1.000 mensagens de atendimento grátis por mês, e as seguintes são cobradas ([detalhes](https://help.sleekflow.io/en_US/pricing)). O preço do plano precisa embutir esse custo e o da IA.

| Regra | O que significa para o produto |
| --- | --- |
| Janela de 24 h | Resposta livre só até 24 h depois da última mensagem do cliente. Fora dela, só modelos de mensagem aprovados pela Meta (ex.: lembrete de horário) |
| Cobrança por mensagem | Vale desde julho de 2025 ([preços da Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)). Lembretes são modelos pagos; registrar cada envio em `usage_monthly` |
| 1.000 mensagens grátis por número | Uma barbearia pequena pode ficar perto da franquia; acima disso, cada mensagem tem custo |
| Proibido chatbot de propósito geral | Desde 15/01/2026 a Meta proíbe IA de uso geral na API; atendimento ao cliente com IA continua permitido ([TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform)) |
| Coexistência | O negócio pode continuar usando o app WhatsApp Business no celular com o mesmo número ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers)). Isso vende: o dono não perde o número conhecido |
| Embedded Signup | Para conectar números de clientes em escala, o Tauro vira Tech Provider e o cliente conecta o próprio número por um botão no painel ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/)) |
| Verificação do negócio | Um negócio sem verificação na Meta conecta no máximo 2 números; as permissões de Tech Provider também precisam de acesso avançado aprovado pela Meta ([Twilio FAQ](https://www.twilio.com/docs/whatsapp/isv/tech-provider-program/faq)) |

Consequência prática: o painel mostra o consumo do mês para cada cliente, e cada plano tem um limite de mensagens com aviso antes de estourar.

## LGPD e segurança

O negócio cliente é o controlador dos dados dos clientes dele; o Tauro é o operador. Isso precisa estar no contrato e no comportamento do sistema.

- **Contrato:** termo de prestação de serviço com cláusula de proteção de dados (o que o Tauro trata, para quê e por quanto tempo).
- **Transparência:** a primeira resposta diz que é um assistente virtual e traz o link da política de privacidade do negócio.
- **Retenção:** conteúdo das mensagens apagado automaticamente depois de um prazo configurável (padrão sugerido: 90 dias); agendamentos e métricas ficam.
- **Saída:** o cliente final escreve "parar" e o sistema marca `opt_out` e não manda mais lembretes.
- **Mínimo de dados:** só nome e telefone. Nada de CPF ou saúde, por isso clínicas ficam para depois.

**Segurança técnica (obrigatório desde a Fase 1):**

1. Validar a assinatura `X-Hub-Signature-256` de todo webhook da Meta com o App Secret; rejeitar o que não bater.
2. Validar o token de autenticação dos webhooks do Asaas.
3. Idempotência: `wa_message_id` e o id do evento do Asaas são únicos no banco; evento repetido é ignorado.
4. RLS ligado em toda tabela com `tenant_id`, com teste automático provando que um negócio não lê dados de outro.
5. Tokens da Meta cifrados no banco; chaves só em variáveis de ambiente, nunca no repositório.
6. A chave `service_role` do Supabase só é usada no servidor (webhooks), nunca no navegador.

## Fases de construção

Cada fase termina com algo funcionando e testado. Só se passa para a próxima quando o critério de "pronto" for cumprido.

1. **Fase 0 — Preparação**
   - Entregas: repositório `tauro-atende` com o CLAUDE.md abaixo; projeto Next.js ligado à Vercel e ao Supabase; app criado no Meta for Developers com o número de teste.
   - Pronto quando: uma mensagem enviada ao número de teste volta como eco, e o webhook rejeita chamadas com assinatura inválida.
2. **Fase 1 — Atendente de demonstração**
   - Entregas: uma barbearia fictícia nos dados iniciais (seed); atendente com as seis ferramentas; agrupamento de mensagens picadas; transferência para humano; pasta `evals/` com 30 conversas.
   - Pronto quando: pelo WhatsApp, alguém pergunta preço, escolhe horário e o agendamento aparece no banco; os 30 testes passam.
3. **Fase 2 — Painel do dono e vários clientes**
   - Entregas: login; edição de serviços, profissionais, horários e perfil; lista de conversas com botão "assumir"; agenda do dia e da semana; RLS em tudo.
   - Pronto quando: dois negócios de teste funcionam ao mesmo tempo e o teste automático prova que um não enxerga o outro.
4. **Fase 3 — Pilotos reais**
   - Entregas: 3 barbearias ou salões conectados com ajuda sua (configuração assistida no Meta Business de cada um); lembrete de horário por modelo aprovado; relatório semanal ao dono.
   - Pronto quando: os 3 rodam por 2 semanas e você tem os números: conversas resolvidas sem humano, agendamentos feitos pelo bot e depoimentos.
5. **Fase 4 — Cobrança e cadastro sozinho**
   - Entregas: planos e assinatura no Asaas com bloqueio automático por atraso; cadastro de Tech Provider e Embedded Signup no painel; limite de mensagens por plano.
   - Pronto quando: um negócio novo se cadastra, conecta o número, paga e começa a atender sem você encostar.
6. **Fase 5 — Funil de vendas próprio**
   - Entregas: landing page por nicho; número do Tauro atendido pelo próprio Tauro Atende, que explica planos e marca demonstrações; vídeos curtos mostrando o atendente em ação.
   - Pronto quando: um interessado chega pelo Instagram, conversa com o atendente e agenda a demonstração sem você.

Depois da Fase 5: transcrição de áudio, integração com Google Agenda e o segundo nicho.

## CLAUDE.md para o repositório

Crie o arquivo `CLAUDE.md` na raiz do repositório novo com o texto abaixo e salve este documento inteiro como `docs/desenho.md`. O Claude Code lê o CLAUDE.md em toda sessão.

```markdown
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

## Comandos
npm run dev | npm run lint | npm run typecheck | npm test | npm run evals
```

**Primeiro pedido para o Claude Code** (cole na primeira sessão):

> Leia CLAUDE.md e docs/desenho.md. Execute a Fase 0: crie o projeto Next.js com TypeScript, configure Supabase e Vitest, crie o webhook do WhatsApp com verificação GET e validação de assinatura no POST, e responda com eco no número de teste. Antes de codar, me mostre o plano.

## O que só você pode fazer

Antes de abrir CNPJ, confirme o que o Estatuto da PM-BA permite. A Lei 7.990/2001 traz restrições no art. 40, e a PGE da Bahia lembra a vedação de servidor participar da gerência ou administração de empresa privada ([parecer da PGE-BA](https://www.ba.gov.br/pge/sites/site-pge/files/2025-03/11-%20PA-NCAD-FFB-1450-2015.pdf)). Num MEI você seria o próprio administrador. Leia o art. 40 e, se preciso, consulte a assessoria jurídica ou a associação de praças; uma sociedade em que você seja só sócio cotista, com outra pessoa na administração, é o caminho que costuma ser analisado.

- [ ] Confirmar a situação no Estatuto da PM-BA antes de formalizar a empresa
- [ ] Criar portfólio no Meta Business e um app no Meta for Developers
- [ ] Comprar um chip só para o número de demonstração (nunca usado no WhatsApp pessoal)
- [ ] Criar contas: GitHub, Vercel, Supabase, Anthropic Console (com créditos), Asaas e Resend
- [ ] Escolher o nome definitivo e registrar o domínio na Cloudflare
- [ ] Pedir a verificação do negócio na Meta (exige empresa formalizada)
- [ ] Revisar a política de privacidade e os termos de uso (posso redigir)
- [ ] Conseguir 3 barbearias ou salões para o piloto
- [ ] Definir os planos e preços depois de medir o custo real nos pilotos

## Fontes

- [Preços da plataforma WhatsApp Business — Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)
- [Mudança de preços de outubro de 2026 e franquia de 1.000 mensagens — SleekFlow](https://help.sleekflow.io/en_US/pricing)
- [Meta proíbe chatbots de propósito geral na API — TechCrunch](https://techcrunch.com/2025/10/18/whatssapp-changes-its-terms-to-bar-general-purpose-chatbots-from-its-platform)
- [Tornar-se Tech Provider — Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/get-started-for-tech-providers)
- [Visão geral para provedores de solução e Embedded Signup — Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview/)
- [FAQ do programa Tech Provider — Twilio](https://www.twilio.com/docs/whatsapp/isv/tech-provider-program/faq)
- [Assinaturas (recorrência) — Asaas](https://docs.asaas.com/docs/assinaturas-recorr%C3%AAncia)
- [Pix Automático em assinaturas via API — Asaas](https://docs.asaas.com/docs/oferta-automática-de-pix-automático-em-assinaturas-via-api)
- [Parecer PGE-BA sobre servidores sócios de empresas](https://www.ba.gov.br/pge/sites/site-pge/files/2025-03/11-%20PA-NCAD-FFB-1450-2015.pdf)
- [Pulso dos Pequenos Negócios: 82% usam WhatsApp como canal principal — A Gazeta](https://www.agazeta.com.br/economia/7-dicas-para-automatizar-o-atendimento-pelo-whatsapp-e-vender-mais-neste-fim-de-ano-1226)
