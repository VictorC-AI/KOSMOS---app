// Botão "Instalar app" do topo. Some quando já está instalado ou quando o
// navegador não permite instalar.
import { useState, useSyncExternalStore } from 'react'
import { MARCA } from './marca.ts'
import { assinar, lerInstalacao, pedirInstalacao } from './instalar.ts'
import { botaoFantasma } from './ui.ts'

export function Instalar() {
  const situacao = useSyncExternalStore(assinar, lerInstalacao, () => 'indisponivel' as const)
  const [passos, setPassos] = useState(false)

  if (situacao === 'instalado' || situacao === 'indisponivel') return null
  if (situacao === 'pedido') {
    return (
      <button className={botaoFantasma} onClick={() => pedirInstalacao().catch((e: unknown) => console.error('instalar', e))}>
        Instalar app
      </button>
    )
  }
  return (
    <div className="relative">
      <button className={botaoFantasma} aria-expanded={passos} aria-controls="instalar-iphone" onClick={() => setPassos(!passos)}>
        Instalar app
      </button>
      {passos && (
        <div id="instalar-iphone" className="absolute right-0 z-10 mt-2 w-72 rounded-lg border border-border bg-surface-raised p-3 text-sm shadow-lg">
          <p className="mb-2 font-semibold">Instalar no iPhone</p>
          <ol className="grid list-decimal gap-1 pl-5">
            <li>No Safari, toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).</li>
            <li>Escolha <strong>Adicionar à Tela de Início</strong>.</li>
            <li>Toque em <strong>Adicionar</strong>. O {MARCA.nome} aparece como um app.</li>
          </ol>
          <p className="mt-2 text-muted">Instalado, ele pode mandar avisos para o celular.</p>
        </div>
      )}
    </div>
  )
}
