// Calendário próprio: grade do mês, semana e dia, e os itens de cada dia em
// ordem de horário. Funções puras (as datas são texto 'AAAA-MM-DD', ver datas.ts).
import { diasEntre, inicioDaSemana, ocorrenciasEntre, somarDias, type Dia } from './datas.ts'
import { habitosDeHoje } from './saudacao.ts'
import type { Compromisso, Entrega, Habito, RegistroHabito } from './tipos.ts'

export type Tipo = 'entrega' | 'compromisso' | 'habito'
export type Vista = 'mes' | 'semana' | 'dia'
export const TIPOS: readonly Tipo[] = ['entrega', 'compromisso', 'habito']

export interface ItemDoDia {
  chave: string // única no dia
  tipo: Tipo
  id: string // da linha no banco (o hábito, não o registro)
  titulo: string
  hora: string | null // 'HH:MM'; null = vale o dia todo
  fim: string | null
  detalhe: string | null
  feito: boolean
  recorrente: boolean
}

const hhmm = (t: string | null | undefined) => (t ? t.slice(0, 5) : null)

/** Segunda da primeira semana até o domingo da última que tocam o mês do dia. */
export function gradeDoMes(dia: Dia): Dia[][] {
  const primeiro = `${dia.slice(0, 7)}-01`
  const ultimo = somarDias(`${proximoMes(primeiro)}`, -1)
  const semanas: Dia[][] = []
  for (let seg = inicioDaSemana(primeiro); seg <= ultimo; seg = somarDias(seg, 7)) semanas.push(diasDaSemana(seg))
  return semanas
}

export function diasDaSemana(dia: Dia): Dia[] {
  const seg = inicioDaSemana(dia)
  return Array.from({ length: 7 }, (_, i) => somarDias(seg, i))
}

function proximoMes(primeiro: Dia): Dia {
  const [a, m] = primeiro.split('-').map(Number) as [number, number]
  return m === 12 ? `${a + 1}-01-01` : `${a}-${String(m + 1).padStart(2, '0')}-01`
}

/** Avança ou volta uma unidade da vista. No mês, 31/01 + 1 vira 28/02 (ou 29). */
export function mover(dia: Dia, vista: Vista, passo: 1 | -1): Dia {
  if (vista === 'dia') return somarDias(dia, passo)
  if (vista === 'semana') return somarDias(dia, 7 * passo)
  const [a, m, d] = dia.split('-').map(Number) as [number, number, number]
  const alvoMes = m - 1 + passo
  const ano = a + Math.floor(alvoMes / 12)
  const mes = ((alvoMes % 12) + 12) % 12
  const diasNoMes = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, diasNoMes)).padStart(2, '0')}`
}

/** Intervalo a carregar do banco: a grade do mês cobre também a semana e o dia. */
export function intervalo(dia: Dia): { de: Dia; ate: Dia } {
  const g = gradeDoMes(dia)
  return { de: g[0]![0]!, ate: g.at(-1)![6]! }
}

// Por horário (o que vale o dia todo primeiro); no mesmo horário, entrega antes de compromisso antes de hábito.
const ordem = (a: ItemDoDia, b: ItemDoDia) =>
  (a.hora ?? '').localeCompare(b.hora ?? '') || TIPOS.indexOf(a.tipo) - TIPOS.indexOf(b.tipo) || a.titulo.localeCompare(b.titulo, 'pt-BR')

/**
 * Itens de cada dia do intervalo, em ordem de horário (o que vale o dia todo
 * primeiro). Hábitos: nos dias em que foram feitos e, hoje, os que ainda faltam.
 */
export function itensPorDia(
  dados: { compromissos: Compromisso[]; entregas: Entrega[]; habitos: Habito[]; registros: RegistroHabito[] },
  de: Dia,
  ate: Dia,
  hoje: Dia,
  tipos: ReadonlySet<Tipo> = new Set(TIPOS),
): Map<Dia, ItemDoDia[]> {
  const porDia = new Map<Dia, ItemDoDia[]>()
  const por = (dia: Dia, item: ItemDoDia) => porDia.set(dia, [...(porDia.get(dia) ?? []), item])

  if (tipos.has('compromisso'))
    for (const c of dados.compromissos)
      for (const dia of ocorrenciasEntre(c, de, ate))
        por(dia, { chave: `c:${c.id}`, tipo: 'compromisso', id: c.id, titulo: c.title, hora: hhmm(c.start_time), fim: hhmm(c.end_time), detalhe: null, feito: false, recorrente: c.rrule !== null })

  if (tipos.has('entrega'))
    for (const e of dados.entregas) {
      if (e.due_date < de || e.due_date > ate) continue
      const detalhe = [e.kind === 'prova' ? 'Prova' : 'Trabalho', e.course].filter(Boolean).join(', ')
      por(e.due_date, { chave: `e:${e.id}`, tipo: 'entrega', id: e.id, titulo: e.title, hora: null, fim: null, detalhe, feito: e.done_at !== null, recorrente: false })
    }

  if (tipos.has('habito')) {
    const habito = new Map(dados.habitos.map((h) => [h.id, h]))
    for (const r of dados.registros) {
      const h = habito.get(r.habit_id)
      if (!h || r.day < de || r.day > ate) continue
      por(r.day, { chave: `h:${h.id}`, tipo: 'habito', id: h.id, titulo: h.title, hora: hhmm(h.remind_at), fim: null, detalhe: null, feito: true, recorrente: false })
    }
    if (hoje >= de && hoje <= ate) {
      const semana = dados.registros.filter((r) => diasEntre(inicioDaSemana(hoje), r.day) >= 0 && r.day <= hoje)
      for (const h of habitosDeHoje(dados.habitos, semana, hoje))
        por(hoje, { chave: `h:${h.id}`, tipo: 'habito', id: h.id, titulo: h.title, hora: hhmm(h.remind_at), fim: null, detalhe: 'falta hoje', feito: false, recorrente: false })
    }
  }

  for (const [dia, itens] of porDia) porDia.set(dia, itens.sort(ordem))
  return porDia
}

// ---- textos (pt-BR). Meio-dia UTC: o fuso do aparelho não muda o dia.
const data = (d: Dia) => new Date(`${d}T12:00:00Z`)
const fmt = (d: Dia, o: Intl.DateTimeFormatOptions) => data(d).toLocaleDateString('pt-BR', { timeZone: 'UTC', ...o })
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

export const nomeDoDiaCurto = (d: Dia) => fmt(d, { weekday: 'short' }).replace('.', '')
export const nomeDoDiaLongo = (d: Dia) => maiuscula(fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }))

export function tituloDaVista(dia: Dia, vista: Vista): string {
  if (vista === 'mes') return maiuscula(fmt(dia, { month: 'long', year: 'numeric' }))
  if (vista === 'dia') return nomeDoDiaLongo(dia)
  const s = diasDaSemana(dia)
  const dm = (d: Dia) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`
  return `Semana de ${dm(s[0]!)} a ${dm(s[6]!)}`
}

/** "2 entregas, 1 compromisso" — para o leitor de tela e o resumo do dia. */
export function contagem(itens: ItemDoDia[]): string {
  const n = (t: Tipo) => itens.filter((i) => i.tipo === t).length
  const partes = [
    [n('entrega'), 'entrega', 'entregas'],
    [n('compromisso'), 'compromisso', 'compromissos'],
    [n('habito'), 'hábito', 'hábitos'],
  ] as const
  const texto = partes.filter(([q]) => q > 0).map(([q, um, varios]) => `${q} ${q === 1 ? um : varios}`)
  return texto.length ? texto.join(', ') : 'nada marcado'
}
