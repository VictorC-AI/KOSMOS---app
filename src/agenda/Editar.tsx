// Editar e apagar entregas, compromissos e hábitos. Abre por cima da tela
// (<dialog> nativo: Esc fecha e o foco fica dentro). Entrega do Moodle não se
// apaga, se oculta: senão a próxima sincronização traria de volta.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { botaoFantasma, botaoPrimario } from '../ui.ts'
import { CamposCompromisso, CamposEntrega, CamposHabito } from './Adicionar.tsx'
import type { Dia } from './datas.ts'
import { lerCompromisso, lerEntrega, lerHabito, remocao, TABELA, type Executar, type ItemEditavel } from './edicao.ts'

export function Editar({ supabase, hoje, item, executar, aoFechar }: {
  supabase: SupabaseClient
  hoje: Dia
  item: ItemEditavel
  executar: Executar
  aoFechar: () => void
}) {
  const janela = useRef<HTMLDialogElement>(null)
  const [confirmando, setConfirmando] = useState(false)
  const r = remocao(item)
  const { id } = item.valor
  const tabela = TABELA[item.tipo]

  useEffect(() => {
    const d = janela.current
    if (d && !d.open) d.showModal()
  }, [])

  function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const campos = item.tipo === 'entrega' ? lerEntrega(f) : item.tipo === 'compromisso' ? lerCompromisso(f) : lerHabito(f)
    executar({ tipo: item.tipo, id, campos }, supabase.from(tabela).update(campos).eq('id', id))
    aoFechar()
  }

  function remover() {
    const oculta = item.tipo === 'entrega' && item.valor.source === 'moodle'
    executar(
      { tipo: item.tipo, id, remover: true },
      oculta ? supabase.from(tabela).update({ hidden_at: new Date().toISOString() }).eq('id', id) : supabase.from(tabela).delete().eq('id', id),
    )
    aoFechar()
  }

  const titulo = { entrega: 'Editar entrega', compromisso: 'Editar compromisso', habito: 'Editar hábito' }[item.tipo]
  return (
    <dialog
      ref={janela}
      onClose={aoFechar}
      aria-labelledby="editar-titulo"
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-xl border border-border bg-surface p-0 text-text backdrop:bg-black/60"
    >
      <form onSubmit={salvar} className="grid gap-3 p-4 sm:grid-cols-2">
        <h2 id="editar-titulo" className="text-lg font-semibold sm:col-span-2">{titulo}</h2>
        {item.tipo === 'entrega' && <CamposEntrega inicial={item.valor} hoje={hoje} />}
        {item.tipo === 'compromisso' && <CamposCompromisso inicial={item.valor} hoje={hoje} />}
        {item.tipo === 'habito' && <CamposHabito inicial={item.valor} />}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button className={botaoPrimario}>Salvar alterações</button>
          <button type="button" className={botaoFantasma} onClick={() => janela.current?.close()}>Cancelar</button>
        </div>
      </form>
      <div className="border-t border-border p-4">
        {!confirmando ? (
          <button type="button" className={`${botaoFantasma} text-danger`} onClick={() => setConfirmando(true)}>{r.botao}</button>
        ) : (
          <div role="alertdialog" aria-labelledby="remover-pergunta" className="grid gap-2">
            <p id="remover-pergunta" className="font-medium">{r.pergunta}</p>
            {r.explica && <p className="text-sm text-muted">{r.explica}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" autoFocus className="min-h-11 rounded-lg bg-danger px-4 font-semibold text-bg" onClick={remover}>{r.botao}</button>
              <button type="button" className={botaoFantasma} onClick={() => setConfirmando(false)}>Voltar</button>
            </div>
          </div>
        )}
      </div>
    </dialog>
  )
}
