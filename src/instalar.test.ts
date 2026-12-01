import { describe, expect, it } from 'vitest'
import { situacaoInstalacao } from './instalar.ts'

const nada = { aberto_como_app: false, instalou_agora: false, tem_pedido: false, iphone: false }

describe('situacaoInstalacao', () => {
  it('já instalado (aberto como app ou acabou de instalar): o botão some', () => {
    expect(situacaoInstalacao({ ...nada, aberto_como_app: true, tem_pedido: true })).toBe('instalado')
    expect(situacaoInstalacao({ ...nada, iphone: true, aberto_como_app: true })).toBe('instalado')
    expect(situacaoInstalacao({ ...nada, instalou_agora: true })).toBe('instalado')
  })
  it('Android e PC com Chrome/Edge: usa o pedido do navegador', () => {
    expect(situacaoInstalacao({ ...nada, tem_pedido: true })).toBe('pedido')
  })
  it('iPhone: mostra o passo a passo do Safari', () => {
    expect(situacaoInstalacao({ ...nada, iphone: true })).toBe('iphone')
  })
  it('sem forma de instalar (ex.: Firefox no PC): o botão some', () => {
    expect(situacaoInstalacao(nada)).toBe('indisponivel')
  })
})
