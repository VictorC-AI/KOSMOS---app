// Criptografia do Web Push conferida contra o exemplo oficial (RFC 8291,
// seção 5 e Apêndice A). Mesmos valores do teste da BeaCreative.
import { describe, expect, it } from 'vitest'
import { cifrar, deBase64url, paraBase64url } from './webpush.ts'

const RFC = {
  texto: 'When I grow up, I want to be a watermelon',
  servidor: {
    publica: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    privada: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  },
  aparelho: {
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  },
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  cabecalho: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  cifrado: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
}

describe('webpush', () => {
  it('cifrar() dá exatamente o resultado do exemplo da RFC 8291', async () => {
    const saida = await cifrar(RFC.texto, RFC.aparelho, { servidor: RFC.servidor, salt: deBase64url(RFC.salt) })
    expect(saida.length).toBe(86 + deBase64url(RFC.cifrado).length)
    expect(paraBase64url(saida.slice(0, 86))).toBe(RFC.cabecalho)
    expect(paraBase64url(saida.slice(86))).toBe(RFC.cifrado)
  })

  it('sem chaves de teste, cada envio usa salt e chave novos', async () => {
    const a = await cifrar('oi', RFC.aparelho)
    const b = await cifrar('oi', RFC.aparelho)
    expect(paraBase64url(a.slice(0, 86))).not.toBe(paraBase64url(b.slice(0, 86)))
  })

  it('base64url vai e volta (com e sem preenchimento, com espaços)', () => {
    const bytes = Uint8Array.from({ length: 256 }, (_, i) => i)
    expect(deBase64url(paraBase64url(bytes))).toEqual(bytes)
    expect(paraBase64url(new Uint8Array([0xfb, 0xff]))).toBe('-_8')
    expect(deBase64url(' -_ 8 ')).toEqual(new Uint8Array([0xfb, 0xff]))
  })
})
