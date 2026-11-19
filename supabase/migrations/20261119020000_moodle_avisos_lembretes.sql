-- =====================================================================
-- Moodle (importação por .ics), caixa de avisos e lembretes
--
-- Quem escreve os dados do Moodle é o servidor (Edge Function com a
-- service_role). O usuário logado só lê, edita os campos "dele" e marca
-- avisos como lidos.
-- =====================================================================

-- ------------------------------------------------ entregas: origem Moodle
alter table public.assignments
  add column source          text not null default 'manual' check (source in ('manual', 'moodle')),
  add column external_id     text,
  -- a data como o Moodle manda; due_date pode ter sido mudada pelo usuário
  add column moodle_due_date date,
  -- LAST-MODIFIED do .ics: igual = nada mudou
  add column moodle_modified text,
  -- cancelada no Moodle: marcada, nunca apagada
  add column cancelled_at    timestamptz,
  -- campos que o usuário editou; o Moodle não os sobrescreve mais
  add column user_edited     text[] not null default '{}',
  add constraint assignments_moodle_completa
    check (source = 'manual' or (external_id is not null and moodle_due_date is not null)),
  add constraint assignments_external_unico unique (user_id, source, external_id);

-- O usuário cria e edita só os campos dele. source, external_id,
-- moodle_*, cancelled_at e user_edited ficam com o servidor.
revoke insert, update on public.assignments from authenticated;
grant insert (kind, title, course, due_date, done_at) on public.assignments to authenticated;
grant update (kind, title, course, due_date, done_at) on public.assignments to authenticated;

-- Edição do usuário numa entrega do Moodle: anota quais campos ele mexeu.
-- Só conta quando quem edita é o usuário logado, não o servidor.
create or replace function public.mark_user_edited()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source = 'moodle' and current_user = 'authenticated' then
    if new.title is distinct from old.title then new.user_edited := array_append(new.user_edited, 'title'); end if;
    if new.course is distinct from old.course then new.user_edited := array_append(new.user_edited, 'course'); end if;
    if new.kind is distinct from old.kind then new.user_edited := array_append(new.user_edited, 'kind'); end if;
    if new.due_date is distinct from old.due_date then new.user_edited := array_append(new.user_edited, 'due_date'); end if;
    new.user_edited := array(select distinct unnest(new.user_edited) order by 1);
  end if;
  return new;
end;
$$;

create trigger assignments_mark_user_edited
  before update on public.assignments
  for each row execute function public.mark_user_edited();

-- --------------------------------------------------------- link do Moodle
-- Uma linha por conta. O link fica no Vault (criptografado); aqui só o id
-- do segredo, que o usuário nem consegue ler.
create table public.moodle_feeds (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  secret_id   uuid not null,
  last_sync_at timestamptz,
  last_status text check (last_status in ('ok', 'erro')),
  created_at  timestamptz not null default now()
);

alter table public.moodle_feeds enable row level security;
revoke all on public.moodle_feeds from anon, authenticated;
grant select (user_id, last_sync_at, last_status, created_at) on public.moodle_feeds to authenticated;
create policy "Só a própria conta" on public.moodle_feeds for select to authenticated
  using (user_id = (select auth.uid()));

-- Guarda (ou troca) o link. Aceita só https de um domínio da Unicamp: o
-- servidor vai buscar esse endereço, então não pode ser um qualquer.
-- shortcut: só unicamp.br; ampliar a lista se outra instituição for usada.
create or replace function public.definir_link_moodle(p_url text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_segredo uuid;
begin
  if v_usuario is null then
    raise exception 'Entre de novo para conectar o Moodle.' using errcode = '42501';
  end if;
  if coalesce(p_url, '') !~ '^https://([a-z0-9-]+\.)*unicamp\.br/[^\s]*export_execute\.php\?[^\s]+$' then
    raise exception 'Link inválido: copie o endereço do calendário em Moodle > Calendário > Exportar calendário.'
      using errcode = 'check_violation';
  end if;

  select secret_id into v_segredo from public.moodle_feeds where user_id = v_usuario;
  if v_segredo is null then
    v_segredo := vault.create_secret(p_url, 'moodle_' || v_usuario, 'Link .ics do Moodle');
    insert into public.moodle_feeds (user_id, secret_id) values (v_usuario, v_segredo);
  else
    perform vault.update_secret(v_segredo, p_url);
    update public.moodle_feeds set last_sync_at = null, last_status = null where user_id = v_usuario;
  end if;
end;
$$;

-- Desconecta: apaga o link do Vault. As entregas importadas continuam.
create or replace function public.remover_link_moodle()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_segredo uuid;
begin
  delete from public.moodle_feeds where user_id = (select auth.uid()) returning secret_id into v_segredo;
  if v_segredo is not null then
    delete from vault.secrets where id = v_segredo;
  end if;
end;
$$;

-- Só o servidor lê o link de volta.
create or replace function public.link_moodle(p_usuario uuid)
returns text
language sql
security definer
set search_path = ''
as $$
  select s.decrypted_secret
  from public.moodle_feeds f
  join vault.decrypted_secrets s on s.id = f.secret_id
  where f.user_id = p_usuario
$$;

revoke all on function public.definir_link_moodle(text) from public, anon;
revoke all on function public.remover_link_moodle() from public, anon;
revoke all on function public.link_moodle(uuid) from public, anon, authenticated;
grant execute on function public.definir_link_moodle(text) to authenticated;
grant execute on function public.remover_link_moodle() to authenticated;
grant execute on function public.link_moodle(uuid) to service_role;

-- ---------------------------------------------- registro das sincronizações
-- Sem dados sensíveis: só quantidades e o tipo do erro.
create table public.sync_runs (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  source      text not null check (source in ('moodle')),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  status      text not null default 'rodando' check (status in ('rodando', 'ok', 'erro')),
  created     integer not null default 0,
  updated     integer not null default 0,
  cancelled   integer not null default 0,
  error       text check (length(error) <= 300)
);
create index sync_runs_user on public.sync_runs (user_id, started_at desc);

alter table public.sync_runs enable row level security;
revoke all on public.sync_runs from anon, authenticated;
grant select on public.sync_runs to authenticated;
create policy "Só a própria conta" on public.sync_runs for select to authenticated
  using (user_id = (select auth.uid()));

-- --------------------------------------------------------- caixa de avisos
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('moodle', 'lembrete')),
  title      text not null check (length(title) between 1 and 200),
  body       text not null check (length(body) <= 2000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index notifications_user on public.notifications (user_id, created_at desc);

-- O usuário lê, marca como lido e apaga; quem cria é o servidor.
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "Só a própria conta" on public.notifications for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------- lembretes
-- Quantos dias antes do prazo avisar (0 = no dia). Até 5 lembretes, 0 a 30 dias.
alter table public.profiles
  add column reminder_days smallint[] not null default '{3,1,0}'
    check (cardinality(reminder_days) <= 5 and 0 <= all (reminder_days) and 30 >= all (reminder_days));
grant update (reminder_days) on public.profiles to authenticated;

-- Cada lembrete (entrega + dias antes) sai uma única vez: a chave primária
-- impede o segundo registro. Uso exclusivo do servidor.
create table public.reminders_sent (
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  days_before   smallint not null,
  sent_at       timestamptz not null default now(),
  primary key (assignment_id, days_before)
);
alter table public.reminders_sent enable row level security;
revoke all on public.reminders_sent from anon, authenticated;
