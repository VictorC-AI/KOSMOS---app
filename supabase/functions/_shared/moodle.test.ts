import { describe, expect, it } from 'vitest'
import { agruparPorDisciplina, diaDoPrazo, lerIcs, planejar, tipoDaAtividade, type Importada } from './moodle.ts'

// Feed fictício no formato do Moodle 4.5 (linhas com CRLF, uma dobrada).
const ICS = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'BEGIN:VEVENT',
  'UID:101@moodle.exemplo',
  'SUMMARY:Lista 3 de Algoritmos\\, parte A',
  'CATEGORIES:MC102 - Algoritmos',
  'DTSTART:20261120T030000Z',
  'DTEND:20261120T030000Z',
  'LAST-MODIFIED:20261101T120000Z',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:102@moodle.exemplo',
  'SUMMARY:Questionário de',
  '  Cálculo',
  'CATEGORIES:MA111 - Cálculo I',
  'DTSTART:20261125T025900Z',
  'LAST-MODIFIED:20261102T120000Z',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'SUMMARY:Sem UID, ignorado',
  'DTSTART:20261125T025900Z',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n')

describe('lerIcs', () => {
  it('lê UID, título (desdobrado e desescapado), disciplina, início e modificação', () => {
    expect(lerIcs(ICS)).toEqual([
      { uid: '101@moodle.exemplo', titulo: 'Lista 3 de Algoritmos, parte A', disciplina: 'MC102 - Algoritmos', inicio: '2026-11-20T03:00:00Z', modificado: '20261101T120000Z' },
      { uid: '102@moodle.exemplo', titulo: 'Questionário de Cálculo', disciplina: 'MA111 - Cálculo I', inicio: '2026-11-25T02:59:00Z', modificado: '20261102T120000Z' },
    ])
  })
})

describe('diaDoPrazo', () => {
  it('meia-noite em Brasília (03:00 UTC) vale como o dia anterior', () => {
    expect(diaDoPrazo('2026-11-20T03:00:00Z', 'America/Sao_Paulo')).toBe('2026-11-19')
  })
  it('23:59 em Brasília fica no próprio dia', () => {
    expect(diaDoPrazo('2026-11-25T02:59:00Z', 'America/Sao_Paulo')).toBe('2026-11-24')
  })
  it('dia sem horário não passa por fuso', () => {
    expect(diaDoPrazo('2026-11-20', 'Pacific/Kiritimati')).toBe('2026-11-20')
  })
})

it('tipoDaAtividade reconhece questionário/prova', () => {
  expect(tipoDaAtividade('Questionário 2')).toBe('prova')
  expect(tipoDaAtividade('Lista 3')).toBe('trabalho')
})

const FUSO = 'America/Sao_Paulo'
const HOJE = '2026-11-18'
const AGORA = '2026-11-18T12:00:00Z'

function importada(p: Partial<Importada> & Pick<Importada, 'id' | 'external_id'>): Importada {
  return {
    title: 'Lista 3 de Algoritmos, parte A',
    course: 'MC102 - Algoritmos',
    kind: 'trabalho',
    due_date: '2026-11-19',
    moodle_due_date: '2026-11-19',
    moodle_modified: '20261101T120000Z',
    cancelled_at: null,
    hidden_at: null,
    user_edited: [],
    ...p,
  }
}

