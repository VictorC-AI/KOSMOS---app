// Nome, textos e cor da marca num lugar só: o rebranding troca este
// arquivo, os tokens de cor em index.css e os ícones em public/icons
// (ver docs/decisoes.md, "Nome e identidade visual são provisórios").
// Também usado pelo vite.config.ts no <title> e no manifest do app.
export const MARCA = {
  nome: 'KOSMOS',
  slogan: 'Seu universo, em ordem.',
  // barra do sistema e tela de abertura do app instalado (= --color-bg escuro)
  corFundo: '#000000',
} as const
