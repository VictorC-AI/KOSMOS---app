// Preferências de aviso: horário silencioso e lembretes de hábito. Funções puras.

export type Dia = string
export type TipoAviso = 'moodle' | 'lembrete' | 'habito'

/** 'HH:MM' ou 'HH:MM:SS' -> minutos desde a meia-noite. */
const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5))

/**
 * Está no horário silencioso? O intervalo pode atravessar a meia-noite
 * (22:00 → 07:00). Início conta como silêncio; o fim, não.
 */
export function emSilencio(agora: string, inicio: string | null, fim: string | null): boolean {
  if (!inicio || !fim) return false
  const [a, i, f] = [minutos(agora), minutos(inicio), minutos(fim)]
  if (i === f) return false
  return i < f ? a >= i && a < f : a >= i || a < f
}

export interface HabitoLembrete {
  id: string
  title: string
  per_week: number
  minutes: number | null
  remind_at: string | null
}

/**
 * Hábitos para lembrar agora: já passou do horário escolhido, ainda não
 * foi feito hoje, a meta da semana não foi batida e o lembrete de hoje
 * ainda não saiu (`enviadosHoje` tem os ids).
 */
export function habitosParaLembrar(
  habitos: HabitoLembrete[],
  feitosNaSemana: { habit_id: string; day: Dia }[],
  hoje: Dia,
  horaAgora: string,
  enviadosHoje: Set<string>,
): HabitoLembrete[] {
  return habitos.filter((h) => {
    if (!h.remind_at || enviadosHoje.has(h.id)) return false
    if (minutos(horaAgora) < minutos(h.remind_at)) return false
    const meus = feitosNaSemana.filter((r) => r.habit_id === h.id)
    return !meus.some((r) => r.day === hoje) && meus.length < h.per_week
  })
}

export function textoDosHabitos(habitos: HabitoLembrete[]): { titulo: string; corpo: string } | null {
  if (habitos.length === 0) return null
  return {
    titulo: habitos.length === 1 ? `Hora de: ${habitos[0]!.title}` : 'Hábitos de hoje',
    corpo: habitos.map((h) => `• ${h.title}${h.minutes ? ` (${h.minutes} min)` : ''}`).join('\n'),
  }
}

/** Dia e hora locais no fuso: { dia: 'AAAA-MM-DD', hora: 'HH:MM' }. */
export function relogio(fuso: string, agora: Date): { dia: Dia; hora: string } {
  const [dia, hora] = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' })
    .format(agora)
    .split(' ') as [string, string]
  return { dia, hora }
}
