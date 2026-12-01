import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { botaoFantasma } from '../ui.ts'
import Lembretes from './Lembretes.tsx'
import Moodle from './Moodle.tsx'
import Preferencias from './Preferencias.tsx'
import NotificacoesAparelho from '../push/NotificacoesAparelho.tsx'

export interface Aviso {
  id: string
  kind: 'moodle' | 'lembrete' | 'habito'
  title: string
  body: string
  created_at: string
  read_at: string | null
}

export default function Avisos({ supabase, aoMudar }: { supabase: SupabaseClient; aoMudar: () => void }) {
  const [avisos, setAvisos] = useState<Aviso[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, title, body, created_at, read_at')
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) return setErro(`Não foi possível carregar os avisos: ${error.message}`)
    setErro(null)
    setAvisos(data)
  }, [supabase])

  useEffect(() => {
    // buscar do banco é sincronizar com um sistema externo: uso legítimo de efeito
    // oxlint-disable-next-line react/set-state-in-effect
    carregar()
  }, [carregar])

  async function marcarLidos() {
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null)
    if (error) setErro(`Não foi possível marcar como lidos: ${error.message}`)
    await carregar()
    aoMudar()
  }

  const naoLidos = avisos?.filter((a) => !a.read_at).length ?? 0
  return (
    <div className="conteudo">
      <header className="cabecalho">
        <h1>{naoLidos ? `${naoLidos} ${naoLidos === 1 ? 'aviso novo' : 'avisos novos'}` : 'Avisos'}</h1>
        <p className="resumo">Mudanças do Moodle, lembretes de prazo e de hábitos.</p>
      </header>
      <Secao titulo="Avisos">
        {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}
        {avisos && <ListaAvisos avisos={avisos} marcarLidos={marcarLidos} />}
        {!avisos && !erro && <p className="text-sm text-muted">Carregando…</p>}
      </Secao>
      <div className="grade-2">
        <Secao titulo="Moodle">
          <Moodle
            supabase={supabase}
            aoSincronizar={() => {
              carregar()
              aoMudar()
            }}
          />
        </Secao>
        <Secao titulo="Notificações">
          <NotificacoesAparelho supabase={supabase} />
        </Secao>
        <Secao titulo="Lembretes de entrega">
          <Lembretes supabase={supabase} />
        </Secao>
        <Secao titulo="Preferências de aviso">
          <Preferencias supabase={supabase} />
        </Secao>
      </div>
    </div>
  )
}

/** Só desenha (testável sem banco). */
export function ListaAvisos({ avisos, marcarLidos }: { avisos: Aviso[]; marcarLidos: () => void }) {
  if (avisos.length === 0) return <p className="py-2 text-sm text-muted">Nenhum aviso por enquanto.</p>
  const naoLidos = avisos.filter((a) => !a.read_at).length
  return (
    <>
      {naoLidos > 0 && (
        <button className={`${botaoFantasma} mb-2`} onClick={marcarLidos}>
          Marcar {naoLidos === 1 ? 'o não lido' : `os ${naoLidos} não lidos`} como lido{naoLidos === 1 ? '' : 's'}
        </button>
      )}
      <ul className="grid gap-2">
        {avisos.map((a) => (
          <li key={a.id} className={`rounded-lg border-l-4 bg-surface-raised px-3 py-2 ${a.read_at ? 'border-border' : 'border-accent'}`}>
            <p className="flex items-baseline gap-2">
              {!a.read_at && <span className="text-xs font-semibold text-accent-text">novo</span>}
              <span className="font-semibold">{a.title}</span>
              <span className="ml-auto font-mono text-xs text-muted">
                {new Date(a.created_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
              </span>
            </p>
            <p className="whitespace-pre-line text-sm text-muted">{a.body}</p>
          </li>
        ))}
      </ul>
    </>
  )
}

// Cartão sólido (visual galáxia): o conteúdo nunca fica direto sobre o céu.
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="superficie pb-4">
      <h2 className="mb-3">{titulo}</h2>
      {children}
    </section>
  )
}
