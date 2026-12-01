// Saudação e resumo de uma linha da tela Hoje. Funções puras (a memória do navegador entra por parâmetro).
import { diasEntre, inicioDaSemana, somarDias, type Dia } from './datas.ts'
import type { Entrega, Habito, RegistroHabito } from './tipos.ts'

export type Periodo = 'madrugada' | 'manha' | 'tarde' | 'noite'

/** 0h–4h59 madrugada, 5h–11h59 manhã, 12h–17h59 tarde, 18h–23h59 noite, no fuso informado. */
export function periodoDoDia(fuso: string, agora: Date = new Date()): Periodo {
  const hora = Number(new Intl.DateTimeFormat('en-GB', { timeZone: fuso, hour: '2-digit', hourCycle: 'h23' }).format(agora))
  if (hora < 5) return 'madrugada'
  if (hora < 12) return 'manha'
  if (hora < 18) return 'tarde'
  return 'noite'
}

// ---- saudação variada (frases em frases.ts)

export interface Frase {
  texto: string
  periodo?: readonly Periodo[]
  dia?: readonly number[] // 0 = domingo
  entregaHoje?: boolean
  habitosFeitos?: boolean
  diaLivre?: boolean
}

export interface ContextoSaudacao {
  periodo: Periodo
  dia: number // 0 = domingo
  entregaHoje: boolean
  habitosFeitos: boolean
  diaLivre: boolean
}

export function contextoDoDia(
  dados: { habitos: Habito[]; registros: RegistroHabito[]; entregas: Entrega[]; compromissosHoje: number },
  hoje: Dia,
  periodo: Periodo,
): ContextoSaudacao {
  const entregaHoje = dados.entregas.some((e) => !e.done_at && e.due_date === hoje)
  return {
    periodo,
    dia: new Date(`${hoje}T12:00:00Z`).getUTCDay(),
    entregaHoje,
    habitosFeitos: dados.habitos.length > 0 && habitosDeHoje(dados.habitos, dados.registros, hoje).length === 0,
    diaLivre: !entregaHoje && dados.compromissosHoje === 0,
  }
}

const serve = (f: Frase, c: ContextoSaudacao) =>
  (!f.periodo || f.periodo.includes(c.periodo)) &&
  (!f.dia || f.dia.includes(c.dia)) &&
  (f.entregaHoje === undefined || f.entregaHoje === c.entregaHoje) &&
  (f.habitosFeitos === undefined || f.habitosFeitos === c.habitosFeitos) &&
  (f.diaLivre === undefined || f.diaLivre === c.diaLivre)

// 3 = contexto do dia, 2 = dia da semana, 1 = só período
const nivel = (f: Frase) => (f.entregaHoje || f.habitosFeitos || f.diaLivre ? 3 : f.dia ? 2 : 1)

/** As frases mais específicas que servem para o contexto. */
export function frasesPossiveis(frases: readonly Frase[], c: ContextoSaudacao): string[] {
  const servem = frases.filter((f) => serve(f, c))
  const maior = Math.max(0, ...servem.map(nivel))
  return servem.filter((f) => nivel(f) === maior).map((f) => f.texto)
}

/** Sorteia entre as possíveis, evitando `evitar` (a de ontem) quando houver outra opção. */
export function escolherFrase(frases: readonly Frase[], c: ContextoSaudacao, evitar: string | null, sorteio: () => number = Math.random): string {
  const todas = frasesPossiveis(frases, c)
  const opcoes = todas.length > 1 ? todas.filter((t) => t !== evitar) : todas
  return opcoes[Math.floor(sorteio() * opcoes.length)] ?? ''
}

/** Troca {nome}; sem nome, tira também a vírgula ou o espaço junto. */
export function comNome(texto: string, nome: string | null): string {
  if (nome) return texto.replaceAll('{nome}', nome)
  return texto
    .replace(/^\{nome\}, (.)/, (_, l: string) => l.toUpperCase())
    .replace(/,? \{nome\}/g, '')
}

export interface Memoria {
  ler(chave: string): string | null
  gravar(chave: string, valor: string): void
}

const CHAVE_VISITA = 'kosmos.saudacao.visita' // sessionStorage: a desta visita
const CHAVE_DIAS = 'kosmos.saudacao.dias' // localStorage: a de hoje e a do dia anterior

/**
 * A frase da visita: a mesma enquanto a visita durar (troca só se o período do
 * dia mudar, para não dizer "bom dia" à noite) e nunca a mesma do dia anterior.
 */
export function fraseDaVisita(
  frases: readonly Frase[],
  c: ContextoSaudacao,
  hoje: Dia,
  memoria: { sessao: Memoria; local: Memoria },
  sorteio: () => number = Math.random,
): string {
  const ler = <T,>(m: Memoria, chave: string): T | null => {
    try {
      return JSON.parse(m.ler(chave) ?? 'null') as T | null
    } catch {
      return null
    }
  }
  const visita = ler<{ dia: Dia; periodo: Periodo; texto: string }>(memoria.sessao, CHAVE_VISITA)
  if (visita && visita.dia === hoje && visita.periodo === c.periodo && frases.some((f) => f.texto === visita.texto)) return visita.texto

  const dias = ler<{ dia: Dia; texto: string; anterior: string | null }>(memoria.local, CHAVE_DIAS)
  // a frase de ontem: se já falei hoje, é a "anterior" guardada; senão, a última guardada
  const deOntem = dias ? (dias.dia === hoje ? dias.anterior : dias.texto) : null
  const texto = escolherFrase(frases, c, deOntem, sorteio)
  try {
    memoria.sessao.gravar(CHAVE_VISITA, JSON.stringify({ dia: hoje, periodo: c.periodo, texto }))
    memoria.local.gravar(CHAVE_DIAS, JSON.stringify({ dia: hoje, texto, anterior: deOntem }))
  } catch {
    // navegador sem armazenamento (aba anônima, bloqueio): só não lembra
  }
  return texto
}

/** Memória do navegador; sem armazenamento disponível, não lembra nada (e não quebra). */
export function memoriaDoNavegador(): { sessao: Memoria; local: Memoria } {
  const envolver = (obter: () => Storage): Memoria => ({
    ler: (k) => {
      try {
        return obter().getItem(k)
      } catch {
        return null
      }
    },
    gravar: (k, v) => {
      try {
        obter().setItem(k, v)
      } catch {
        // sem armazenamento
      }
    },
  })
  return { sessao: envolver(() => sessionStorage), local: envolver(() => localStorage) }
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
