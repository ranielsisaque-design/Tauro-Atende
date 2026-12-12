# Fase 0: o que falta fazer fora do código

O código da Fase 0 está pronto e testado. Para cumprir o critério de "pronto" (uma mensagem ao número de teste volta como eco, e assinatura inválida é rejeitada), faltam estes passos nas suas contas.

Os nomes dos menus da Meta mudam com frequência; se algum não bater, procure pelo equivalente no painel.

## 1. GitHub

1. Crie o repositório `tauro-atende` (privado) na sua conta.
2. No seu computador, dentro da pasta do projeto:
   ```bash
   git remote add origin git@github.com:SEU_USUARIO/tauro-atende.git
   git push -u origin main
   ```

## 2. Supabase

1. Crie um projeto novo (região São Paulo, se disponível).
2. Em **Project Settings → API**, copie:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - chave `anon` / publishable → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - chave `service_role` / secret → `SUPABASE_SERVICE_ROLE_KEY` (nunca no navegador, nunca no repositório)
3. Aplique a primeira migração (tabela `inbound_messages`, que evita responder duas vezes à mesma mensagem). No computador, dentro da pasta do projeto:
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_REF
   npx supabase db push
   ```
   Sem essa migração o webhook responde 500 a toda mensagem, porque não consegue registrar o id dela.

## 3. Meta for Developers

1. Crie um app do tipo **Business** e adicione o produto **WhatsApp**.
2. Em **WhatsApp → API Setup** (Configuração da API):
   - anote o **Phone number ID** do número de teste → `WHATSAPP_PHONE_NUMBER_ID`
   - gere o **token de acesso temporário** → `META_ACCESS_TOKEN` (vale 24 h; na Fase 3 troque por um token permanente de usuário do sistema)
   - adicione o seu celular na lista de destinatários permitidos do número de teste
3. Em **App settings → Basic**: copie o **App ID** → `META_APP_ID` e o **App Secret** → `META_APP_SECRET`.
4. Invente um texto longo e aleatório para `META_VERIFY_TOKEN` (por exemplo, `openssl rand -hex 24`).
5. Confira a versão atual da Graph API no painel. Se for diferente de `v23.0`, coloque em `WHATSAPP_GRAPH_API_VERSION`.

## 4. Vercel

1. Importe o repositório do GitHub (framework: Next.js, sem mudar nada).
2. Em **Settings → Environment Variables**, cadastre as variáveis acima. Para a Fase 0 bastam:
   `META_APP_SECRET`, `META_VERIFY_TOKEN`, `META_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`.
   As do Supabase podem entrar já; as do Asaas, Anthropic e Resend ficam para depois.
3. Faça o deploy e anote a URL (ex.: `https://tauro-atende.vercel.app`).

## 5. Ligar o webhook

1. No app da Meta, **WhatsApp → Configuration → Webhook → Edit**:
   - Callback URL: `https://SUA-URL.vercel.app/api/webhooks/whatsapp`
   - Verify token: o mesmo valor de `META_VERIFY_TOKEN`
   - Clique em **Verify and save**. Se der erro, confira se a variável está na Vercel e se houve deploy depois de cadastrá-la.
2. Em **Webhook fields**, assine o campo `messages`.

## 6. Testar (critério de pronto)

1. Do seu celular, mande "oi" para o número de teste. Deve voltar `Eco: oi`, citando a sua mensagem.
   - Se não voltar: veja **Vercel → Logs**. `401` no POST indica `META_APP_SECRET` errado; erro no envio indica token vencido ou celular fora da lista de destinatários.
2. Assinatura inválida deve ser rejeitada:
   ```bash
   curl -i -X POST https://SUA-URL.vercel.app/api/webhooks/whatsapp \
     -H 'Content-Type: application/json' \
     -H 'X-Hub-Signature-256: sha256=invalida' \
     -d '{"object":"whatsapp_business_account"}'
   ```
   Resposta esperada: `HTTP/2 401`.
3. Mensagem repetida: no **Supabase → Table Editor → `inbound_messages`**, cada mensagem que você mandou aparece uma vez, com o id da Meta. Se a Meta reenviar a mesma, ela é ignorada e o eco não sai duas vezes.
4. Com tudo funcionando, rode `npm run portao` (precisa estar verde) e troque a linha "Fase atual" do `CLAUDE.md` para Fase 1.

## Rodar no seu computador

```bash
cp .env.example .env.local   # preencha os valores
npm install
npm run dev                  # http://localhost:3000
npm test                     # testes
npm run portao               # lint, typecheck, testes, segredos
```

Para a Meta alcançar o seu computador seria preciso um túnel (ex.: Cloudflare Tunnel); na prática é mais simples testar o webhook direto na Vercel.
