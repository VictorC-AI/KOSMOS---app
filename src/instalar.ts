// Instalar o app (PWA). Chrome/Edge (Android e PC) oferecem um pedido de
// instalação (beforeinstallprompt) que guardamos para o botão usar; o iPhone
// não tem isso, então o botão mostra o passo a passo do Safari.

export type Instalacao = 'instalado' | 'pedido' | 'iphone' | 'indisponivel'

/** Regra pura: o que o botão faz (ou se some). */
export function situacaoInstalacao(s: { aberto_como_app: boolean; instalou_agora: boolean; tem_pedido: boolean; iphone: boolean }): Instalacao {
  if (s.aberto_como_app || s.instalou_agora) return 'instalado'
  if (s.tem_pedido) return 'pedido'
  if (s.iphone) return 'iphone'
  return 'indisponivel' // ex.: Firefox no PC, ou o Chrome ainda não ofereceu
}

interface PedidoDeInstalacao extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// O pedido chega cedo, antes da tela montar: escutamos assim que o módulo carrega.
let pedido: PedidoDeInstalacao | null = null
let instalouAgora = false
const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // sem isso o Chrome mostra a barra dele; queremos o nosso botão
    pedido = e as PedidoDeInstalacao
    avisar()
  })
  addEventListener('appinstalled', () => {
    instalouAgora = true
    pedido = null
    avisar()
  })
}

export function assinar(f: () => void): () => void {
  ouvintes.add(f)
  return () => ouvintes.delete(f)
}

export function lerInstalacao(): Instalacao {
  const nav = navigator as Navigator & { standalone?: boolean }
  return situacaoInstalacao({
    aberto_como_app: matchMedia('(display-mode: standalone)').matches || nav.standalone === true,
    instalou_agora: instalouAgora,
    tem_pedido: pedido !== null,
    // iPad novo se apresenta como Mac, mas tem toque
    iphone: /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1),
  })
}

/** Abre a janela de instalação do navegador. O pedido só vale uma vez. */
export async function pedirInstalacao(): Promise<void> {
  const p = pedido
  if (!p) return
  pedido = null
  await p.prompt()
  await p.userChoice
  avisar()
}
