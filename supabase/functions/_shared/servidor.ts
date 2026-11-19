// Cliente do Supabase com a chave secreta (sb_secret_...), para as Edge
// Functions. Usa SUPABASE_SECRET_KEYS (JSON por nome da chave), injetada
// pelo Supabase, e não a service_role legacy: assim as funções continuam
// funcionando com as chaves legacy desativadas.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/** A chave 'default' ou, se ela não existir (criada com outro nome), a primeira. */
export function chaveSecreta(json: string | undefined): string | undefined {
  try {
    const chaves = JSON.parse(json ?? '{}') as Record<string, string>
    return chaves.default ?? Object.values(chaves)[0]
  } catch {
    return undefined
  }
}

export function clienteServidor(ler: (nome: string) => string | undefined): SupabaseClient {
  const url = ler('SUPABASE_URL')
  const chave = chaveSecreta(ler('SUPABASE_SECRET_KEYS'))
  if (!url || !chave) throw new Error('Faltam SUPABASE_URL ou uma chave em SUPABASE_SECRET_KEYS.')
  return createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } })
}
