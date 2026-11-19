// Saudação e resumo de uma linha da tela Hoje. Funções puras.
import { diasEntre, inicioDaSemana, somarDias, type Dia } from './datas.ts'
import type { Entrega, Habito, RegistroHabito } from './tipos.ts'

/** 5h–11h59 bom dia, 12h–17h59 boa tarde, 18h–4h59 boa noite (madrugada inclusa). */
export function saudacao(fuso: string, agora: Date = new Date()): string {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: fuso, hour: '2-digit', hourCycle: 'h23' }).format(agora))
  if (hora >= 5 && hora < 12) return 'Bom dia'
  if (hora >= 12 && hora < 18) return 'Boa tarde'
  return 'Boa noite'
}

const lista = (itens: string[]) => new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' }).format(itens)
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** Hábitos que ainda faltam hoje: o diário não marcado hoje, o semanal que não bateu a meta. */
export function habitosDeHoje(habitos: Habito[], registros: RegistroHabito[], hoje: Dia): Habito[] {
  return habitos.filter((h) => {
    const meus = registros.filter((r) => r.habit_id === h.id)
    return !meus.some((r) => r.day === hoje) && meus.length < h.per_week
  })
}

export function resumoDoDia(
  dados: { habitos: Habito[]; registros: RegistroHabito[]; entregas: Entrega[]; compromissosHoje: number },
  hoje: Dia,
): string {
  const { habitos, registros, entregas, compromissosHoje } = dados
  if (habitos.length === 0 && entregas.length === 0 && compromissosHoje === 0) {
    return 'Dia livre por aqui. Que tal adicionar uma entrega, um compromisso ou um hábito?'
  }
  const frases: string[] = []

  const faltam = habitosDeHoje(habitos, registros, hoje)
  if (faltam.length) frases.push(`Hoje: ${lista(faltam.map((h) => h.title))}.`)
  else if (habitos.length) frases.push('Hábitos de hoje em dia ✓.')

  if (compromissosHoje) frases.push(`${plural(compromissosHoje, 'compromisso', 'compromissos')} hoje.`)

  const domingo = somarDias(inicioDaSemana(hoje), 6)
  const pendentes = entregas.filter((e) => !e.done_at)
  const atrasadas = pendentes.filter((e) => e.due_date < hoje).length
  const naSemana = pendentes.filter((e) => e.due_date >= hoje && e.due_date <= domingo)
  const venceHoje = naSemana.filter((e) => e.due_date === hoje).length
  const venceAmanha = pendentes.filter((e) => diasEntre(hoje, e.due_date) === 1).length

  const detalhes = [
    venceHoje && `${venceHoje} vence${venceHoje > 1 ? 'm' : ''} hoje`,
    venceAmanha && `${venceAmanha} vence${venceAmanha > 1 ? 'm' : ''} amanhã`,
    atrasadas && plural(atrasadas, 'atrasada', 'atrasadas'),
  ].filter(Boolean)
  if (naSemana.length) frases.push(`${plural(naSemana.length, 'entrega', 'entregas')} esta semana${detalhes.length ? `, ${lista(detalhes as string[])}` : ''}.`)
  else if (detalhes.length) frases.push(`Entregas: ${lista(detalhes as string[])}.`)

  return frases.join(' ')
}
