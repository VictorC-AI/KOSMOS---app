-- =====================================================================
-- Agendamento das Edge Functions pelo pg_cron (via pg_net):
-- - moodle-sync a cada 2 horas
-- - lembretes a cada 15 minutos (entregas depois das 7h locais; hábitos
--   no horário escolhido em cada um)
--
-- O endereço-base das funções (https://<projeto>.supabase.co/functions/v1)
-- e o segredo ficam no Vault, com os nomes 'functions_url' e
-- 'cron_secret', cadastrados uma vez por projeto e nunca no repositório.
-- Enquanto não existirem, os jobs não fazem nada.
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- Chama uma função com o segredo do cron. Só o pg_cron (postgres) usa.
create or replace function public.chamar_funcao(p_nome text)
returns void
language sql
security definer
set search_path = ''
as $$
  select net.http_post(
    url := url.decrypted_secret || '/' || p_nome,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', segredo.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000
  )
  from vault.decrypted_secrets url, vault.decrypted_secrets segredo
  where url.name = 'functions_url' and segredo.name = 'cron_secret'
$$;
revoke all on function public.chamar_funcao(text) from public, anon, authenticated, service_role;

select cron.schedule('moodle-sync', '0 */2 * * *', $$ select public.chamar_funcao('moodle-sync') $$);
select cron.schedule('lembretes', '*/15 * * * *', $$ select public.chamar_funcao('lembretes') $$);
