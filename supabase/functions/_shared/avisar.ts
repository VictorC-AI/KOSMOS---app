// Ponto único para avisar o usuário: grava na caixa de avisos e, se as
// chaves VAPID estiverem configuradas, manda push para os aparelhos dele.
// Falha no push não desfaz o aviso (ele já está na caixa).
import type { SupabaseClient } from '@supabase/supabase-js'
import { enviarPush, type ChavesVapid } from './webpush.ts'

export interface Aviso {
  titulo: string
  corpo: string
}

export async function avisar(
  db: SupabaseClient,
  userId: string,
  kind: 'moodle' | 'lembrete',
  avisos: Aviso[],
  push?: ChavesVapid,
): Promise<void> {
  if (avisos.length === 0) return
  const { data: gravados, error } = await db
    .from('notifications')
    .insert(avisos.map((a) => ({ user_id: userId, kind, title: a.titulo, body: a.corpo })))
    .select('id, title, body')
  if (error) throw new Error(error.message)
  if (!push) return

  try {
    const { data: aparelhos, error: erroAparelhos } = await db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId)
    if (erroAparelhos) throw new Error(erroAparelhos.message)
    for (const ap of aparelhos ?? []) {
      let vivo = true
      for (const n of gravados ?? []) {
        // a tag (id do aviso) faz o app marcar como lido ao tocar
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
