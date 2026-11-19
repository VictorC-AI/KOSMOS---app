-- =====================================================================
-- Aparelhos inscritos no Web Push (PWA)
--
-- Adaptado do LAEG/BeaCreative. O servidor faz POST no endpoint gravado,
-- então só aceitamos endereços dos serviços de push dos navegadores
-- (Google, Mozilla, Apple, Microsoft); a mesma lista é conferida de novo
-- antes de cada envio (supabase/functions/_shared/webpush.ts).
-- =====================================================================

create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  -- só o tipo de aparelho (iPhone, Android...), não o user agent inteiro
  device     text check (device in ('iPhone', 'Android', 'Windows', 'Mac', 'Linux', 'outro')),
  created_at timestamptz not null default now(),
  used_at    timestamptz
);
create index push_subscriptions_user on public.push_subscriptions (user_id);

-- O usuário vê e apaga os próprios aparelhos; inscrever é pela função abaixo.
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select (id, endpoint, device, created_at, used_at), delete on public.push_subscriptions to authenticated;
create policy "Só a própria conta" on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create or replace function public.registrar_inscricao_push(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_device text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Entre de novo para ativar as notificações.' using errcode = '42501';
  end if;
  if coalesce(p_endpoint, '') !~* '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?/'
     or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'Inscrição de notificações inválida.' using errcode = 'check_violation';
  end if;

  -- O mesmo aparelho trocando de conta passa a ser da conta nova.
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, device)
  values ((select auth.uid()), p_endpoint, p_p256dh, p_auth,
          case when p_device in ('iPhone', 'Android', 'Windows', 'Mac', 'Linux') then p_device else 'outro' end)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, device = excluded.device;
end;
$$;

revoke all on function public.registrar_inscricao_push(text, text, text, text) from public, anon;
grant execute on function public.registrar_inscricao_push(text, text, text, text) to authenticated;
