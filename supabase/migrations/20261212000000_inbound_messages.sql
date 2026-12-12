-- Fase 0: idempotência do webhook do WhatsApp (regra 4).
-- Guarda só o id da mensagem da Meta e a data; nenhum texto, telefone ou nome.
-- A tabela completa `messages` (com tenant_id e RLS por negócio) entra na Fase 1.
create table public.inbound_messages (
  wa_message_id text primary key,
  received_at timestamptz not null default now()
);

-- RLS ligado e nenhuma política: anon e authenticated não enxergam nada.
-- Só o servidor (service_role) acessa.
alter table public.inbound_messages enable row level security;
