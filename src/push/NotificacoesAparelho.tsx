import { useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { botaoFantasma, botaoPrimario } from '../ui.ts'
import { ativarPush, desativarPush, situacaoPush, type SituacaoPush } from './push.ts'

const TEXTO: Record<SituacaoPush, string> = {
  ativo: 'Ativadas neste aparelho: avisos do Moodle e lembretes chegam como notificação.',
  'pode-ativar': 'Receba avisos do Moodle e lembretes como notificação, mesmo com o app fechado.',
  bloqueado: 'As notificações estão bloqueadas para este site. Libere nas configurações do navegador (ícone ao lado do endereço) e recarregue.',
  'instalar-iphone': 'No iPhone, as notificações só funcionam com o app na tela de início: toque em Compartilhar → “Adicionar à Tela de Início” e abra por lá.',
  'sem-suporte': 'Este navegador não recebe notificações. Os avisos continuam aparecendo aqui na aba Avisos.',
}

export default function NotificacoesAparelho({ supabase }: { supabase: SupabaseClient }) {
  const [situacao, setSituacao] = useState<SituacaoPush | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    situacaoPush().then(setSituacao, () => setSituacao('sem-suporte'))
  }, [])

  async function agir(acao: () => Promise<void>) {
    setOcupado(true)
    setErro(null)
    try {
      await acao()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir.')
    }
    setSituacao(await situacaoPush().catch(() => 'sem-suporte' as const))
    setOcupado(false)
  }

  if (!situacao) return <p className="text-sm text-muted">Carregando…</p>
  return (
    <div className="grid gap-2">
      <p className="text-sm text-muted">{TEXTO[situacao]}</p>
      {situacao === 'pode-ativar' && (
        <button className={`${botaoPrimario} justify-self-start`} disabled={ocupado} onClick={() => agir(() => ativarPush(supabase))}>
          {ocupado ? 'Ativando…' : 'Ativar notificações'}
        </button>
      )}
      {situacao === 'ativo' && (
        <button className={`${botaoFantasma} justify-self-start`} disabled={ocupado} onClick={() => agir(() => desativarPush(supabase))}>
          Desligar neste aparelho
        </button>
      )}
      {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}
    </div>
  )
}