describe('planejar', () => {
  const feed = lerIcs(ICS)

  it('primeira sincronização: insere tudo e avisa como novas', () => {
    const p = planejar([], feed, FUSO, HOJE, AGORA)
    expect(p.inserir.map((i) => [i.external_id, i.due_date, i.kind])).toEqual([
      ['101@moodle.exemplo', '2026-11-19', 'trabalho'],
      ['102@moodle.exemplo', '2026-11-24', 'prova'],
    ])
    expect(p.mudancas.map((m) => m.tipo)).toEqual(['nova', 'nova'])
    expect(p.atualizar).toEqual([])
  })

  it('rodar de novo com o mesmo feed não muda nada (idempotente)', () => {
    const existentes = [
      importada({ id: 'a', external_id: '101@moodle.exemplo' }),
      importada({ id: 'b', external_id: '102@moodle.exemplo', title: 'Questionário de Cálculo', course: 'MA111 - Cálculo I', kind: 'prova', due_date: '2026-11-24', moodle_due_date: '2026-11-24', moodle_modified: '20261102T120000Z' }),
    ]
    expect(planejar(existentes, feed, FUSO, HOJE, AGORA)).toEqual({ inserir: [], atualizar: [], mudancas: [] })
  })

  it('data alterada no Moodle: atualiza e avisa', () => {
    const existentes = [importada({ id: 'a', external_id: '101@moodle.exemplo', due_date: '2026-11-17', moodle_due_date: '2026-11-17', moodle_modified: 'antigo' })]
    const p = planejar(existentes, feed.slice(0, 1), FUSO, HOJE, AGORA)
    expect(p.atualizar).toEqual([{ id: 'a', campos: { due_date: '2026-11-19', moodle_due_date: '2026-11-19', moodle_modified: '20261101T120000Z' } }])
    expect(p.mudancas).toEqual([{ tipo: 'data_alterada', disciplina: 'MC102 - Algoritmos', titulo: 'Lista 3 de Algoritmos, parte A', dia: '2026-11-19', diaAntigo: '2026-11-17' }])
  })

  it('oculta pelo Victor: atualiza em silêncio, sem avisar data alterada nem cancelamento', () => {
    const oculta = { hidden_at: '2026-11-15T10:00:00Z' }
    const mudou = [importada({ id: 'a', external_id: '101@moodle.exemplo', due_date: '2026-11-17', moodle_due_date: '2026-11-17', moodle_modified: 'antigo', ...oculta })]
    const p = planejar(mudou, feed.slice(0, 1), FUSO, HOJE, AGORA)
    expect(p.atualizar).toHaveLength(1)
    expect(p.mudancas).toEqual([])
    const sumiu = [importada({ id: 'b', external_id: '900@moodle.exemplo', moodle_due_date: '2026-11-22', ...oculta })]
    const q = planejar(sumiu, feed, FUSO, HOJE, AGORA)
    expect(q.atualizar).toEqual([{ id: 'b', campos: { cancelled_at: AGORA } }])
    expect(q.mudancas.filter((m) => m.tipo === 'cancelada')).toEqual([])
  })

  it('o que o Victor editou prevalece, mas a mudança do Moodle ainda é avisada', () => {
    const existentes = [
      importada({ id: 'a', external_id: '101@moodle.exemplo', title: 'Lista 3 (fazer com o grupo)', due_date: '2026-11-15', moodle_due_date: '2026-11-17', moodle_modified: 'antigo', user_edited: ['due_date', 'title'] }),
    ]
    const p = planejar(existentes, feed.slice(0, 1), FUSO, HOJE, AGORA)
    expect(p.atualizar).toEqual([{ id: 'a', campos: { moodle_due_date: '2026-11-19', moodle_modified: '20261101T120000Z' } }])
    expect(p.mudancas[0]?.tipo).toBe('data_alterada')
  })

  it('cancelada: futura e dentro da janela some do feed; a que já passou, não', () => {
    const existentes = [
      importada({ id: 'futura', external_id: '900@moodle.exemplo', title: 'Seminário', moodle_due_date: '2026-11-22' }),
      importada({ id: 'passou', external_id: '901@moodle.exemplo', moodle_due_date: '2026-11-10' }),
      importada({ id: 'alem', external_id: '902@moodle.exemplo', moodle_due_date: '2026-12-30' }),
    ]
    const p = planejar(existentes, feed, FUSO, HOJE, AGORA)
    expect(p.atualizar.filter((a) => a.campos.cancelled_at)).toEqual([{ id: 'futura', campos: { cancelled_at: AGORA } }])
    expect(p.mudancas.filter((m) => m.tipo === 'cancelada').map((m) => m.titulo)).toEqual(['Seminário'])
  })

  it('feed vazio (falha ou fora do semestre) não cancela nada', () => {
    const existentes = [importada({ id: 'a', external_id: '101@moodle.exemplo', moodle_due_date: '2026-11-22' })]
    expect(planejar(existentes, [], FUSO, HOJE, AGORA).atualizar).toEqual([])
  })

  it('cancelada que volta ao feed é reaberta', () => {
    const existentes = [importada({ id: 'a', external_id: '101@moodle.exemplo', cancelled_at: '2026-11-10T00:00:00Z' })]
    const p = planejar(existentes, feed.slice(0, 1), FUSO, HOJE, AGORA)
    expect(p.atualizar).toEqual([{ id: 'a', campos: { cancelled_at: null } }])
    expect(p.mudancas[0]?.tipo).toBe('nova')
  })
})

it('agruparPorDisciplina: um aviso por disciplina', () => {
  const avisos = agruparPorDisciplina([
    { tipo: 'nova', disciplina: 'MC102', titulo: 'Lista 4', dia: '2026-11-30' },
    { tipo: 'cancelada', disciplina: 'MA111', titulo: 'Seminário', dia: '2026-11-22' },
    { tipo: 'data_alterada', disciplina: 'MC102', titulo: 'Lista 3', dia: '2026-11-19', diaAntigo: '2026-11-17' },
  ])
  expect(avisos).toEqual([
    { titulo: 'MC102', corpo: 'Nova: Lista 4 (30/11)\nData alterada: Lista 3 (17/11 → 19/11)' },
    { titulo: 'MA111', corpo: 'Cancelada: Seminário' },
  ])
})
