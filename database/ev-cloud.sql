-- E.V. conversas, mensagens e memórias. Execute no SQL Editor do Supabase.
create extension if not exists pgcrypto;
create table if not exists public.ev_conversations (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 title text not null default 'Nova conversa',
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create table if not exists public.ev_messages (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.ev_conversations(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('user','assistant')),
 content text not null check (char_length(content) <= 12000),
 created_at timestamptz not null default now()
);
create table if not exists public.ev_memories (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 content text not null check (char_length(content) <= 600),
 created_at timestamptz not null default now()
);
create index if not exists ev_conversations_user_updated on public.ev_conversations(user_id,updated_at desc);
create index if not exists ev_messages_conversation_created on public.ev_messages(conversation_id,created_at);
create index if not exists ev_memories_user_created on public.ev_memories(user_id,created_at desc);
alter table public.ev_conversations enable row level security;
alter table public.ev_messages enable row level security;
alter table public.ev_memories enable row level security;
drop policy if exists "Users manage own EV conversations" on public.ev_conversations;
create policy "Users manage own EV conversations" on public.ev_conversations for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
drop policy if exists "Users manage own EV messages" on public.ev_messages;
create policy "Users manage own EV messages" on public.ev_messages for all to authenticated using (auth.uid()=user_id and exists(select 1 from public.ev_conversations c where c.id=conversation_id and c.user_id=auth.uid())) with check (auth.uid()=user_id and exists(select 1 from public.ev_conversations c where c.id=conversation_id and c.user_id=auth.uid()));
drop policy if exists "Users manage own EV memories" on public.ev_memories;
create policy "Users manage own EV memories" on public.ev_memories for all to authenticated using (auth.uid()=user_id) with check (auth.uid()=user_id);
grant select,insert,update,delete on public.ev_conversations to authenticated;
grant select,insert,update,delete on public.ev_messages to authenticated;
grant select,insert,update,delete on public.ev_memories to authenticated;


-- Registro operacional de uso da IA. Não representa a medição oficial de Neurons;
-- a Cloudflare continua sendo a fonte de verdade para a cota de 10.000 Neurons/dia.
create table if not exists public.ev_usage (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 service text not null check (service in ('chat','transcription')),
 model text not null,
 prompt_tokens integer,
 completion_tokens integer,
 total_tokens integer,
 audio_bytes bigint,
 created_at timestamptz not null default now()
);
create index if not exists ev_usage_user_created on public.ev_usage(user_id,created_at desc);
alter table public.ev_usage enable row level security;
drop policy if exists "Users read own EV usage" on public.ev_usage;
create policy "Users read own EV usage" on public.ev_usage for select to authenticated using (auth.uid()=user_id);
drop policy if exists "Users insert own EV usage" on public.ev_usage;
create policy "Users insert own EV usage" on public.ev_usage for insert to authenticated with check (auth.uid()=user_id);
grant select,insert on public.ev_usage to authenticated;
