// Dados fictícios do protótipo, sempre relativos a hoje: as datas e horários
// que aparecem saem do relógio real, passando pelas mesmas funções da tela Hoje.
import { somarDias, type Dia } from '../agenda/datas.ts'
import type { Compromisso, Entrega, Habito, RegistroHabito } from '../agenda/tipos.ts'

export interface DadosFicticios {
  entregas: Entrega[]
  compromissos: Compromisso[]
  habitos: Habito[]
  registros: RegistroHabito[]
}

export function dadosFicticios(hoje: Dia, fuso: string): DadosFicticios {
  const d = (n: number) => somarDias(hoje, n)
  const entrega = (id: string, title: string, dia: number, kind: Entrega['kind'] = 'trabalho'): Entrega => ({
    id, kind, title, course: null, due_date: d(dia), done_at: null,
  })
  const compromisso = (id: string, title: string, dia: number, inicio: string, fim: string, rrule: Compromisso['rrule'] = null): Compromisso => ({
    id, title, start_date: d(dia), start_time: `${inicio}:00`, end_time: `${fim}:00`, timezone: fuso, rrule, repeat_until: null,
  })
  return {
    entregas: [
      entrega('e1', 'Lista 4 de Cálculo II', 0),
      entrega('e2', 'Relatório de Engenharia de Software', 1),
      entrega('e3', 'Prova de Banco de Dados', 3, 'prova'),
      entrega('e4', 'Projeto 2 de Banco de Dados', 11),
    ],
    compromissos: [
      compromisso('c1', 'Dentista', 0, '16:00', '17:00'),
      compromisso('c2', 'Grupo de estudo', 2, '19:00', '21:00', 'FREQ=WEEKLY'),
    ],
    habitos: [
      { id: 'h1', title: 'Corrida', per_week: 3, minutes: 30 },
      { id: 'h2', title: 'Ler 20 minutos', per_week: 5, minutes: 20 },
      { id: 'h3', title: 'Estudar inglês', per_week: 4, minutes: 30 },
    ],
    registros: [
      { habit_id: 'h1', day: d(-1) },
      { habit_id: 'h2', day: d(-2) },
      { habit_id: 'h2', day: d(-1) },
      { habit_id: 'h3', day: d(0) },
    ],
  }
}

