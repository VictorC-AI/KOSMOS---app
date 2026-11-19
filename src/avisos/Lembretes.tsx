import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'

const OPCOES = [14, 7, 5, 3, 2, 1, 0]
const MAXIMO = 5 // o banco aceita até 5 lembretes
const rotulo = (n: number) => (n === 0 ? 'No dia' : n === 1 ? '1 dia antes' : `${n} dias antes`)

export default function Lembretes({ supabase }: { supabase: SupabaseClient }) {
  const [dias, setDias] = useState<number[] | null>(null)
  const [mensagem, setMensagem] = useState<{ texto: string; ok: boolean } | null>(null)

  useEffect(() => {
    supabase
      .from('profiles')
      .select('reminder_days')
      .single()
      .then(({ data, error }) => {
        if (error) setMensagem({ texto: `Não foi possível ler os lembretes: ${error.message}`, ok: false })
        else setDias(data.reminder_days)
      })
  }, [supabase])

  async function alternar(n: number) {
    if (!dias) return
    const novos = dias.includes(n) ? dias.filter((d) => d !== n) : [...dias, n].sort((a, b) => b - a)
    if (novos.length > MAXIMO) return setMensagem({ texto: `Escolha no máximo ${MAXIMO} lembretes.`, ok: false })
    const anteriores = dias
    setDias(novos)
    // o RLS limita ao próprio perfil; o filtro só existe porque update pede um
    const { error } = await supabase.from('profiles').update({ reminder_days: novos }).not('id', 'is', null)
    if (error) {
      setDias(anteriores)
      setMensagem({ texto: `Não foi possível salvar: ${error.message}`, ok: false })
    } else setMensagem({ texto: novos.length ? 'Lembretes salvos.' : 'Lembretes desligados.', ok: true })
  }

  if (!dias) return mensagem ? <p role="alert" className="text-sm text-danger">{mensagem.texto}</p> : <p className="text-sm text-muted">Carregando…</p>

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm text-muted">
        Avisar sobre cada entrega pendente (Moodle ou manual), a partir das 7h. Cada lembrete sai uma vez só.
      </legend>
      <div className="flex flex-wrap gap-2">
        {OPCOES.map((n) => (
          <label
            key={n}
            className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm ${dias.includes(n) ? 'border-accent bg-surface-raised' : 'border-border text-muted'}`}
          >
            <input type="checkbox" className="size-4 accent-accent" checked={dias.includes(n)} onChange={() => alternar(n)} />
            {rotulo(n)}
          </label>
        ))}
      </div>
      {mensagem && (
        <p role={mensagem.ok ? 'status' : 'alert'} className={`text-sm ${mensagem.ok ? 'text-success' : 'text-danger'}`}>{mensagem.texto}</p>
      )}
    </fieldset>
  )
}
