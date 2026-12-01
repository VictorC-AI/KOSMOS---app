// Sincronização do Moodle de uma conta: busca o .ics, calcula o que mudou
// (moodle.ts) e grava. Roda na Edge Function com a chave secreta, então
// TODA consulta filtra por user_id explicitamente (o RLS não vale aqui).
// Logs e sync_runs guardam só códigos e quantidades: nunca o link nem o
// conteúdo das atividades.
import type { SupabaseClient } from '@supabase/supabase-js'
import { avisar, type Aviso } from './avisar.ts'
import type { ChavesVapid } from './webpush.ts'
import { agruparPorDisciplina, lerIcs, planejar, type Importada } from './moodle.ts'

const LINK_PERMITIDO = /^https:\/\/([a-z0-9-]+\.)*unicamp\.br\// // a mesma regra de definir_link_moodle
const LIMITE_BYTES = 2_000_000
const TEMPO_LIMITE_MS = 15_000

export type CodigoErro = 'sem_link' | 'link_expirado' | 'moodle_indisponivel' | 'resposta_invalida' | 'interno'

export type Resultado =
  | { ok: true; criadas: number; atualizadas: number; canceladas: number }
  | { ok: false; erro: CodigoErro }

class ErroSync extends Error {
  readonly codigo: CodigoErro
  constructor(codigo: CodigoErro) {
    super(codigo)
    this.codigo = codigo
  }
}

// Supabase devolve { error } em vez de lançar: transforma em exceção.
// Sem erro, .single() sempre traz a linha; por isso o tipo sem null.
function exigir<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}

async function baixar(url: string): Promise<string> {
  if (!LINK_PERMITIDO.test(url)) throw new ErroSync('sem_link')
  let resp: Response
  try {
    // redirect: 'error' impede que o Moodle (ou alguém) desvie para outro endereço
    resp = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(TEMPO_LIMITE_MS) })
  } catch {
    throw new ErroSync('moodle_indisponivel')
  }
  if (resp.status === 401 || resp.status === 403) throw new ErroSync('link_expirado')
  if (!resp.ok) throw new ErroSync('moodle_indisponivel')
  const bytes = await resp.arrayBuffer()
  if (bytes.byteLength > LIMITE_BYTES) throw new ErroSync('resposta_invalida')
  const texto = new TextDecoder().decode(bytes)
  // token vencido costuma devolver a página de login (HTML), não erro HTTP
  if (!texto.includes('BEGIN:VCALENDAR')) throw new ErroSync('link_expirado')
  return texto
}

const MENSAGEM_ERRO: Partial<Record<CodigoErro, Aviso>> = {
  link_expirado: {
    titulo: 'Moodle desconectado',
    corpo: 'O link do calendário do Moodle parou de funcionar. Gere um novo em Moodle > Calendário > Exportar calendário e cole no KOSMOS.',
  },
}

export async function sincronizarUsuario(db: SupabaseClient, userId: string, push?: ChavesVapid, agora: Date = new Date()): Promise<Resultado> {
  const agoraIso = agora.toISOString()
  const execucao = exigir(await db.from('sync_runs').insert({ user_id: userId, source: 'moodle' }).select('id').single())
  const { data: anterior } = await db.from('moodle_feeds').select('last_status').eq('user_id', userId).maybeSingle()

  try {
    const url = exigir(await db.rpc('link_moodle', { p_usuario: userId })) as string | null
    if (!url) throw new ErroSync('sem_link')
    const feed = lerIcs(await baixar(url))

    const perfil = exigir(await db.from('profiles').select('timezone').eq('id', userId).single())
    const fuso: string = perfil.timezone
    const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: fuso }).format(agora)
    const existentes = exigir(
      await db
        .from('assignments')
        .select('id, external_id, title, course, kind, due_date, moodle_due_date, moodle_modified, cancelled_at, hidden_at, user_edited')
        .eq('user_id', userId)
        .eq('source', 'moodle'),
    ) as Importada[]

    const plano = planejar(existentes, feed, fuso, hoje, agoraIso)

    if (plano.inserir.length) {
      exigir(
        await db
          .from('assignments')
          .upsert(plano.inserir.map((i) => ({ ...i, user_id: userId, source: 'moodle' })), {
            onConflict: 'user_id,source,external_id',
            ignoreDuplicates: true, // duas execuções ao mesmo tempo não duplicam
          }),
      )
    }
    for (const a of plano.atualizar) {
      exigir(await db.from('assignments').update(a.campos).eq('id', a.id).eq('user_id', userId))
    }

    const canceladas = plano.atualizar.filter((a) => a.campos.cancelled_at).length
    // Primeira importação: um resumo só, em vez de um "Nova" para cada atividade.
    const avisos =
      existentes.length === 0 && plano.inserir.length > 0
        ? [{ titulo: 'Moodle conectado', corpo: `${plano.inserir.length} atividades importadas para o KOSMOS.` }]
        : agruparPorDisciplina(plano.mudancas)
    await avisar(db, userId, 'moodle', avisos, push, { agora })

    const atualizadas = plano.atualizar.length - canceladas
    exigir(await db.from('moodle_feeds').update({ last_sync_at: agoraIso, last_status: 'ok' }).eq('user_id', userId))
    exigir(
      await db
        .from('sync_runs')
        .update({ finished_at: new Date().toISOString(), status: 'ok', created: plano.inserir.length, updated: atualizadas, cancelled: canceladas })
        .eq('id', execucao.id),
    )
    return { ok: true, criadas: plano.inserir.length, atualizadas, canceladas }
  } catch (e) {
    const codigo: CodigoErro = e instanceof ErroSync ? e.codigo : 'interno'
    if (codigo === 'interno') console.error('moodle-sync interno', userId, e instanceof Error ? e.name : typeof e)
    // avisa uma vez, quando deixa de funcionar (não a cada 2 horas)
    const aviso = anterior?.last_status !== 'erro' ? MENSAGEM_ERRO[codigo] : undefined
    // já estamos tratando um erro: se o aviso também falhar, só registra
    // sempre: link quebrado precisa chegar mesmo com avisos do Moodle desligados
    if (aviso) await avisar(db, userId, 'moodle', [aviso], push, { sempre: true, agora }).catch((e) => console.error('moodle-sync aviso', userId, e instanceof Error ? e.name : typeof e))
    await db.from('moodle_feeds').update({ last_sync_at: agoraIso, last_status: 'erro' }).eq('user_id', userId)
    await db.from('sync_runs').update({ finished_at: new Date().toISOString(), status: 'erro', error: codigo }).eq('id', execucao.id)
    return { ok: false, erro: codigo }
  }
}
