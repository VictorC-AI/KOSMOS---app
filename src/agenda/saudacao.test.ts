import { describe, expect, it } from 'vitest'
import { resumoDoDia, saudacao } from './saudacao.ts'
import type { Entrega } from './tipos.ts'

// São Paulo é UTC-3: 08:00 UTC = 05:00 local.
const SP = 'America/Sao_Paulo'
const as = (horaLocal: string) => new Date(`2026-11-18T${horaLocal}:00-03:00`)

describe('saudacao: viradas de horário', () => {
  it.each([
    ['04:59', 'Boa noite'],
    ['05:00', 'Bom dia'],
    ['11:59', 'Bom dia'],
    ['12:00', 'Boa tarde'],
    ['17:59', 'Boa tarde'],
    ['18:00', 'Boa noite'],
    ['23:59', 'Boa noite'],
    ['00:00', 'Boa noite'],
    ['02:30', 'Boa noite'],
  ])('%s em São Paulo → %s', (hora, esperado) => {
    expect(saudacao(SP, as(hora))).toBe(esperado)
  })

  it('usa o fuso do perfil, não o do aparelho', () => {
    // 10:00 em São Paulo = 14:00 em Lisboa
    expect(saudacao('Europe/Lisbon', as('10:00'))).toBe('Boa tarde')
  })
})

const HOJE = '2026-11-18' // quarta; a semana vai até domingo, 22/11
const entrega = (id: string, due_date: string, done_at: string | null = null): Entrega => ({
  id, kind: 'trabalho', title: id, course: null, due_date, done_at,
})

describe('resumoDoDia', () => {
  it('sem nada cadastrado, convida a adicionar', () => {
    expect(resumoDoDia({ habitos: [], registros: [], entregas: [], compromissosHoje: 0 }, HOJE)).toContain('Que tal adicionar')
  })

  it('exemplo do pedido: hábitos que faltam e entregas da semana', () => {
    expect(
      resumoDoDia(
        {
          habitos: [
            { id: 'a', title: 'academia', per_week: 3, minutes: null },
            { id: 'i', title: 'inglês', per_week: 7, minutes: 30 },
          ],
          registros: [],
          entregas: [entrega('x', '2026-11-19'), entrega('y', '2026-11-22'), entrega('z', '2026-11-30')],
          compromissosHoje: 0,
        },
        HOJE,
      ),
    ).toBe('Hoje: academia e inglês. 2 entregas esta semana, 1 vence amanhã.')
  })

  it('hábito feito hoje ou com a meta da semana batida sai da lista', () => {
    const r = resumoDoDia(
      {
        habitos: [
          { id: 'a', title: 'academia', per_week: 3, minutes: null },
          { id: 'i', title: 'inglês', per_week: 7, minutes: 30 },
          { id: 'l', title: 'leitura', per_week: 1, minutes: null },
        ],
        registros: [
          { habit_id: 'i', day: HOJE },
          { habit_id: 'l', day: '2026-11-16' },
        ],
        entregas: [],
        compromissosHoje: 2,
      },
      HOJE,
    )
    expect(r).toBe('Hoje: academia. 2 compromissos hoje.')
  })

  it('todos os hábitos feitos, entrega hoje e atrasada', () => {
    expect(
      resumoDoDia(
        {
          habitos: [{ id: 'i', title: 'inglês', per_week: 7, minutes: null }],
          registros: [{ habit_id: 'i', day: HOJE }],
          entregas: [entrega('x', HOJE), entrega('y', '2026-11-10'), entrega('ok', HOJE, '2026-11-17T10:00:00Z')],
          compromissosHoje: 0,
        },
        HOJE,
      ),
    ).toBe('Hábitos de hoje em dia ✓. 1 entrega esta semana, 1 vence hoje e 1 atrasada.')
  })

  it('só entregas atrasadas, nenhuma na semana', () => {
    expect(resumoDoDia({ habitos: [], registros: [], entregas: [entrega('y', '2026-11-10')], compromissosHoje: 0 }, HOJE)).toBe('Entregas: 1 atrasada.')
  })
})
