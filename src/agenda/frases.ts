// Frases da saudação da tela Hoje, escritas à mão. Para editar: mude o texto
// ou as condições; {nome} vira o nome da pessoa (some, com a vírgula, se não houver nome).
// Tom: apoio, nunca cobrança (os testes barram palavras como "precisa" e "atrasada").
//
// Condições (todas as que estiverem preenchidas precisam valer):
//   periodo: 'madrugada' (0h–4h59), 'manha' (5h–11h59), 'tarde' (12h–17h59), 'noite' (18h–23h59)
//   dia: dias da semana, 0 = domingo … 6 = sábado
//   entregaHoje / habitosFeitos / diaLivre: o que está acontecendo hoje
// Quanto mais específica, mais prioridade: primeiro as de contexto do dia
// (entrega, hábitos, dia livre), depois as de dia da semana, por fim as de período.
import type { Frase } from './saudacao.ts'

const SEM_MADRUGADA = ['manha', 'tarde', 'noite'] as const

export const FRASES: readonly Frase[] = [
  // ---- período do dia
  { texto: 'Ainda por aqui, {nome}? Vai com calma.', periodo: ['madrugada'] },
  { texto: 'Madrugada tranquila, {nome}. Descansar também conta.', periodo: ['madrugada'] },
  { texto: 'Oi, {nome}. Se der, guarda um pouco de energia pra amanhã.', periodo: ['madrugada'] },

  { texto: 'Bom dia, {nome}!', periodo: ['manha'] },
  { texto: 'Bom dia, {nome}. Um passo de cada vez.', periodo: ['manha'] },
  { texto: 'Bom dia, {nome}. Que hoje seja leve.', periodo: ['manha'] },
  { texto: 'Começando o dia, {nome}? Estou por aqui.', periodo: ['manha'] },

  { texto: 'Boa tarde, {nome}!', periodo: ['tarde'] },
  { texto: 'Boa tarde, {nome}. Como está indo o dia?', periodo: ['tarde'] },
  { texto: 'Boa tarde, {nome}. Uma pausa também faz bem.', periodo: ['tarde'] },
  { texto: 'Oi, {nome}. Metade do dia já foi, e está tudo bem.', periodo: ['tarde'] },

  { texto: 'Boa noite, {nome}!', periodo: ['noite'] },
  { texto: 'Boa noite, {nome}. Hora de desacelerar.', periodo: ['noite'] },
  { texto: 'Boa noite, {nome}. O que deu pra fazer hoje já valeu.', periodo: ['noite'] },
  { texto: 'Oi, {nome}. O dia está chegando ao fim.', periodo: ['noite'] },

  // ---- dia da semana e fim de semana (fora da madrugada)
  { texto: 'Boa segunda, {nome}. Semana nova, no seu ritmo.', dia: [1], periodo: SEM_MADRUGADA },
  { texto: 'Segunda de novo, {nome}. Devagar e sempre.', dia: [1], periodo: SEM_MADRUGADA },
  { texto: 'Meio da semana, {nome}. Segue no seu ritmo.', dia: [3], periodo: SEM_MADRUGADA },
  { texto: 'Sexta, {nome}! A semana está quase lá.', dia: [5], periodo: SEM_MADRUGADA },
  { texto: 'Sextou, {nome}. Você chegou até aqui.', dia: [5], periodo: SEM_MADRUGADA },
  { texto: 'Bom sábado, {nome}. Aproveita do seu jeito.', dia: [6], periodo: SEM_MADRUGADA },
  { texto: 'Domingo, {nome}. Dia de recarregar.', dia: [0], periodo: SEM_MADRUGADA },
  { texto: 'Bom fim de semana, {nome}!', dia: [0, 6], periodo: SEM_MADRUGADA },

  // ---- contexto do dia
  { texto: 'Oi, {nome}. Tem entrega hoje, e você dá conta.', entregaHoje: true },
  { texto: '{nome}, hoje tem entrega. Um pedaço de cada vez.', entregaHoje: true },
  { texto: 'Dia de entrega, {nome}. Respira: você já começou.', entregaHoje: true },
  { texto: 'Bom dia, {nome}. Hoje tem entrega, e você dá conta.', entregaHoje: true, periodo: ['manha'] },
  { texto: 'Boa tarde, {nome}. A entrega de hoje está ao seu alcance.', entregaHoje: true, periodo: ['tarde'] },
  { texto: 'Boa noite, {nome}. Reta final da entrega de hoje, com calma.', entregaHoje: true, periodo: ['noite'] },

  { texto: 'Hábitos de hoje feitos, {nome}. Que bom!', habitosFeitos: true },
  { texto: '{nome}, você já cuidou dos hábitos de hoje. Bonito de ver.', habitosFeitos: true },
  { texto: 'Hábitos em dia, {nome}. Agora é com calma.', habitosFeitos: true },
  { texto: 'Bom dia, {nome}! Hábitos de hoje já feitos.', habitosFeitos: true, periodo: ['manha'] },
  { texto: 'Boa noite, {nome}. Hábitos de hoje feitos: dia bem cuidado.', habitosFeitos: true, periodo: ['noite'] },

  { texto: 'Dia livre, {nome}. Aproveita como quiser.', diaLivre: true },
  { texto: 'Nada marcado pra hoje, {nome}. Que tal um respiro?', diaLivre: true },
  { texto: 'Agenda vazia hoje, {nome}. Um dia só seu.', diaLivre: true },
  { texto: 'Bom dia, {nome}. Dia livre pela frente.', diaLivre: true, periodo: ['manha'] },
  { texto: 'Boa tarde, {nome}. Tarde livre, do jeito que você quiser.', diaLivre: true, periodo: ['tarde'] },
]
