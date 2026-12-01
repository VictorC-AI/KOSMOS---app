// Lembretes de uma conta (pg_cron a cada 15 minutos). Chave secreta: toda
// consulta filtra por user_id.
// - Entregas: na primeira execução depois das 7h locais.
// - Hábitos: a partir do horário escolhido em cada hábito.
// Tipo desligado não gera lembrete. Durante o horário silencioso os
// lembretes esperam: como nada foi reservado, saem quando o silêncio acaba.
import type { SupabaseClient } from '@supabase/supabase-js'
import { avisar, lerPreferencias, silencioAgora } from './avisar.ts'
import { lembretesDevidos, textoDosLembretes, type Pendente } from './lembretes.ts'
import { habitosParaLembrar, relogio, textoDosHabitos, type HabitoLembrete } from './preferencias.ts'
import type { ChavesVapid } from './webpush.ts'

const HORA_MINIMA = 7

function exigir<T>(r: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(r.error.message)
  return r.data as NonNullable<T>
}

const segundaDaSemana = (dia: string) => {
  const d = new Date(`${dia}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

/** Lembretes de entrega e de hábito. Devolve quantos itens foram lembrados. */
export async function enviarLembretes(db: SupabaseClient, userId: string, push?: ChavesVapid, agora: Date = new Date()): Promise<number> {
  const prefs = await lerPreferencias(db, userId)
  if (silencioAgora(prefs, agora)) return 0
  const { dia: hoje, hora } = relogio(prefs.timezone, agora)
  let total = 0
  if (!prefs.notify_off.includes('lembrete') && Number(hora.slice(0, 2)) >= HORA_MINIMA) {
    total += await lembrarEntregas(db, userId, hoje, push, agora)
  }
  if (!prefs.notify_off.includes('habito')) total += await lembrarHabitos(db, userId, hoje, hora, push, agora)
  return total
}

async function lembrarEntregas(db: SupabaseClient, userId: string, hoje: string, push: ChavesVapid | undefined, agora: Date): Promise<number> {
  const perfil = exigir(await db.from('profiles').select('reminder_days').eq('id', userId).single())
  const diasAntes: number[] = perfil.reminder_days
  if (diasAntes.length === 0) return 0

  const limite = new Date(Date.parse(`${hoje}T00:00:00Z`) + Math.max(...diasAntes) * 86_400_000).toISOString().slice(0, 10)
  const pendentes = exigir(
    await db
      .from('assignments')
      .select('id, title, course, due_date')
      .eq('user_id', userId)
      .is('done_at', null)
      .is('cancelled_at', null)
      .is('hidden_at', null)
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
  await avisar(db, userId, 'lembrete', [texto], push, { agora })
  return meus.size
}

async function lembrarHabitos(db: SupabaseClient, userId: string, hoje: string, hora: string, push: ChavesVapid | undefined, agora: Date): Promise<number> {
  const habitos = exigir(
    await db
      .from('habits')
      .select('id, title, per_week, minutes, remind_at')
      .eq('user_id', userId)
      .eq('archived', false)
      .not('remind_at', 'is', null),
  ) as HabitoLembrete[]
  if (habitos.length === 0) return 0

  const ids = habitos.map((h) => h.id)
  const feitos = exigir(await db.from('habit_logs').select('habit_id, day').eq('user_id', userId).gte('day', segundaDaSemana(hoje)))
  const enviados = exigir(await db.from('habit_reminders_sent').select('habit_id').in('habit_id', ids).eq('day', hoje))
  const devidos = habitosParaLembrar(habitos, feitos, hoje, hora, new Set(enviados.map((e) => e.habit_id)))
  if (devidos.length === 0) return 0

  const reservados = exigir(
    await db
      .from('habit_reminders_sent')
      .upsert(devidos.map((h) => ({ habit_id: h.id, day: hoje })), { onConflict: 'habit_id,day', ignoreDuplicates: true })
      .select('habit_id'),
  )
  const meus = new Set(reservados.map((r) => r.habit_id))
  const texto = textoDosHabitos(devidos.filter((h) => meus.has(h.id)))
  if (!texto) return 0
  await avisar(db, userId, 'habito', [texto], push, { agora })
  return meus.size
}
