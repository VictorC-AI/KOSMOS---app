import { describe, expect, it } from 'vitest'
import { FRASES } from './frases.ts'
import { comNome, contextoDoDia, escolherFrase, fraseDaVisita, frasesPossiveis, type ContextoSaudacao, type Memoria } from './saudacao.ts'

const base: ContextoSaudacao = { periodo: 'manha', dia: 2, entregaHoje: false, habitosFeitos: false, diaLivre: false } // terça
const possiveis = (c: Partial<ContextoSaudacao>) => frasesPossiveis(FRASES, { ...base, ...c })

describe('frases: tom e formato', () => {
  it('toda frase tem {nome} e nenhuma cobra', () => {
    for (const f of FRASES) {
      expect(f.texto).toContain('{nome}')
      expect(f.texto.toLowerCase()).not.toMatch(/precisa|deveria|tem que|atrasad|não esque|cadê|ainda não fez/)
    }
  })
  it('sem nome não sobra vírgula; com nome, entra o nome', () => {
    expect(comNome('Bom dia, {nome}!', null)).toBe('Bom dia!')
    expect(comNome('{nome}, hoje tem entrega. Um pedaço de cada vez.', null)).toBe('Hoje tem entrega. Um pedaço de cada vez.')
    expect(comNome('Oi, {nome}. Fim.', 'Victor')).toBe('Oi, Victor. Fim.')
  })
})

describe('frases: escolha pelo contexto', () => {
  it('período do dia num dia comum', () => {
    expect(possiveis({ periodo: 'manha' }).every((t) => /dia|Começando/.test(t))).toBe(true)
    expect(possiveis({ periodo: 'tarde' }).some((t) => t.startsWith('Boa tarde'))).toBe(true)
    expect(possiveis({ periodo: 'noite' }).some((t) => t.startsWith('Boa noite'))).toBe(true)
    expect(possiveis({ periodo: 'madrugada' }).some((t) => /Madrugada|Ainda por aqui/.test(t))).toBe(true)
  })
  it('dia da semana e fim de semana, mas não de madrugada', () => {
    expect(possiveis({ dia: 1 }).every((t) => t.includes('egunda'))).toBe(true)
    expect(possiveis({ dia: 5 }).every((t) => /Sext/.test(t))).toBe(true)
    expect(possiveis({ dia: 6 }).every((t) => /sábado|fim de semana/.test(t))).toBe(true)
    expect(possiveis({ dia: 0, periodo: 'madrugada' }).some((t) => /Domingo|fim de semana/.test(t))).toBe(false)
  })
  it('contexto do dia vence o resto: entrega hoje, hábitos feitos, dia livre', () => {
    expect(possiveis({ dia: 5, entregaHoje: true }).every((t) => t.includes('entrega'))).toBe(true)
    expect(possiveis({ habitosFeitos: true }).every((t) => /[Hh]ábitos/.test(t))).toBe(true)
    expect(possiveis({ diaLivre: true }).every((t) => /livre|Nada marcado|vazia/.test(t))).toBe(true)
  })
  it('lê o contexto dos dados', () => {
    const hoje = '2026-12-04' // sexta
    const c = contextoDoDia(
      {
        habitos: [{ id: 'h', title: 'Ler', per_week: 3, minutes: null }],
        registros: [{ habit_id: 'h', day: hoje }],
        entregas: [{ id: 'e', kind: 'trabalho', title: 'Lista', course: null, due_date: hoje, done_at: null }],
        compromissosHoje: 0,
      },
      hoje,
      'tarde',
    )
    expect(c).toEqual({ periodo: 'tarde', dia: 5, entregaHoje: true, habitosFeitos: true, diaLivre: false })
  })
  it('evita a frase de ontem quando há outra opção', () => {
    const todas = possiveis({})
    for (let i = 0; i < todas.length; i++) {
      expect(escolherFrase(FRASES, base, todas[0]!, () => i / todas.length)).not.toBe(todas[0])
    }
  })
})

function memoria(): Memoria & { dados: Map<string, string> } {
  const dados = new Map<string, string>()
  return { dados, ler: (k) => dados.get(k) ?? null, gravar: (k, v) => void dados.set(k, v) }
}

describe('frase da visita', () => {
  it('fica a mesma na visita e muda só se o período mudar', () => {
    const m = { sessao: memoria(), local: memoria() }
    const primeira = fraseDaVisita(FRASES, base, '2026-12-01', m, () => 0)
    expect(fraseDaVisita(FRASES, { ...base, habitosFeitos: true }, '2026-12-01', m, () => 0.99)).toBe(primeira)
    expect(fraseDaVisita(FRASES, { ...base, periodo: 'tarde' }, '2026-12-01', m, () => 0)).toMatch(/tarde|Metade/)
  })
  it('numa visita nova no dia seguinte, não repete a de ontem', () => {
    const local = memoria()
    for (let s = 0; s < 1; s += 0.1) {
      const ontem = fraseDaVisita(FRASES, base, '2026-12-01', { sessao: memoria(), local }, () => s)
      const hoje = fraseDaVisita(FRASES, base, '2026-12-02', { sessao: memoria(), local }, () => s)
      expect(hoje).not.toBe(ontem)
      // outra visita no mesmo dia continua evitando a de ontem
      expect(fraseDaVisita(FRASES, base, '2026-12-02', { sessao: memoria(), local }, () => s)).not.toBe(ontem)
      local.dados.clear()
    }
  })
  it('sem armazenamento no navegador, ainda assim saúda', () => {
    const quebrada: Memoria = { ler: () => { throw new Error('bloqueado') }, gravar: () => { throw new Error('bloqueado') } }
    expect(fraseDaVisita(FRASES, base, '2026-12-01', { sessao: quebrada, local: quebrada })).toContain('{nome}')
  })
})
