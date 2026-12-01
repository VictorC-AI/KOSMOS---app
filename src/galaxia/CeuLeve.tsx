// Céu leve, sem Three.js: estrelas em canvas 2D e o planeta da seção em imagem
// (renderizada da própria cena 3D, ver planetas.ts). É o céu do celular e o que
// aparece no desktop enquanto o 3D carrega ou quando ele não pode rodar.
import { useEffect, useRef, useState } from 'react'
import { PLANETAS, type Secao } from './planetas.ts'

const ARQUIVO: Record<Secao, string> = { hoje: 'terra', calendario: 'saturno', avisos: 'jupiter' }
const TONS = ['#bfd1ff', '#ffffff', '#ffedd1', '#ffd1a8']

interface Estrela {
  x: number
  y: number
  r: number
  brilho: number
  fase: number
  cor: string
}

function criarEstrelas(n: number): Estrela[] {
  return Array.from({ length: n }, (_, i) => {
    // metade numa faixa diagonal (a Via Láctea), o resto espalhado
    const x = Math.random()
    const naFaixa = i < n / 2
    const y = naFaixa ? 0.15 + 0.7 * x + (Math.random() + Math.random() + Math.random() - 1.5) * 0.09 : Math.random()
    return {
      x,
      y: ((y % 1) + 1) % 1,
      r: 0.35 + Math.random() ** 3 * (naFaixa ? 0.8 : 1.3),
      brilho: 0.35 + Math.random() * 0.65,
      fase: Math.random() * Math.PI * 2,
      cor: TONS[Math.floor(Math.random() * TONS.length)]!,
    }
  })
}

/** Desenha e anima as estrelas; devolve a função que para tudo. */
function iniciarEstrelas(canvas: HTMLCanvasElement, animar: boolean) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  let estrelas: Estrela[] = []
  let [w, h] = [0, 0]
  const medir = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2)
    ;[w, h] = [innerWidth, innerHeight]
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    estrelas = criarEstrelas(Math.min(420, Math.round((w * h) / 1800))) // ~170 no celular
  }
  const desenhar = (t: number) => {
    ctx.clearRect(0, 0, w, h)
    const deriva = t * 0.0000035 // fração da tela por ms: uma volta a cada ~5 min
    for (const e of estrelas) {
      const x = (((e.x + deriva * (0.5 + e.r)) % 1) + 1) % 1 // as maiores (mais perto) andam mais
      ctx.globalAlpha = e.brilho * (0.75 + 0.25 * Math.sin(t * 0.0012 + e.fase))
      ctx.fillStyle = e.cor
      ctx.beginPath()
      ctx.arc(x * w, e.y * h, e.r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  medir()
  desenhar(0)
  let quadro = 0
  let anterior = 0
  // rAF já para sozinho com a aba em segundo plano; 30 quadros/s bastam para o movimento lento
  const laco = (t: number) => {
    quadro = requestAnimationFrame(laco)
    if (t - anterior < 33) return
    anterior = t
    desenhar(t)
  }
  if (animar) quadro = requestAnimationFrame(laco)
  const aoRedimensionar = () => {
    medir()
    desenhar(performance.now())
  }
  addEventListener('resize', aoRedimensionar)
  return () => {
    cancelAnimationFrame(quadro)
    removeEventListener('resize', aoRedimensionar)
  }
}

export function CeuLeve({ secao, escondido }: { secao: Secao; escondido: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  // só baixa a imagem de uma seção quando ela é aberta (as já vistas ficam para o fade de saída)
  const [vistas, setVistas] = useState<Secao[]>([secao])
  if (!vistas.includes(secao)) setVistas([...vistas, secao])

  useEffect(() => {
    if (!canvas.current) return
    // escondido = o 3D está por cima: não gasta quadros
    const animar = !escondido && !matchMedia('(prefers-reduced-motion: reduce)').matches
    return iniciarEstrelas(canvas.current, animar)
  }, [escondido])

  return (
    <div className={`ceu-leve ${escondido ? 'escondido' : ''}`} aria-hidden>
      <canvas ref={canvas} />
      {PLANETAS.filter((p) => vistas.includes(p.secao)).map((p) => (
        <picture key={p.secao}>
          <source srcSet={`/planetas/${ARQUIVO[p.secao]}.webp`} type="image/webp" />
          <img
            className={`planeta-leve ${p.secao} ${p.secao === secao ? 'ativo' : ''}`}
            src={`/planetas/${ARQUIVO[p.secao]}.png`}
            alt=""
            decoding="async"
          />
        </picture>
      ))}
    </div>
  )
}
