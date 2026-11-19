import { describe, expect, it } from 'vitest'
import { lembretesDevidos, textoDosLembretes, type Pendente } from './lembretes.ts'

const HOJE = '2026-11-18'
const e = (id: string, due_date: string, course: string | null = 'MC102'): Pendente => ({ id, title: `Lista ${id}`, course, due_date })

describe('lembretesDevidos (padrão 3, 1 e 0 dias)', () => {
  const padrao = [3, 1, 0]

  it('avisa a 3 dias, a 1 dia e no dia; nada a 2 dias se o de 3 já saiu', () => {
    expect(lembretesDevidos([e('a', '2026-11-21')], padrao, HOJE, new Set()).map((l) => l.marcar)).toEqual([[3]])
    expect(lembretesDevidos([e('a', '2026-11-20')], padrao, HOJE, new Set(['a:3']))).toEqual([])
    expect(lembretesDevidos([e('a', '2026-11-19')], padrao, HOJE, new Set(['a:3'])).map((l) => l.marcar)).toEqual([[1]])
    expect(lembretesDevidos([e('a', HOJE)], padrao, HOJE, new Set(['a:3', 'a:1'])).map((l) => l.marcar)).toEqual([[0]])
  })

  it('o que já foi enviado não sai de novo', () => {
    expect(lembretesDevidos([e('a', HOJE)], padrao, HOJE, new Set(['a:3', 'a:1', 'a:0']))).toEqual([])
  })

  it('entrega criada a 2 dias do prazo: um lembrete só, e o de 3 dias fica marcado', () => {
    expect(lembretesDevidos([e('a', '2026-11-20')], padrao, HOJE, new Set())).toEqual([
      { entrega: e('a', '2026-11-20'), faltam: 2, marcar: [3] },
    ])
  })

  it('entrega para hoje sem nenhum lembrete: marca os três de uma vez', () => {
    expect(lembretesDevidos([e('a', HOJE)], padrao, HOJE, new Set())[0]?.marcar).toEqual([3, 1, 0])
  })

  it('não lembra de entrega atrasada nem distante', () => {
    expect(lembretesDevidos([e('a', '2026-11-17'), e('b', '2026-11-30')], padrao, HOJE, new Set())).toEqual([])
  })

  it('respeita a configuração do usuário', () => {
    expect(lembretesDevidos([e('a', '2026-11-25')], [7], HOJE, new Set()).map((l) => l.faltam)).toEqual([7])
    expect(lembretesDevidos([e('a', HOJE)], [], HOJE, new Set())).toEqual([])
  })
})

describe('textoDosLembretes', () => {
  it('agrupa por disciplina, em ordem de prazo', () => {
    expect(
      textoDosLembretes([
        { entrega: e('3', '2026-11-21'), faltam: 3 },
        { entrega: e('9', HOJE, 'MA111'), faltam: 0 },
        { entrega: e('4', '2026-11-19'), faltam: 1 },
      ]),
    ).toEqual({
      titulo: '3 entregas chegando',
      corpo: 'MA111\n• Lista 9: vence hoje\nMC102\n• Lista 4: vence amanhã\n• Lista 3: vence em 3 dias',
    })
  })

  it('nada a lembrar: sem aviso', () => {
    expect(textoDosLembretes([])).toBeNull()
  })
})
