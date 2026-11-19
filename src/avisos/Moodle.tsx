import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js'
import { botaoFantasma, botaoPrimario, campo } from '../ui.ts'
import { mensagemDaSincronizacao, type RespostaSync } from './mensagens.ts'

interface Feed {
  last_sync_at: string | null
  last_status: 'ok' | 'erro' | null
}

export default function Moodle({ supabase, aoSincronizar }: { supabase: SupabaseClient; aoSincronizar: () => void }) {
  // undefined = carregando; null = não conectado
  const [feed, setFeed] = useState<Feed | null | undefined>(undefined)
  const [trocando, setTrocando] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const [mensagem, setMensagem] = useState<{ texto: string; ok: boolean } | null>(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('moodle_feeds').select('last_sync_at, last_status').maybeSingle()
    if (error) return setMensagem({ texto: `Não foi possível ver a conexão com o Moodle: ${error.message}`, ok: false })
    setFeed(data)
  }, [supabase])

  useEffect(() => {
    // buscar do banco é sincronizar com um sistema externo: uso legítimo de efeito
    // oxlint-disable-next-line react/set-state-in-effect
    carregar()
  }, [carregar])

  async function sincronizar() {
    setOcupado(true)
    const { data, error } = await supabase.functions.invoke<RespostaSync>('moodle-sync', { method: 'POST' })
    if (error) {
      // a função responde { erro: '...' } já em português (ex.: limite de 5 minutos)
      const corpo = error instanceof FunctionsHttpError ? await error.context.json().catch(() => null) : null
      setMensagem({ texto: corpo?.erro ?? 'Não foi possível falar com o servidor. Confira a conexão.', ok: false })
    } else if (data) {
      setMensagem(mensagemDaSincronizacao(data))
      aoSincronizar()
    }
    await carregar()
    setOcupado(false)
  }

  async function conectar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setOcupado(true)
    const url = String(new FormData(e.currentTarget).get('url') ?? '').trim()
    const { error } = await supabase.rpc('definir_link_moodle', { p_url: url })
    setOcupado(false)
    if (error) return setMensagem({ texto: error.message, ok: false })
    setTrocando(false)
    await sincronizar()
  }

  async function desconectar() {
    if (!window.confirm('Desconectar o Moodle? As entregas já importadas continuam no KOSMOS.')) return
    const { error } = await supabase.rpc('remover_link_moodle')
    if (error) return setMensagem({ texto: `Não foi possível desconectar: ${error.message}`, ok: false })
    setMensagem(null)
    await carregar()
  }

  if (feed === undefined) return <p className="text-sm text-muted">Carregando…</p>

  return (
    <div className="grid gap-3 rounded-lg border border-border bg-surface p-3">
      {feed && !trocando ? (
        <>
          <p className="text-sm">
            Conectado.{' '}
            <span className={feed.last_status === 'erro' ? 'text-danger' : 'text-muted'}>
              {feed.last_sync_at
                ? `Última sincronização: ${new Date(feed.last_sync_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}${feed.last_status === 'erro' ? ' (com erro)' : ''}.`
                : 'Ainda não sincronizado.'}
            </span>{' '}
            <span className="text-muted">Sincroniza sozinho a cada 2 horas.</span>
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={botaoPrimario} disabled={ocupado} onClick={sincronizar}>
              {ocupado ? 'Sincronizando…' : 'Sincronizar agora'}
            </button>
            <button className={botaoFantasma} onClick={() => setTrocando(true)}>Trocar link</button>
            <button className={botaoFantasma} onClick={desconectar}>Desconectar</button>
          </div>
        </>
      ) : (
        <form onSubmit={conectar} className="grid gap-2">
          <p className="text-sm text-muted">
            No Moodle, abra <strong>Calendário → Exportar calendário</strong>, escolha “Todos os eventos” e “Eventos
            recentes e próximos”, clique em “Obter URL do calendário” e cole o link aqui. Ele funciona como uma senha: fica
            guardado criptografado e só o servidor lê.
          </p>
          <input name="url" type="url" required placeholder="https://moodle…unicamp.br/calendar/export_execute.php?…" className={campo} />
          <div className="flex flex-wrap gap-2">
            <button className={botaoPrimario} disabled={ocupado}>{ocupado ? 'Conectando…' : 'Conectar Moodle'}</button>
            {feed && <button type="button" className={botaoFantasma} onClick={() => setTrocando(false)}>Cancelar</button>}
          </div>
        </form>
      )}
      {mensagem && (
        <p role={mensagem.ok ? 'status' : 'alert'} className={`text-sm ${mensagem.ok ? 'text-success' : 'text-danger'}`}>
          {mensagem.texto}
        </p>
      )}
    </div>
  )
}
