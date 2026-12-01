// Lógica da edição, sem tela (testável): leitura dos formulários, texto da
// remoção e mudança otimista nos dados.
import type { Compromisso, Entrega, Habito, RegistroHabito } from './tipos.ts'

const texto = (f: FormData, k: string) => String(f.get(k) ?? '').trim() || null

export const lerEntrega = (f: FormData) => ({
  kind: String(f.get('kind')) as Entrega['kind'],
  title: texto(f, 'title') ?? '',
  course: texto(f, 'course'),
  due_date: String(f.get('due_date')),
})

export function lerCompromisso(f: FormData) {
  const rrule = texto(f, 'rrule') as Compromisso['rrule']
  return {
    title: texto(f, 'title') ?? '',
    start_date: String(f.get('start_date')),
    start_time: String(f.get('start_time')),
    end_time: String(f.get('end_time')),
    rrule,
    repeat_until: rrule ? texto(f, 'repeat_until') : null,
  }
}

export function lerHabito(f: FormData) {
  const minutos = texto(f, 'minutes')
  return {
    title: texto(f, 'title') ?? '',
    per_week: Number(f.get('per_week')),
    minutes: minutos ? Number(minutos) : null,
    remind_at: texto(f, 'remind_at'),
  }
}

export type ItemEditavel =
  | { tipo: 'entrega'; valor: Entrega }
  | { tipo: 'compromisso'; valor: Compromisso }
  | { tipo: 'habito'; valor: Habito }

export const TABELA = { entrega: 'assignments', compromisso: 'events', habito: 'habits' } as const

/** O que muda na tela antes de o banco responder (atualização otimista). */
export type Otimista =
  | { tipo: ItemEditavel['tipo']; id: string; campos: Record<string, unknown> }
  | { tipo: ItemEditavel['tipo']; id: string; remover: true }

export type Executar = (otimista: Otimista, acao: PromiseLike<{ error: { message: string } | null }>) => void

/** Texto da confirmação e do botão de remover, conforme o item. */
export function remocao(item: ItemEditavel): { botao: string; pergunta: string; explica?: string } {
  const nome = `“${item.valor.title}”`
  if (item.tipo === 'entrega' && item.valor.source === 'moodle')
    return {
      botao: 'Ocultar entrega',
      pergunta: `Ocultar ${nome}?`,
      explica: 'Ela veio do Moodle: em vez de apagar, fica oculta e não volta na próxima sincronização.',
    }
  if (item.tipo === 'compromisso' && item.valor.rrule) return { botao: 'Apagar compromisso', pergunta: `Apagar ${nome} e todas as repetições? Não dá para desfazer.` }
  if (item.tipo === 'habito') return { botao: 'Apagar hábito', pergunta: `Apagar ${nome} e o histórico dele? Não dá para desfazer.` }
  return { botao: item.tipo === 'entrega' ? 'Apagar entrega' : 'Apagar compromisso', pergunta: `Apagar ${nome}? Não dá para desfazer.` }
}

/** Aplica a mudança otimista numa lista do mesmo tipo. */
export function aplicarNaLista<T extends { id: string }>(lista: T[], o: Otimista): T[] {
  if ('remover' in o) return lista.filter((x) => x.id !== o.id)
  return lista.map((x) => (x.id === o.id ? { ...x, ...o.campos } : x))
}

export interface Dados {
  habitos: Habito[]
  registros: RegistroHabito[]
  compromissos: Compromisso[]
  entregas: Entrega[]
}

/** Mudança otimista da edição aplicada aos dados da tela. */
export function aplicar(d: Dados, o: Otimista): Dados {
  if (o.tipo === 'entrega') return { ...d, entregas: aplicarNaLista(d.entregas, o) }
  if (o.tipo === 'compromisso') return { ...d, compromissos: aplicarNaLista(d.compromissos, o) }
  const registros = 'remover' in o ? d.registros.filter((r) => r.habit_id !== o.id) : d.registros
  return { ...d, habitos: aplicarNaLista(d.habitos, o), registros }
}
