-- =====================================================================
-- Agenda a sincronização do Moodle a cada 2 horas.
--
-- O pg_cron chama a Edge Function moodle-sync (via pg_net) com o
-- cabeçalho x-cron-secret. A URL da função e o segredo ficam no Vault
-- (nomes 'moodle_sync_url' e 'cron_secret'), cadastrados uma vez por
-- projeto, nunca no repositório. Enquanto não existirem, o job não faz
-- nada.
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'moodle-sync',
  '0 */2 * * *',
  $$
    select net.http_post(
      url := url.decrypted_secret,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', segredo.decrypted_secret),
      body := '{}'::jsonb,
      timeout_milliseconds := 150000
    )
    from vault.decrypted_secrets url, vault.decrypted_secrets segredo
    where url.name = 'moodle_sync_url' and segredo.name = 'cron_secret'
  $$
);
