// Decide se o cenário é 3D ou o céu leve (canvas 2D + imagens), e a qualidade do 3D. Regras
// puras (testadas) + leitura dos sinais do navegador, que varia por aparelho.
export type Cenario = '3d' | 'leve'
export type Qualidade = 'alta' | 'baixa'

export interface Sinais {
  forcado: Cenario | null // ?cenario=3d|leve, para testar
  movimentoReduzido: boolean
  economiaDeDados: boolean
  bateriaFraca: boolean // descarregando e ≤ 20%
  memoriaGb: number | null
  nucleos: number | null
  webgl: boolean
  celular: boolean // toque como ponteiro principal (celular ou tablet)
}

export function escolherCenario(s: Sinais): Cenario {
  if (!s.webgl) return 'leve' // nem o forçado consegue desenhar sem WebGL
  if (s.forcado) return s.forcado
  // 3D real só no desktop: no celular a cena trava a tela ~1,7 s ao carregar (Lighthouse, 01/12/2026)
  if (s.celular) return 'leve'
  if (s.movimentoReduzido || s.economiaDeDados || s.bateriaFraca) return 'leve'
  if ((s.memoriaGb !== null && s.memoriaGb <= 2) || (s.nucleos !== null && s.nucleos <= 2)) return 'leve'
  return '3d'
}

/** Celular ou aparelho médio (até 4 núcleos ou 4 GB): menos pixels e menos estrelas. */
export function escolherQualidade(s: Sinais): Qualidade {
  if (s.celular) return 'baixa'
  if ((s.memoriaGb !== null && s.memoriaGb <= 4) || (s.nucleos !== null && s.nucleos <= 4)) return 'baixa'
  return 'alta'
}

// Abaixo disso (média de quadros por segundo) o aparelho não aguenta: troca para o céu leve.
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
  // Se o contexto real falhar, o Canvas mostra o fallback e o céu leve continua.
  const webgl = 'WebGL2RenderingContext' in window
  return {
    forcado: pedido === '3d' || pedido === 'leve' ? pedido : null,
    movimentoReduzido: matchMedia('(prefers-reduced-motion: reduce)').matches,
    economiaDeDados: Boolean(nav.connection?.saveData),
    bateriaFraca,
    memoriaGb: nav.deviceMemory ?? null,
    nucleos: nav.hardwareConcurrency || null,
    webgl,
    celular: matchMedia('(pointer: coarse)').matches,
  }
}
