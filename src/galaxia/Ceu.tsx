// Fundo do app no tema escuro: céu estático na hora e, depois do conteúdo,
// a cena 3D (estrelas e o planeta da seção). Para quando a aba vai para
// segundo plano; fica parado com movimento reduzido, economia de bateria ou
// dados, aparelho fraco, queda de quadros ou falha do WebGL.
import { Component, lazy, Suspense, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { assinarTema, temaAtual } from '../tema.ts'
import { escolherCenario, escolherQualidade, lerSinais, type Cenario, type Qualidade } from './modo.ts'
import type { Secao } from './planetas.ts'
import './galaxia.css'

const Galaxia = lazy(() => import('./cena/Galaxia.tsx'))
const mostrarFps = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fps')

const assinarVisibilidade = (f: () => void) => {
  document.addEventListener('visibilitychange', f)
  return () => document.removeEventListener('visibilitychange', f)
}

export function Ceu({ secao }: { secao: Secao }) {
  const tema = useSyncExternalStore(assinarTema, temaAtual, () => 'dark' as const)
  const visivel = useSyncExternalStore(assinarVisibilidade, () => document.visibilityState === 'visible', () => true)
  // null = ainda decidindo; até lá (e para sempre, no estático) aparece o céu pintado
  const [cenario, setCenario] = useState<{ tipo: Cenario; qualidade: Qualidade } | null>(null)
  const [pronto3d, setPronto3d] = useState(false)
  const [fps, setFps] = useState<number | null>(null)

  useEffect(() => {
    let vivo = true
    // espera a tela aparecer e o navegador ficar livre antes de baixar o 3D
    const depois = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300))
    const iniciar = () =>
      depois(() =>
        lerSinais().then((s) => {
          if (vivo) setCenario({ tipo: escolherCenario(s), qualidade: escolherQualidade(s) })
        }),
      )
    if (document.readyState === 'complete') iniciar()
    else addEventListener('load', iniciar, { once: true })
    return () => {
      vivo = false
    }
  }, [])

  if (tema !== 'dark') return null
  const paraEstatico = () => {
    setCenario((c) => c && { ...c, tipo: 'estatico' })
    setPronto3d(false)
  }
  return (
    <>
      <div className={`ceu-estatico ${pronto3d ? 'escondido' : ''}`} aria-hidden>
        <div className={`planeta-estatico ${secao}`} />
      </div>
      {cenario?.tipo === '3d' && (
        <div className={`ceu-3d ${pronto3d ? 'visivel' : ''}`} aria-hidden>
          <SeFalhar aoFalhar={paraEstatico}>
            <Suspense fallback={null}>
              <Galaxia
                secao={secao}
                qualidade={cenario.qualidade}
                ativo={visivel}
                aoMedirFps={(f) => {
                  setPronto3d(true)
                  if (mostrarFps) setFps(f)
                }}
                aoFicarLento={paraEstatico}
              />
            </Suspense>
          </SeFalhar>
        </div>
      )}
      {mostrarFps && (
        <output className="fps">
          {cenario ? `${cenario.tipo} ${cenario.qualidade}` : '…'} {fps !== null ? `${fps.toFixed(0)} fps` : ''}
        </output>
      )}
    </>
  )
}

// Se o WebGL ou o download da cena falhar, volta para o céu estático em vez de quebrar a página.
class SeFalhar extends Component<{ aoFalhar: () => void; children: ReactNode }, { falhou: boolean }> {
  state = { falhou: false }
  static getDerivedStateFromError() {
    return { falhou: true }
  }
  componentDidCatch(erro: unknown) {
    console.error('cenário 3D', erro)
    this.props.aoFalhar()
  }
  render() {
    return this.state.falhou ? null : this.props.children
  }
}
