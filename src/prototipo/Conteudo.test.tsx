import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Conteudo } from './Conteudo.tsx'
import type { Secao } from './planetas.ts'

const SP = 'America/Sao_Paulo'
const html = (secao: Secao, agora: string) => renderToStaticMarkup(<Conteudo secao={secao} fuso={SP} agora={new Date(agora)} />)

describe('protótipo usa o relógio real', () => {
  it('saudação acompanha a hora do fuso', () => {
    expect(html('hoje', '2026-12-01T08:00:00-03:00')).toContain('Bom dia, Victor')
    expect(html('hoje', '2026-12-01T14:00:00-03:00')).toContain('Boa tarde, Victor')
    expect(html('hoje', '2026-12-01T20:00:00-03:00')).toContain('Boa noite, Victor')
    // 01:30 UTC ainda é 22:30 do dia anterior em São Paulo
    expect(html('hoje', '2026-12-02T01:30:00Z')).toContain('Boa noite, Victor')
  })

  it('semana e "hoje" saem da data de hoje, não de valores fixos', () => {
    const terca = html('calendario', '2026-12-01T10:00:00-03:00')
    expect(terca).toContain('Semana de 30/11 a 6/12')
    expect(terca).toMatch(/aria-current="date"[^>]*>.*?ter.*?<span class="dia-numero">1</)
    const outra = html('calendario', '2027-03-18T10:00:00-03:00') // quinta
    expect(outra).toContain('Semana de 15/3 a 21/3')
    expect(outra).toMatch(/aria-current="date"[^>]*>.*?qui.*?<span class="dia-numero">18</)
  })

  it('prazos são relativos a hoje, sem horário fixo', () => {
    const avisos = html('avisos', '2026-12-01T10:00:00-03:00')
    expect(avisos).toContain('vence amanhã')
    expect(avisos).not.toContain('23:59')
    expect(html('hoje', '2026-12-01T10:00:00-03:00')).not.toContain('23:59')
  })
})
