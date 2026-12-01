// Importação do calendário do Moodle (.ics): leitura do arquivo e cálculo
// do que mudou. Funções puras, sem Deno nem banco: rodam na Edge Function
// e nos testes do Vitest.
//
// Regras (docs/decisoes.md, "Moodle da Unicamp"):
// - UID identifica a atividade; LAST-MODIFIED igual = nada mudou.
// - O feed é uma janela de tempo: atividade futura que some de dentro da
//   janela foi cancelada; a que saiu da janela (já passou), não.
// - Prazo à meia-noite local vale como "até o fim do dia anterior".
// - O que o Victor editou no KOSMOS prevalece: o Moodle só atualiza os
//   campos fora de user_edited.

export type Dia = string // 'AAAA-MM-DD'

export interface EventoIcs {
  uid: string
  titulo: string
  disciplina: string | null
  /** instante em UTC ('2026-10-20T03:00:00Z') ou dia sem horário ('2026-10-20') */
  inicio: string
  modificado: string | null
}

/** Lê os VEVENT de um .ics (RFC 5545). Ignora evento sem UID ou sem DTSTART. */
export function lerIcs(texto: string): EventoIcs[] {
  // linhas "dobradas": continuação começa com espaço ou tab
  const linhas = texto.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/)
  const eventos: EventoIcs[] = []
  let atual: Record<string, string> | null = null
  for (const linha of linhas) {
    if (linha === 'BEGIN:VEVENT') atual = {}
    else if (linha === 'END:VEVENT') {
      const ev = atual && montar(atual)
      if (ev) eventos.push(ev)
      atual = null
    } else if (atual) {
      const i = linha.indexOf(':')
      if (i < 0) continue
      const [nome = '', ...params] = linha.slice(0, i).split(';')
      atual[nome.toUpperCase()] = linha.slice(i + 1)
      if (nome.toUpperCase() === 'DTSTART' && params.some((p) => p.toUpperCase() === 'VALUE=DATE')) atual['DTSTART;DATE'] = '1'
    }
  }
  return eventos
}

function montar(c: Record<string, string>): EventoIcs | null {
  const uid = c.UID?.trim()
  const inicio = c.DTSTART && dataIcs(c.DTSTART, c['DTSTART;DATE'] === '1')
  if (!uid || !inicio) return null
  return {
    uid,
    titulo: desescapar(c.SUMMARY ?? '').trim() || '(sem título)',
    disciplina: c.CATEGORIES ? desescapar(c.CATEGORIES).trim() || null : null,
    inicio,
    modificado: c['LAST-MODIFIED'] ?? null,
  }
}

