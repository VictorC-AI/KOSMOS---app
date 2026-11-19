// Lembretes de prazo: quais enviar hoje e o texto. Funções puras.

export type Dia = string

export interface Pendente {
  id: string
  title: string
  course: string | null
  due_date: Dia
}

const DIA_MS = 86_400_000
const dias = (de: Dia, ate: Dia) => Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / DIA_MS)

/**
 * Para cada entrega, no máximo um lembrete por dia: o do menor "dias antes"
 * que já chegou. Os maiores que ficaram para trás (entrega criada perto do
 * prazo) são marcados como enviados junto, para não saírem depois.
 * `enviados` tem as chaves "id:dias" já registradas.
 */
export function lembretesDevidos(
  entregas: Pendente[],
  diasAntes: number[],
  hoje: Dia,
  enviados: Set<string>,
): { entrega: Pendente; faltam: number; marcar: number[] }[] {
  const saida = []
  for (const e of entregas) {
    const faltam = dias(hoje, e.due_date)
    if (faltam < 0) continue
    const chegaram = diasAntes.filter((n) => n >= faltam && !enviados.has(`${e.id}:${n}`))
    if (chegaram.length === 0) continue
    saida.push({ entrega: e, faltam, marcar: chegaram })
  }
  return saida
}

const quando = (n: number) => (n === 0 ? 'vence hoje' : n === 1 ? 'vence amanhã' : `vence em ${n} dias`)

/** Um aviso só, com as entregas agrupadas por disciplina e em ordem de prazo. */
export function textoDosLembretes(itens: { entrega: Pendente; faltam: number }[]): { titulo: string; corpo: string } | null {
  if (itens.length === 0) return null
  const ordenados = [...itens].sort((a, b) => a.faltam - b.faltam || a.entrega.title.localeCompare(b.entrega.title))
  const grupos = new Map<string, string[]>()
  for (const { entrega, faltam } of ordenados) {
    const chave = entrega.course ?? 'Sem disciplina'
    grupos.set(chave, [...(grupos.get(chave) ?? []), `• ${entrega.title}: ${quando(faltam)}`])
  }
  return {
    titulo: itens.length === 1 ? 'Lembrete de entrega' : `${itens.length} entregas chegando`,
    corpo: [...grupos].map(([disciplina, linhas]) => `${disciplina}\n${linhas.join('\n')}`).join('\n'),
  }
}
