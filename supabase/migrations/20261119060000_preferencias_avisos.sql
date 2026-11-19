-- =====================================================================
-- Preferências de aviso: lembrete por hábito, horário silencioso e
-- liga/desliga por tipo.
-- =====================================================================

-- Horário local (fuso do perfil) para lembrar do hábito; null = sem lembrete.
alter table public.habits add column remind_at time;

alter table public.profiles
  -- horário silencioso: nada vai para o celular; pode atravessar a meia-noite
  add column quiet_start time,
  add column quiet_end   time,
  add constraint profiles_silencio_completo check ((quiet_start is null) = (quiet_end is null)),
  -- tipos de aviso desligados: não geram aviso nenhum (nem caixa nem celular)
  add column notify_off  text[] not null default '{}'
    check (notify_off <@ array['moodle', 'lembrete', 'habito']);
grant update (quiet_start, quiet_end, notify_off) on public.profiles to authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in ('moodle', 'lembrete', 'habito'));

-- Um lembrete por hábito e dia. Uso exclusivo do servidor.
create table public.habit_reminders_sent (
  habit_id uuid not null references public.habits (id) on delete cascade,
  day      date not null,
  sent_at  timestamptz not null default now(),
  primary key (habit_id, day)
);
alter table public.habit_reminders_sent enable row level security;
revoke all on public.habit_reminders_sent from anon, authenticated;
