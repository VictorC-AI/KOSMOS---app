// Edge Function: sincroniza o Moodle.
// - pg_cron (a cada 2 h), com o cabeçalho x-cron-secret: todas as contas.
// - App ("Sincronizar agora"), com o login do usuário: só a conta dele,
//   no máximo uma vez a cada 5 minutos.
// verify_jwt = false (config.toml): a chamada do cron não tem login, então
// a autenticação é feita aqui, nos dois casos.
import { createClient } from '@supabase/supabase-js'
import { chavesDoAmbiente } from '../_shared/avisar.ts'
import { sincronizarUsuario } from '../_shared/sincronizar.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const INTERVALO_MANUAL_MS = 5 * 60 * 1000
const push = chavesDoAmbiente((nome) => Deno.env.get(nome))

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS })
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405)

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  const segredoCron = Deno.env.get('CRON_SECRET')
  if (segredoCron && req.headers.get('x-cron-secret') === segredoCron) {
    const { data: feeds, error } = await db.from('moodle_feeds').select('user_id')
    if (error) return json({ erro: 'Falha ao listar contas.' }, 500)
    let ok = 0
    // uma conta por vez: poucas contas, e não sobrecarrega o Moodle
    for (const f of feeds ?? []) if ((await sincronizarUsuario(db, f.user_id, push)).ok) ok++
    return json({ contas: feeds?.length ?? 0, ok })
  }

  const token = req.headers.get('Authorization')?.replace(/^Bearer /, '')
  const { data: login } = token ? await db.auth.getUser(token) : { data: { user: null } }
  if (!login.user) return json({ erro: 'Entre de novo para sincronizar.' }, 401)

  const { data: feed } = await db.from('moodle_feeds').select('last_sync_at').eq('user_id', login.user.id).maybeSingle()
  if (!feed) return json({ erro: 'Conecte o Moodle primeiro.' }, 400)
  if (feed.last_sync_at && Date.now() - new Date(feed.last_sync_at).getTime() < INTERVALO_MANUAL_MS) {
    return json({ erro: 'Sincronizado há poucos minutos. Tente de novo daqui a pouco.' }, 429)
  }
  return json(await sincronizarUsuario(db, login.user.id, push))
})
