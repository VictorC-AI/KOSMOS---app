// Seção do app = corpo celeste (docs/decisoes.md, 01/12/2026).
// Texturas: todas geradas por código (shaders em cena/shaders.ts, ruído
// procedural), nenhuma imagem baixada. Se um dia trocar por foto da NASA,
// registrar aqui a URL e o crédito de cada uma.
export type Secao = 'hoje' | 'calendario' | 'habitos' | 'avisos'

export interface Planeta {
  secao: Secao
  rotulo: string // nome da seção na interface
  corpo: string // nome do planeta
  posicao: [number, number, number]
  raio: number
  enquadramento: number // multiplica a distância da câmera (anéis pedem mais)
  textura: string // origem, para o registro pedido
}

export const PLANETAS: readonly Planeta[] = [
  { secao: 'hoje', rotulo: 'Hoje', corpo: 'Terra', posicao: [0, 0, 0], raio: 1, enquadramento: 1, textura: 'gerada por código (oceanos, continentes, gelo, nuvens e luzes noturnas por ruído fBm)' },
  { secao: 'calendario', rotulo: 'Calendário', corpo: 'Saturno', posicao: [-26, 6, -46], raio: 2.4, enquadramento: 1.45, textura: 'gerada por código (faixas por ruído; anéis por função do raio, com a divisão de Cassini e a sombra do planeta)' },
  { secao: 'habitos', rotulo: 'Hábitos', corpo: 'Lua', posicao: [5.2, 1.4, -6], raio: 0.32, enquadramento: 1, textura: 'gerada por código (mares por ruído, crateras por ruído celular)' },
  { secao: 'avisos', rotulo: 'Avisos', corpo: 'Júpiter', posicao: [30, -7, -70], raio: 3.6, enquadramento: 1, textura: 'gerada por código (faixas turbulentas e Grande Mancha Vermelha)' },
]

export function planetaDe(secao: Secao): Planeta {
  const p = PLANETAS.find((x) => x.secao === secao)
  if (!p) throw new Error(`Seção sem planeta: ${secao}`)
  return p
}