// 20261020T030000Z -> 2026-10-20T03:00:00Z; 20261020 -> 2026-10-20.
// shortcut: horário local com TZID não é aceito (o Moodle manda UTC); tratar se aparecer outro formato.
function dataIcs(v: string, soDia: boolean): string | null {
  let m = /^(\d{4})(\d{2})(\d{2})$/.exec(v)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  if (soDia) return null
  m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(v)
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z` : null
}

function desescapar(v: string): string {
  return v.replace(/\\([\\;,nN])/g, (_, c: string) => (c === 'n' || c === 'N' ? '\n' : c))
}

/** Dia do prazo no fuso do usuário. Meia-noite em ponto conta como o dia anterior. */
export function diaDoPrazo(inicio: string, fuso: string): Dia {
  if (inicio.length === 10) return inicio
  const partes = new Intl.DateTimeFormat('sv-SE', { timeZone: fuso, dateStyle: 'short', timeStyle: 'medium' })
    .format(new Date(inicio))
    .split(' ') as [string, string]
  if (partes[1] !== '00:00:00') return partes[0]
  const d = new Date(`${partes[0]}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

// shortcut: o .ics não diz se é prova; adivinha pelo título. Trocar se o feed trouxer o tipo do módulo.
export function tipoDaAtividade(titulo: string): 'prova' | 'trabalho' {
  return /prova|exame|question[aá]rio|quiz/i.test(titulo) ? 'prova' : 'trabalho'
}

// ------------------------------------------------------------ diferença

/** Entrega importada do Moodle, como está no banco. */
export interface Importada {
  id: string
  external_id: string
  title: string
  course: string | null
  kind: 'trabalho' | 'prova'
  due_date: Dia
  moodle_due_date: Dia
  moodle_modified: string | null
  cancelled_at: string | null
  hidden_at: string | null // oculta pelo usuário: atualiza em silêncio, sem aviso
  user_edited: string[]
}

type Campos = Partial<Pick<Importada, 'title' | 'course' | 'kind' | 'due_date' | 'moodle_due_date' | 'moodle_modified'>> & {
  cancelled_at?: string | null
}

export interface Mudanca {
  tipo: 'nova' | 'data_alterada' | 'cancelada'
  disciplina: string | null
  titulo: string
  dia: Dia
  diaAntigo?: Dia
}

export interface Plano {
  inserir: { external_id: string; title: string; course: string | null; kind: 'trabalho' | 'prova'; due_date: Dia; moodle_due_date: Dia; moodle_modified: string | null }[]
  atualizar: { id: string; campos: Campos }[]
  mudancas: Mudanca[]
}

const EDITAVEIS = ['title', 'course', 'kind', 'due_date'] as const

export function planejar(existentes: Importada[], feed: EventoIcs[], fuso: string, hoje: Dia, agoraIso: string): Plano {
  const plano: Plano = { inserir: [], atualizar: [], mudancas: [] }
  const porUid = new Map(existentes.map((e) => [e.external_id, e]))
  const noFeed = new Set<string>()
  let fimDaJanela: Dia | null = null

  for (const ev of feed) {
    if (noFeed.has(ev.uid)) continue
    noFeed.add(ev.uid)
    const dia = diaDoPrazo(ev.inicio, fuso)
    if (!fimDaJanela || dia > fimDaJanela) fimDaJanela = dia
    const doMoodle = { title: ev.titulo, course: ev.disciplina, kind: tipoDaAtividade(ev.titulo), due_date: dia }
    const atual = porUid.get(ev.uid)

    if (!atual) {
      plano.inserir.push({ external_id: ev.uid, ...doMoodle, moodle_due_date: dia, moodle_modified: ev.modificado })
      plano.mudancas.push({ tipo: 'nova', disciplina: ev.disciplina, titulo: ev.titulo, dia })
      continue
    }
    const reaberta = atual.cancelled_at !== null
    if (!reaberta && ev.modificado !== null && ev.modificado === atual.moodle_modified) continue

    const campos: Campos = {}
    for (const k of EDITAVEIS) {
      if (!atual.user_edited.includes(k) && atual[k] !== doMoodle[k]) Object.assign(campos, { [k]: doMoodle[k] })
    }
    if (dia !== atual.moodle_due_date) campos.moodle_due_date = dia
    if (ev.modificado !== atual.moodle_modified) campos.moodle_modified = ev.modificado
    if (reaberta) campos.cancelled_at = null
    if (Object.keys(campos).length) plano.atualizar.push({ id: atual.id, campos })

    if (atual.hidden_at) continue
    if (reaberta) plano.mudancas.push({ tipo: 'nova', disciplina: ev.disciplina, titulo: ev.titulo, dia })
    else if (dia !== atual.moodle_due_date)
      plano.mudancas.push({ tipo: 'data_alterada', disciplina: ev.disciplina, titulo: ev.titulo, dia, diaAntigo: atual.moodle_due_date })
  }

  // Sumiu do feed: só é cancelamento se ainda está por vir e dentro da janela que o feed cobre.
  if (fimDaJanela) {
    for (const e of existentes) {
      if (noFeed.has(e.external_id) || e.cancelled_at) continue
      if (e.moodle_due_date >= hoje && e.moodle_due_date <= fimDaJanela) {
        plano.atualizar.push({ id: e.id, campos: { cancelled_at: agoraIso } })
        if (!e.hidden_at) plano.mudancas.push({ tipo: 'cancelada', disciplina: e.course, titulo: e.title, dia: e.moodle_due_date })
      }
    }
  }
  return plano
}

/** Um aviso por disciplina, com as mudanças dela. */
export function agruparPorDisciplina(mudancas: Mudanca[]): { titulo: string; corpo: string }[] {
  const grupos = new Map<string, Mudanca[]>()
  for (const m of mudancas) {
    const chave = m.disciplina ?? 'Moodle'
    grupos.set(chave, [...(grupos.get(chave) ?? []), m])
  }
  return [...grupos].map(([disciplina, lista]) => ({
    titulo: disciplina,
    corpo: lista
      .map((m) =>
        m.tipo === 'nova'
          ? `Nova: ${m.titulo} (${br(m.dia)})`
          : m.tipo === 'cancelada'
            ? `Cancelada: ${m.titulo}`
            : `Data alterada: ${m.titulo} (${br(m.diaAntigo ?? '')} → ${br(m.dia)})`,
      )
      .join('\n'),
  }))
}

const br = (d: Dia) => `${d.slice(8, 10)}/${d.slice(5, 7)}`
