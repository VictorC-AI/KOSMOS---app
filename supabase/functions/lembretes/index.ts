// Edge Function: lembretes de entrega e de hábito. Só o pg_cron chama (a cada 15 min),
// com o cabeçalho x-cron-secret; verify_jwt = false (config.toml).
import { createClient } from '@supabase/supabase-js'
import { chavesDoAmbiente } from '../_shared/avisar.ts'
import { enviarLembretes } from '../_shared/enviar-lembretes.ts'

const push = chavesDoAmbiente((nome) => Deno.env.get(nome))

Deno.serve(async (req) => {
  const segredo = Deno.env.get('CRON_SECRET')
  if (req.method !== 'POST' || !segredo || req.headers.get('x-cron-secret') !== segredo) {
    return new Response('Não autorizado.', { status: 401 })
  }
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  const { data: perfis, error } = await db.from('profiles').select('id')
  if (error) return new Response('Falha ao listar contas.', { status: 500 })
  let lembradas = 0
  for (const p of perfis ?? []) {
    try {
      lembradas += await enviarLembretes(db, p.id, push)
    } catch (e) {
      // uma conta com problema não impede as outras
      console.error('lembretes', p.id, e instanceof Error ? e.name : typeof e)
    }
  }
  return Response.json({ contas: perfis?.length ?? 0, lembradas })
})
