import { describe, expect, it } from 'vitest'
import { chaveSecreta } from './servidor.ts'

// Valores fictícios: o formato é o de SUPABASE_SECRET_KEYS.
describe('chaveSecreta', () => {
  it('prefere a chave default', () => {
    expect(chaveSecreta('{"outra":"sb_secret_b","default":"sb_secret_a"}')).toBe('sb_secret_a')
  })
  it('sem default, usa a primeira (chave nova criada com outro nome)', () => {
    expect(chaveSecreta('{"kosmos":"sb_secret_c"}')).toBe('sb_secret_c')
  })
  it('ausente ou inválida: nenhuma chave', () => {
    expect(chaveSecreta(undefined)).toBeUndefined()
    expect(chaveSecreta('não é json')).toBeUndefined()
    expect(chaveSecreta('{}')).toBeUndefined()
  })
})
