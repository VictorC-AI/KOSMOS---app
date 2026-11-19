// Lembretes de uma conta: roda de hora em hora (pg_cron) e envia na
// primeira execução depois das 7h no fuso do usuário. Service_role: toda
// consulta filtra por user_id.
import type { SupabaseClient } from '@supabase/supabase-js'
import { avisar } from './avisar.ts'
import type { ChavesVapid } from './webpush.ts'
import { lembretesDevidos, textoDosLembretes, type Pendente } from './lembretes.ts'

const HORA_MINIMA = 7

function exigir<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}

/** Devolve quantas entregas foram lembradas. */
export async function enviarLembretes(db: SupabaseClient, userId: string, push?: ChavesVapid, agora: Date = new Date()): Promise<number> {
  const perfil = exigir(await db.from('profiles').select('timezone, reminder_days').eq('id', userId).single())
  const diasAntes: number[] = perfil.reminder_days
  if (diasAntes.length === 0) return 0

  const [hoje, hora] = new Intl.DateTimeFormat('sv-SE', { timeZone: perfil.timezone, dateStyle: 'short', timeStyle: 'short' })
    .format(agora)
    .split(' ') as [string, string]
  if (Number(hora.slice(0, 2)) < HORA_MINIMA) return 0

  const limite = new Date(Date.parse(`${hoje}T00:00:00Z`) + Math.max(...diasAntes) * 86_400_000).toISOString().slice(0, 10)
  const pendentes = exigir(
    await db
      .from('assignments')
      .select('id, title, course, due_date')
      .eq('user_id', userId)
      .is('done_at', null)
      .is('cancelled_at', null)
      .gte('due_date', hoje)
      .lte('due_date', limite),
  ) as Pendente[]
  if (pendentes.length === 0) return 0

  const ja = exigir(await db.from('reminders_sent').select('assignment_id, days_before').in('assignment_id', pendentes.map((p) => p.id)))
  const devidos = lembretesDevidos(pendentes, diasAntes, hoje, new Set(ja.map((r) => `${r.assignment_id}:${r.days_before}`)))
  if (devidos.length === 0) return 0

  // Reserva antes de enviar: se outra execução reservou primeiro, a linha
  // não volta (on conflict do nothing) e esta entrega fica de fora.
  const reservados = exigir(
    await db
      .from('reminders_sent')
      .upsert(
        devidos.flatMap((d) => d.marcar.map((n) => ({ assignment_id: d.entrega.id, days_before: n }))),
        { onConflict: 'assignment_id,days_before', ignoreDuplicates: true },
      )
      .select('assignment_id'),
  )
  const meus = new Set(reservados.map((r) => r.assignment_id))
  const texto = textoDosLembretes(devidos.filter((d) => meus.has(d.entrega.id)))
  if (!texto) return 0
  await avisar(db, userId, 'lembrete', [texto], push)
  return meus.size
}
