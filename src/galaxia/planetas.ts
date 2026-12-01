// Seção do app = corpo celeste (docs/decisoes.md, 01/12/2026).
// Texturas: todas geradas por código (shaders em cena/shaders.ts, ruído
// procedural), nenhuma imagem baixada. Se um dia trocar por foto da NASA,
// registrar aqui a URL e o crédito de cada uma.
// Imagens do céu leve (public/planetas, .webp + .png de fallback, 1024 px):
// renderizadas desta mesma cena em 01/12/2026, câmera do retrato, fundo
// transparente. Se mudar shader, posição ou enquadramento, renderizar de novo.
export type Secao = 'hoje' | 'calendario' | 'avisos'

export interface Planeta {
  secao: Secao
  corpo: string // nome do planeta
  posicao: [number, number, number]
  raio: number
  enquadramento: number // multiplica a distância da câmera (anéis pedem mais)
  textura: string // origem, para o registro pedido
}

export const PLANETAS: readonly Planeta[] = [
  { secao: 'hoje', corpo: 'Terra', posicao: [0, 0, 0], raio: 1, enquadramento: 1, textura: 'gerada por código (oceanos, continentes, gelo, nuvens e luzes noturnas por ruído fBm)' },
  { secao: 'calendario', corpo: 'Saturno', posicao: [-26, 6, -46], raio: 2.4, enquadramento: 1.45, textura: 'gerada por código (faixas por ruído; anéis por função do raio, com a divisão de Cassini e a sombra do planeta)' },
  { secao: 'avisos', corpo: 'Júpiter', posicao: [30, -7, -70], raio: 3.6, enquadramento: 1, textura: 'gerada por código (faixas turbulentas e Grande Mancha Vermelha)' },
]

export function planetaDe(secao: Secao): Planeta {
  const p = PLANETAS.find((x) => x.secao === secao)
  if (!p) throw new Error(`Seção sem planeta: ${secao}`)
  return p
}
