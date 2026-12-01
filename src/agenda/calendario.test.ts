import { describe, expect, it } from 'vitest'
import { contagem, gradeDoMes, intervalo, itensPorDia, mover, tituloDaVista, type Tipo } from './calendario.ts'
import type { Compromisso, Entrega, Habito } from './tipos.ts'

const compromisso = (p: Partial<Compromisso>): Compromisso => ({
  id: 'c', title: 'Aula', start_date: '2026-12-01', start_time: '19:00:00', end_time: '21:00:00', timezone: 'America/Sao_Paulo', rrule: null, repeat_until: null, ...p,
})
const entrega = (p: Partial<Entrega>): Entrega => ({ id: 'e', kind: 'trabalho', title: 'Lista', course: null, due_date: '2026-12-01', done_at: null, ...p })
const habito = (p: Partial<Habito>): Habito => ({ id: 'h', title: 'Corrida', per_week: 3, minutes: null, remind_at: null, ...p })

describe('grade e navegação', () => {
  it('dezembro/2026: de segunda 30/11 a domingo 3/1, cinco semanas', () => {
    const g = gradeDoMes('2026-12-15')
    expect(g).toHaveLength(5)
    expect([g[0]![0], g.at(-1)![6]]).toEqual(['2026-11-30', '2027-01-03'])
    expect(intervalo('2026-12-15')).toEqual({ de: '2026-11-30', ate: '2027-01-03' })
  })
  it('mês que começa na segunda não ganha semana vazia antes (fev/2027)', () => {
    expect(gradeDoMes('2027-02-10')[0]![0]).toBe('2027-02-01')
  })
  it('mover: dia, semana e mês (31/1 + 1 mês = último dia de fevereiro; dezembro vira janeiro)', () => {
    expect(mover('2026-12-31', 'dia', 1)).toBe('2027-01-01')
    expect(mover('2026-12-01', 'semana', -1)).toBe('2026-11-24')
    expect(mover('2027-01-31', 'mes', 1)).toBe('2027-02-28')
    expect(mover('2028-01-31', 'mes', 1)).toBe('2028-02-29')
    expect(mover('2026-12-15', 'mes', 1)).toBe('2027-01-15')
    expect(mover('2027-01-15', 'mes', -1)).toBe('2026-12-15')
  })
  it('títulos das vistas', () => {
    expect(tituloDaVista('2026-12-01', 'mes')).toBe('Dezembro de 2026')
    expect(tituloDaVista('2026-12-01', 'semana')).toBe('Semana de 30/11 a 6/12')
    expect(tituloDaVista('2026-12-01', 'dia')).toBe('Terça-feira, 1 de dezembro')
  })
})

describe('itensPorDia', () => {
  const dados = {
    compromissos: [
      compromisso({ id: 'aula', title: 'Aula', rrule: 'FREQ=WEEKLY', start_date: '2026-11-17' }),
      compromisso({ id: 'dent', title: 'Dentista', start_time: '08:30:00', end_time: '09:00:00' }),
    ],
    entregas: [entrega({ id: 'l4', title: 'Lista 4', course: 'MC102' }), entrega({ id: 'p', title: 'Prova', kind: 'prova', due_date: '2026-12-03', done_at: '2026-12-02T10:00:00Z' })],
    habitos: [habito({ id: 'corr', remind_at: '07:00:00' }), habito({ id: 'ler', title: 'Ler', per_week: 7 })],
    registros: [{ habit_id: 'corr', day: '2026-11-30' }],
  }
  const dias = itensPorDia(dados, '2026-11-30', '2026-12-06', '2026-12-01')

  it('o dia em ordem de horário: dia todo primeiro (entrega antes de hábito), depois por hora', () => {
    expect(dias.get('2026-12-01')!.map((i) => [i.hora, i.titulo])).toEqual([
      [null, 'Lista 4'],
      [null, 'Ler'],
      ['07:00', 'Corrida'],
      ['08:30', 'Dentista'],
      ['19:00', 'Aula'],
    ])
  })
  it('repetição aparece em cada ocorrência; entrega feita vem marcada', () => {
    expect(dias.get('2026-12-08')).toBeUndefined() // fora do intervalo
    expect(itensPorDia(dados, '2026-12-08', '2026-12-08', '2026-12-01').get('2026-12-08')?.[0]?.recorrente).toBe(true)
    expect(dias.get('2026-12-03')!.find((i) => i.id === 'p')).toMatchObject({ feito: true, detalhe: 'Prova' })
  })
  it('hábito: feito no dia do registro; hoje, só os que faltam', () => {
    expect(dias.get('2026-11-30')!.map((i) => [i.id, i.feito])).toEqual([['corr', true]])
    expect(dias.get('2026-12-01')!.filter((i) => i.tipo === 'habito').map((i) => [i.id, i.feito])).toEqual([
      ['ler', false],
      ['corr', false],
    ])
    expect(dias.get('2026-12-02')?.some((i) => i.tipo === 'habito')).toBeFalsy() // futuro: não aparece
  })
  it('filtro por tipo', () => {
    const so = (t: Tipo) => [...itensPorDia(dados, '2026-11-30', '2026-12-06', '2026-12-01', new Set([t])).values()].flat()
    expect(so('entrega').every((i) => i.tipo === 'entrega')).toBe(true)
    expect(new Set(so('compromisso').map((i) => i.id))).toEqual(new Set(['aula', 'dent']))
  })
  it('contagem para o leitor de tela', () => {
    expect(contagem(dias.get('2026-12-01')!)).toBe('1 entrega, 2 compromissos, 2 hábitos')
    expect(contagem([])).toBe('nada marcado')
  })
})
