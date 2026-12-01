// Decide se o cenário é 3D ou a imagem estática, e a qualidade do 3D. Regras
// puras (testadas) + leitura dos sinais do navegador, que varia por aparelho.
export type Cenario = '3d' | 'estatico'
export type Qualidade = 'alta' | 'baixa'

export interface Sinais {
  forcado: Cenario | null // ?cenario=3d|estatico, para testar
  movimentoReduzido: boolean
  economiaDeDados: boolean
  bateriaFraca: boolean // descarregando e ≤ 20%
  memoriaGb: number | null
  nucleos: number | null
  webgl: boolean
  celular: boolean // tela de toque pequena
}

export function escolherCenario(s: Sinais): Cenario {
  if (!s.webgl) return 'estatico' // nem o forçado consegue desenhar sem WebGL
  if (s.forcado) return s.forcado
  if (s.movimentoReduzido || s.economiaDeDados || s.bateriaFraca) return 'estatico'
  if ((s.memoriaGb !== null && s.memoriaGb <= 2) || (s.nucleos !== null && s.nucleos <= 2)) return 'estatico'
  return '3d'
}

/** Celular ou aparelho médio (até 4 núcleos ou 4 GB): menos pixels e menos estrelas. */
export function escolherQualidade(s: Sinais): Qualidade {
  if (s.celular) return 'baixa'
  if ((s.memoriaGb !== null && s.memoriaGb <= 4) || (s.nucleos !== null && s.nucleos <= 4)) return 'baixa'
  return 'alta'
}

// Abaixo disso (média de quadros por segundo) o aparelho não aguenta: troca para o estático.
export const FPS_MINIMO = 28

interface NavegadorComExtras extends Navigator {
  connection?: { saveData?: boolean }
  deviceMemory?: number
  getBattery?: () => Promise<{ charging: boolean; level: number }>
}

export async function lerSinais(): Promise<Sinais> {
  const nav = navigator as NavegadorComExtras
  const pedido = new URLSearchParams(location.search).get('cenario')
  // shortcut: o modo "economia de bateria" do sistema não é exposto aos sites; usamos
  // bateria ≤ 20% descarregando (só Chrome/Android) e a queda de quadros como proxy
  let bateriaFraca = false
  try {
    const b = await nav.getBattery?.()
    bateriaFraca = Boolean(b && !b.charging && b.level <= 0.2)
  } catch {
    // API ausente ou bloqueada: segue sem esse sinal
  }
  // só confere se a API existe: criar um contexto de teste custa caro no aparelho fraco.
  // Se o contexto real falhar, o Canvas mostra o fallback e o céu estático continua.
  const webgl = 'WebGL2RenderingContext' in window
  return {
    forcado: pedido === '3d' || pedido === 'estatico' ? pedido : null,
    movimentoReduzido: matchMedia('(prefers-reduced-motion: reduce)').matches,
    economiaDeDados: Boolean(nav.connection?.saveData),
    bateriaFraca,
    memoriaGb: nav.deviceMemory ?? null,
    nucleos: nav.hardwareConcurrency || null,
    webgl,
    celular: matchMedia('(pointer: coarse) and (max-width: 767px)').matches,
  }
}
