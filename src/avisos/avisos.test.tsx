import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ListaAvisos, type Aviso } from './Avisos.tsx'
import { mensagemDaSincronizacao } from './mensagens.ts'

describe('mensagemDaSincronizacao', () => {
  it('resume o que mudou, no singular e no plural', () => {
    expect(mensagemDaSincronizacao({ ok: true, criadas: 1, atualizadas: 2, canceladas: 0 })).toEqual({
      texto: 'Sincronizado: 1 nova, 2 atualizadas.',
      ok: true,
    })
    expect(mensagemDaSincronizacao({ ok: true, criadas: 0, atualizadas: 0, canceladas: 0 }).texto).toBe('Sincronizado: nada mudou no Moodle.')
  })

  it('erro conhecido explica o que fazer; desconhecido não mostra código', () => {
    expect(mensagemDaSincronizacao({ ok: false, erro: 'link_expirado' }).texto).toContain('Gere um novo')
    expect(mensagemDaSincronizacao({ ok: false, erro: 'interno' }).texto).not.toContain('interno')
  })
})

describe('ListaAvisos', () => {
  const aviso = (id: string, lido: boolean): Aviso => ({
    id,
    kind: 'moodle',
    title: 'MC102',
    body: 'Nova: Lista 4 (30/11)\nCancelada: Seminário',
    created_at: '2026-11-18T15:00:00Z',
    read_at: lido ? '2026-11-18T16:00:00Z' : null,
  })

  it('vazia convida a esperar', () => {
    expect(renderToStaticMarkup(<ListaAvisos avisos={[]} marcarLidos={() => {}} />)).toContain('Nenhum aviso')
  })

  it('destaca os não lidos e conta no botão', () => {
    const html = renderToStaticMarkup(<ListaAvisos avisos={[aviso('a', false), aviso('b', false), aviso('c', true)]} marcarLidos={() => {}} />)
    expect(html.match(/>novo</g)).toHaveLength(2)
    expect(html).toContain('Marcar os 2 não lidos como lidos')
  })

  it('tudo lido: sem botão', () => {
    expect(renderToStaticMarkup(<ListaAvisos avisos={[aviso('c', true)]} marcarLidos={() => {}} />)).not.toContain('Marcar')
  })
})
