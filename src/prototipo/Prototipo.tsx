// Protótipo do visual "galáxia" em /prototipo. Dados fictícios; não lê o banco.
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import { escolherCenario, lerSinais, type Cenario } from './modo.ts'
import { PLANETAS, type Secao } from './planetas.ts'
import { Conteudo } from './Conteudo.tsx'
import './prototipo.css'

const Galaxia = lazy(() => import('./cena/Galaxia.tsx'))

const mostrarFps = new URLSearchParams(location.search).has('fps')
const FUSO = Intl.DateTimeFormat().resolvedOptions().timeZone

export default function Prototipo() {
  const [secao, setSecao] = useState<Secao>('hoje')
  // null = ainda decidindo; até lá (e para sempre, no estático) aparece o céu pintado
  const [cenario, setCenario] = useState<Cenario | null>(null)
  const [pronto3d, setPronto3d] = useState(false)
  const [fps, setFps] = useState<number | null>(null)
  const [motivo, setMotivo] = useState('')
  // relógio real: a saudação e o "hoje" viram sozinhos (ex.: 11:59 → 12:00, meia-noite)
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    let vivo = true
    // espera a tela aparecer e o navegador ficar livre antes de baixar o 3D
    const depois = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300))
    const iniciar = () =>
      depois(() =>
        lerSinais().then((s) => {
          if (!vivo) return
          const c = escolherCenario(s)
          setCenario(c)
          if (c === 'estatico') setMotivo(motivoDoEstatico(s))
        }),
      )
    if (document.readyState === 'complete') iniciar()
    else addEventListener('load', iniciar, { once: true })
    return () => {
      vivo = false
    }
  }, [])

  return (
    <div className="galaxia prototipo" data-secao={secao}>
      <div className={`ceu-estatico ${pronto3d ? 'escondido' : ''}`} aria-hidden>
        <div className={`planeta-estatico ${secao}`} />
      </div>
      {cenario === '3d' && (
        <div className={`ceu-3d ${pronto3d ? 'visivel' : ''}`}>
          <SeFalhar
            aoFalhar={() => {
              setCenario('estatico')
              setMotivo('o 3D não conseguiu iniciar neste aparelho')
            }}
          >
            <Suspense fallback={null}>
              <Galaxia
                secao={secao}
                aoMedirFps={(f) => {
                  setPronto3d(true)
                  if (mostrarFps) setFps(f)
                }}
                aoFicarLento={() => {
                  setCenario('estatico')
                  setPronto3d(false)
                  setMotivo('o aparelho ficou abaixo de 28 quadros por segundo')
                }}
              />
            </Suspense>
          </SeFalhar>
        </div>
      )}

      <div className="palco">
        <nav className="navegacao" aria-label="Seções">
          {PLANETAS.map((p) => (
            <button key={p.secao} aria-current={p.secao === secao ? 'page' : undefined} onClick={() => setSecao(p.secao)}>
              <span className={`miniatura ${p.secao}`} aria-hidden />
              {p.rotulo}
            </button>
          ))}
        </nav>

        <main className="conteudo">
          <Conteudo secao={secao} fuso={FUSO} agora={agora} />
          <p className="aviso-prototipo">
            Protótipo com dados fictícios. Nada aqui vem da sua conta.
            {cenario === 'estatico' && motivo && ` Céu estático porque ${motivo}.`}
          </p>
        </main>
      </div>

      {mostrarFps && (
        <output className="fps">
          {cenario ?? '…'} {fps !== null ? `${fps.toFixed(0)} fps` : ''}
        </output>
      )}
    </div>
  )
}

function motivoDoEstatico(s: Awaited<ReturnType<typeof lerSinais>>): string {
  if (!s.webgl) return 'este navegador não tem WebGL'
  if (s.forcado === 'estatico') return 'o endereço pediu ?cenario=estatico'
  if (s.movimentoReduzido) return 'o sistema pede movimento reduzido'
  if (s.economiaDeDados) return 'a economia de dados está ligada'
  if (s.bateriaFraca) return 'a bateria está abaixo de 20%'
  return 'o aparelho tem pouca memória ou poucos núcleos'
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
