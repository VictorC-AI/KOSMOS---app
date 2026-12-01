import { describe, expect, it } from 'vitest'
import { escolherCenario, escolherQualidade, type Sinais } from './modo.ts'

const bom: Sinais = { forcado: null, movimentoReduzido: false, economiaDeDados: false, bateriaFraca: false, memoriaGb: 8, nucleos: 8, webgl: true, celular: false }

describe('escolherCenario', () => {
  it('aparelho bom e sem restrições: 3D', () => {
    expect(escolherCenario(bom)).toBe('3d')
  })
  it('movimento reduzido, economia de dados ou bateria fraca: estático', () => {
    expect(escolherCenario({ ...bom, movimentoReduzido: true })).toBe('estatico')
    expect(escolherCenario({ ...bom, economiaDeDados: true })).toBe('estatico')
    expect(escolherCenario({ ...bom, bateriaFraca: true })).toBe('estatico')
  })
  it('aparelho fraco: estático; sinal ausente não conta como fraco', () => {
    expect(escolherCenario({ ...bom, memoriaGb: 2 })).toBe('estatico')
    expect(escolherCenario({ ...bom, nucleos: 2 })).toBe('estatico')
    expect(escolherCenario({ ...bom, memoriaGb: null, nucleos: null })).toBe('3d')
  })
  it('sem WebGL é sempre estático, mesmo forçando 3D', () => {
    expect(escolherCenario({ ...bom, webgl: false, forcado: '3d' })).toBe('estatico')
  })
  it('o parâmetro da URL vence as preferências', () => {
    expect(escolherCenario({ ...bom, movimentoReduzido: true, forcado: '3d' })).toBe('3d')
    expect(escolherCenario({ ...bom, forcado: 'estatico' })).toBe('estatico')
  })
})

describe('escolherQualidade', () => {
  it('PC bom: alta; celular ou aparelho médio: baixa', () => {
    expect(escolherQualidade(bom)).toBe('alta')
    expect(escolherQualidade({ ...bom, celular: true })).toBe('baixa')
    expect(escolherQualidade({ ...bom, nucleos: 4 })).toBe('baixa')
    expect(escolherQualidade({ ...bom, memoriaGb: 4 })).toBe('baixa')
    expect(escolherQualidade({ ...bom, memoriaGb: null, nucleos: null })).toBe('alta')
  })
})
