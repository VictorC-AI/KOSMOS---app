import { createClient } from '@supabase/supabase-js'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Editar } from './Editar.tsx'
import { aplicar, lerCompromisso, lerEntrega, remocao, type Dados, type ItemEditavel } from './edicao.ts'
import type { Compromisso, Entrega, Habito } from './tipos.ts'

const entrega = (p: Partial<Entrega> = {}): Entrega => ({ id: 'e1', kind: 'trabalho', title: 'Lista 4', course: 'MC102', due_date: '2026-12-01', done_at: null, source: 'manual', ...p })
const compromisso = (p: Partial<Compromisso> = {}): Compromisso => ({
  id: 'c1', title: 'Aula', start_date: '2026-12-01', start_time: '19:00:00', end_time: '21:00:00', timezone: 'America/Sao_Paulo', rrule: null, repeat_until: null, ...p,
})
const habito: Habito = { id: 'h1', title: 'Corrida', per_week: 3, minutes: 30, remind_at: '07:00:00' }

describe('remocao: o que o botão diz e o que pergunta', () => {
  it('entrega do Moodle se oculta, com o motivo', () => {
    const r = remocao({ tipo: 'entrega', valor: entrega({ source: 'moodle' }) })
    expect(r.botao).toBe('Ocultar entrega')
    expect(r.explica).toContain('não volta na próxima sincronização')
  })
  it('manual, repetido e hábito se apagam, avisando o que vai junto', () => {
    expect(remocao({ tipo: 'entrega', valor: entrega() }).pergunta).toBe('Apagar “Lista 4”? Não dá para desfazer.')
    expect(remocao({ tipo: 'compromisso', valor: compromisso({ rrule: 'FREQ=WEEKLY' }) }).pergunta).toContain('todas as repetições')
    expect(remocao({ tipo: 'habito', valor: habito }).pergunta).toContain('o histórico dele')
  })
})

describe('aplicar: a tela muda antes do banco responder', () => {
  const dados: Dados = {
    habitos: [habito],
    registros: [{ habit_id: 'h1', day: '2026-12-01' }],
    compromissos: [compromisso()],
    entregas: [entrega(), entrega({ id: 'e2', title: 'Outra' })],
  }
  it('editar troca só os campos do item', () => {
    const d = aplicar(dados, { tipo: 'entrega', id: 'e1', campos: { title: 'Lista 4 (grupo)' } })
    expect(d.entregas.map((e) => e.title)).toEqual(['Lista 4 (grupo)', 'Outra'])
    expect(d.entregas[0]?.course).toBe('MC102')
  })
  it('apagar ou ocultar tira da lista; hábito leva os registros junto', () => {
    expect(aplicar(dados, { tipo: 'entrega', id: 'e1', remover: true }).entregas.map((e) => e.id)).toEqual(['e2'])
    const d = aplicar(dados, { tipo: 'habito', id: 'h1', remover: true })
    expect([d.habitos, d.registros]).toEqual([[], []])
    expect(aplicar(dados, { tipo: 'compromisso', id: 'c1', remover: true }).compromissos).toEqual([])
  })
})

describe('leitura dos formulários', () => {
  const form = (campos: Record<string, string>) => {
    const f = new FormData()
    for (const [k, v] of Object.entries(campos)) f.set(k, v)
    return f
  }
  it('campos vazios viram null e espaços somem', () => {
    expect(lerEntrega(form({ kind: 'prova', title: '  Cálculo  ', course: ' ', due_date: '2026-12-03' }))).toEqual({
      kind: 'prova', title: 'Cálculo', course: null, due_date: '2026-12-03',
    })
  })
  it('sem repetição, o "até" é ignorado', () => {
    const c = lerCompromisso(form({ title: 'Aula', start_date: '2026-12-01', start_time: '19:00', end_time: '21:00', rrule: '', repeat_until: '2026-12-31' }))
    expect([c.rrule, c.repeat_until]).toEqual([null, null])
  })
})

describe('janela de edição', () => {
  const supabase = createClient('http://localhost', 'chave-de-teste')
  const desenhar = (item: ItemEditavel) =>
    renderToStaticMarkup(<Editar supabase={supabase} hoje="2026-12-01" item={item} executar={() => {}} aoFechar={() => {}} />)
  it('abre com os valores atuais preenchidos', () => {
    const html = desenhar({ tipo: 'compromisso', valor: compromisso({ rrule: 'FREQ=WEEKLY' }) })
    expect(html).toContain('Editar compromisso')
    expect(html).toContain('value="Aula"')
    expect(html).toContain('value="19:00"')
    expect(html).toMatch(/<option value="FREQ=WEEKLY" selected="">/)
  })
  it('entrega do Moodle oferece ocultar, não apagar', () => {
    const html = desenhar({ tipo: 'entrega', valor: entrega({ source: 'moodle' }) })
    expect(html).toContain('Ocultar entrega')
    expect(html).not.toContain('Apagar entrega')
  })
})
