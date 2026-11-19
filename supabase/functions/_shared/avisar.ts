// Ponto único para avisar o usuário, respeitando as preferências dele:
// - tipo desligado (notify_off): não gera aviso nenhum, salvo `sempre`
//   (ex.: "Moodle desconectado", que não pode passar despercebido);
// - horário silencioso: grava na caixa, mas não manda para o celular.
// Falha no push não desfaz o aviso (ele já está na caixa).
import type { SupabaseClient } from '@supabase/supabase-js'
import { emSilencio, relogio, type TipoAviso } from './preferencias.ts'
import { enviarPush, type ChavesVapid } from './webpush.ts'

export interface Aviso {
  titulo: string
  corpo: string
}

export interface Preferencias {
  timezone: string
  quiet_start: string | null
  quiet_end: string | null
  notify_off: TipoAviso[]
}

export async function lerPreferencias(db: SupabaseClient, userId: string): Promise<Preferencias> {
  const { data, error } = await db.from('profiles').select('timezone, quiet_start, quiet_end, notify_off').eq('id', userId).single()
  if (error) throw new Error(error.message)
  return data as Preferencias
}

export const silencioAgora = (p: Preferencias, agora: Date) => emSilencio(relogio(p.timezone, agora).hora, p.quiet_start, p.quiet_end)

export async function avisar(
  db: SupabaseClient,
  userId: string,
  kind: TipoAviso,
  avisos: Aviso[],
  push?: ChavesVapid,
  opcoes: { sempre?: boolean; agora?: Date } = {},
): Promise<void> {
  if (avisos.length === 0) return
  const prefs = await lerPreferencias(db, userId)
  if (!opcoes.sempre && prefs.notify_off.includes(kind)) return

  const { data: gravados, error } = await db
    .from('notifications')
    .insert(avisos.map((a) => ({ user_id: userId, kind, title: a.titulo, body: a.corpo })))
    .select('id, title, body')
  if (error) throw new Error(error.message)
  if (!push || silencioAgora(prefs, opcoes.agora ?? new Date())) return

  try {
    const { data: aparelhos, error: erroAparelhos } = await db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId)
    if (erroAparelhos) throw new Error(erroAparelhos.message)
    for (const ap of aparelhos ?? []) {
      let vivo = true
      for (const n of gravados ?? []) {
        // a tag (id do aviso) evita notificação repetida no aparelho
        const status = await enviarPush(push, ap, { titulo: n.title, corpo: n.body, url: './?tela=avisos', tag: n.id })
        if (status === 404 || status === 410) {
          vivo = false
          await db.from('push_subscriptions').delete().eq('id', ap.id).eq('user_id', userId)
          break
        }
        if (status < 200 || status >= 300) console.error('push', ap.id, status)
      }
      if (vivo) await db.from('push_subscriptions').update({ used_at: new Date().toISOString() }).eq('id', ap.id)
    }
  } catch (e) {
    console.error('push', userId, e instanceof Error ? e.name : typeof e)
  }
}

/** Chaves do push a partir das variáveis de ambiente; sem elas, só a caixa de avisos. */
export function chavesDoAmbiente(ler: (nome: string) => string | undefined): ChavesVapid | undefined {
  const publica = ler('VAPID_PUBLIC_KEY')
  const privada = ler('VAPID_PRIVATE_KEY')
  if (!publica || !privada) return undefined
  return { publica, privada, contato: ler('VAPID_SUBJECT') ?? 'mailto:kosmos@example.invalid' }
}
