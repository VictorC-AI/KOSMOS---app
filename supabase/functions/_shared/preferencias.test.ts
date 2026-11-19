import { describe, expect, it } from 'vitest'
import { emSilencio, habitosParaLembrar, relogio, textoDosHabitos, type HabitoLembrete } from './preferencias.ts'

describe('emSilencio', () => {
  it('intervalo que atravessa a meia-noite (22:00 → 07:00)', () => {
    expect(emSilencio('21:59', '22:00', '07:00')).toBe(false)
    expect(emSilencio('22:00', '22:00', '07:00')).toBe(true)
    expect(emSilencio('03:00', '22:00', '07:00')).toBe(true)
    expect(emSilencio('06:59', '22:00', '07:00')).toBe(true)
    expect(emSilencio('07:00', '22:00', '07:00')).toBe(false)
  })

  it('intervalo no mesmo dia (13:00 → 14:00)', () => {
    expect(emSilencio('12:59', '13:00:00', '14:00:00')).toBe(false)
    expect(emSilencio('13:30', '13:00:00', '14:00:00')).toBe(true)
    expect(emSilencio('14:00', '13:00:00', '14:00:00')).toBe(false)
  })

  it('sem horário definido, ou início igual ao fim: nunca silencia', () => {
    expect(emSilencio('03:00', null, null)).toBe(false)
    expect(emSilencio('03:00', '22:00', '22:00')).toBe(false)
  })
})

const HOJE = '2026-11-18'
const h = (id: string, p: Partial<HabitoLembrete> = {}): HabitoLembrete => ({
  id, title: id, per_week: 7, minutes: null, remind_at: '19:00:00', ...p,
})

describe('habitosParaLembrar', () => {
  it('só depois do horário escolhido', () => {
    expect(habitosParaLembrar([h('ingles')], [], HOJE, '18:59', new Set())).toEqual([])
    expect(habitosParaLembrar([h('ingles')], [], HOJE, '19:00', new Set()).map((x) => x.id)).toEqual(['ingles'])
  })

  it('uma vez por dia', () => {
    expect(habitosParaLembrar([h('ingles')], [], HOJE, '20:00', new Set(['ingles']))).toEqual([])
  })

  it('não lembra o que já foi feito hoje, nem a meta semanal batida, nem hábito sem horário', () => {
    const habitos = [h('feito'), h('meta', { per_week: 2 }), h('semhora', { remind_at: null }), h('falta', { per_week: 3 })]
    const registros = [
      { habit_id: 'feito', day: HOJE },
      { habit_id: 'meta', day: '2026-11-16' },
      { habit_id: 'meta', day: '2026-11-17' },
      { habit_id: 'falta', day: '2026-11-16' },
    ]
    expect(habitosParaLembrar(habitos, registros, HOJE, '21:00', new Set()).map((x) => x.id)).toEqual(['falta'])
  })
})

it('textoDosHabitos: um hábito no título, vários em lista', () => {
  expect(textoDosHabitos([h('Inglês', { minutes: 30 })])).toEqual({ titulo: 'Hora de: Inglês', corpo: '• Inglês (30 min)' })
  expect(textoDosHabitos([h('Inglês'), h('Leitura')])?.titulo).toBe('Hábitos de hoje')
  expect(textoDosHabitos([])).toBeNull()
})

it('relogio: dia e hora locais no fuso', () => {
  expect(relogio('America/Sao_Paulo', new Date('2026-11-19T02:30:00Z'))).toEqual({ dia: '2026-11-18', hora: '23:30' })
})
