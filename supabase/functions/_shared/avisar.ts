// Ponto único para avisar o usuário: grava na caixa de avisos.
import type { SupabaseClient } from '@supabase/supabase-js'

export interface Aviso {
  titulo: string
  corpo: string
}

export async function avisar(db: SupabaseClient, userId: string, kind: 'moodle' | 'lembrete', avisos: Aviso[]): Promise<void> {
  if (avisos.length === 0) return
  const { error } = await db
    .from('notifications')
    .insert(avisos.map((a) => ({ user_id: userId, kind, title: a.titulo, body: a.corpo })))
  if (error) throw new Error(error.message)
}
