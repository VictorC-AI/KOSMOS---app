# KOSMOS

Seu universo, em ordem. Plataforma de organização pessoal que conecta agenda, tarefas, vida acadêmica e finanças.

Estado atual: **versão 0.1 em construção**: login, tela Hoje (hábitos, compromissos e entregas) e calendário.

## Rodar

Precisa de Node 22.12 ou mais novo (a versão usada no CI está em `.nvmrc`).

```bash
npm install
npm run dev      # abre em http://localhost:5173
```

Antes, copie `.env.example` para `.env.local` e preencha a URL e a chave publishable (`sb_publishable_…`) do Supabase, nunca a secreta.

## Verificar

```bash
npm run lint       # procura erros comuns no código (oxlint)
npm run typecheck  # confere os tipos do TypeScript
npm test           # roda os testes uma vez (Vitest)
npm run build      # gera a versão de produção em dist/
npm run check      # roda os quatro acima em sequência
```

O GitHub Actions roda os mesmos passos a cada push na `main` e em cada pull request (`.github/workflows/ci.yml`).

## Banco de dados (Supabase local)

Precisa do [Docker Desktop](https://www.docker.com/products/docker-desktop/) aberto.

```bash
npm run db:start   # sobe o Postgres do Supabase e aplica supabase/migrations
npm run test:db    # testes de banco: cadastro, RLS e validações
npm run db:reset   # apaga o banco local e recria só a partir das migrações
npm run db:stop    # desliga
```

Mudança no banco é sempre uma migração nova: `npx supabase migration new nome_curto`. Nunca altere tabelas à mão.

## Servidor (Edge Functions, agendamento e push)

Segredos das funções (`npx supabase secrets set NOME=valor`), nunca no repositório:

| Nome | O que é |
| --- | --- |
| `CRON_SECRET` | Senha que o pg_cron manda para as funções |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Par de chaves do push; a pública também está em `src/push/push.ts` |
| `VAPID_SUBJECT` | Contato exigido pelos serviços de push (`mailto:…`) |

No Vault do banco: `functions_url` (`https://<projeto>.supabase.co/functions/v1`) e `cron_secret` (o mesmo valor de `CRON_SECRET`). Sem eles, os agendamentos não fazem nada.

Publicar as funções: `npx supabase functions deploy moodle-sync` e `npx supabase functions deploy lembretes`.

## Onde está cada coisa

| O quê | Onde |
| --- | --- |
| Decisões aprovadas e pendentes | `docs/decisoes.md` |
| Regras para o Claude trabalhar no projeto | `.claude/skills/` (convenções, design system, dados) |
| Código do app | `src/` |
| Migrações e testes do banco | `supabase/migrations/`, `supabase/tests/` |
| Funções no servidor (Edge Functions) | `supabase/functions/` (lógica compartilhada e testada em `_shared/`) |
| Verificação automática | `.github/workflows/ci.yml` |
