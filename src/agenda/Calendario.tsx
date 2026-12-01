// Calendário próprio (visual galáxia): Mês, Semana e Dia, com filtro por tipo.
// No celular o mês vira uma grade compacta com marcadores; tocar no dia abre a
// visão do dia. Clicar num item abre a edição (Editar.tsx).
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import '../galaxia.css'
import './calendario.css'
import {
  contagem, diasDaSemana, gradeDoMes, intervalo, itensPorDia, mover, nomeDoDiaCurto, nomeDoDiaLongo, tituloDaVista, TIPOS,
  type ItemDoDia, type Tipo, type Vista,
} from './calendario.ts'
import { hojeNoFuso, type Dia } from './datas.ts'
import { Editar } from './Editar.tsx'
import { aplicar, type Dados, type Executar, type ItemEditavel } from './edicao.ts'

const NOME_TIPO: Record<Tipo, string> = { entrega: 'Entregas', compromisso: 'Compromissos', habito: 'Hábitos' }
const UM_TIPO: Record<Tipo, string> = { entrega: 'Entrega', compromisso: 'Compromisso', habito: 'Hábito' }
const VISTAS: [Vista, string][] = [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']]
const CHAVE_VISTA = 'kosmos.calendario.vista'

function vistaGuardada(): Vista {
  try {
    const v = localStorage.getItem(CHAVE_VISTA)
    return v === 'semana' || v === 'dia' ? v : 'mes'
  } catch {
    return 'mes'
  }
}

export default function Calendario({ supabase, fuso }: { supabase: SupabaseClient; fuso: string }) {
  const hoje = hojeNoFuso(fuso)
  const [dia, setDia] = useState<Dia>(hoje)
  const [vista, setVistaEstado] = useState<Vista>(vistaGuardada)
  const [tipos, setTipos] = useState<ReadonlySet<Tipo>>(new Set(TIPOS))
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [editando, setEditando] = useState<ItemEditavel | null>(null)
  const { de, ate } = intervalo(dia)

  const setVista = (v: Vista) => {
    setVistaEstado(v)
    try {
      localStorage.setItem(CHAVE_VISTA, v)
    } catch {
      // sem armazenamento: só não lembra a vista
    }
  }

  const carregar = useCallback(async () => {
    const [c, e, h, r] = await Promise.all([
      // shortcut: traz todos os compromissos até o fim do intervalo e expande aqui; filtrar no banco quando forem centenas.
      supabase.from('events').select('id, title, start_date, start_time, end_time, timezone, rrule, repeat_until').lte('start_date', ate),
      supabase.from('assignments').select('id, kind, title, course, due_date, done_at, source').gte('due_date', de).lte('due_date', ate).is('cancelled_at', null).is('hidden_at', null),
      supabase.from('habits').select('id, title, per_week, minutes, remind_at').eq('archived', false),
      supabase.from('habit_logs').select('habit_id, day').gte('day', de).lte('day', ate),
    ])
    const falha = c.error ?? e.error ?? h.error ?? r.error
    if (falha) return setErro(`Não foi possível carregar: ${falha.message}. Confira a conexão e tente de novo.`)
    setErro(null)
    setDados({ compromissos: c.data ?? [], entregas: e.data ?? [], habitos: h.data ?? [], registros: r.data ?? [] })
  }, [supabase, de, ate])

  useEffect(() => {
    // buscar do banco é sincronizar com um sistema externo: uso legítimo de efeito
    // oxlint-disable-next-line react/set-state-in-effect
    carregar()
  }, [carregar])

  // Otimista: a tela muda na hora; depois confere com o banco.
  const executar: Executar = async (o, acao) => {
    setDados((d) => d && aplicar(d, o))
    const { error } = await acao
    if (error) setErro(`Não foi possível salvar: ${error.message}`)
    await carregar()
  }

  const porDia = useMemo(() => (dados ? itensPorDia(dados, de, ate, hoje, tipos) : new Map<Dia, ItemDoDia[]>()), [dados, de, ate, hoje, tipos])

  function abrir(item: ItemDoDia) {
    if (!dados) return
    const c = item.tipo === 'compromisso' ? dados.compromissos.find((x) => x.id === item.id) : undefined
    const e = item.tipo === 'entrega' ? dados.entregas.find((x) => x.id === item.id) : undefined
    const h = item.tipo === 'habito' ? dados.habitos.find((x) => x.id === item.id) : undefined
    if (c) setEditando({ tipo: 'compromisso', valor: c })
    else if (e) setEditando({ tipo: 'entrega', valor: e })
    else if (h) setEditando({ tipo: 'habito', valor: h })
  }
  const verDia = (d: Dia) => {
    setDia(d)
    setVista('dia')
  }
  const alternarTipo = (t: Tipo) =>
    setTipos((atual) => {
      const novo = new Set(atual)
      if (novo.has(t)) novo.delete(t)
      else novo.add(t)
      return novo
    })

  return (
    <div className="galaxia cal">
      <header className="cal-topo">
        <h1 aria-live="polite">{tituloDaVista(dia, vista)}</h1>
        <div className="cal-controles">
          <div className="cal-navegar" role="group" aria-label="Navegar">
            <button className="botao-secundario cal-seta" aria-label="Anterior" onClick={() => setDia(mover(dia, vista, -1))}>‹</button>
            <button className="botao-secundario" onClick={() => setDia(hoje)} disabled={dia === hoje}>Hoje</button>
            <button className="botao-secundario cal-seta" aria-label="Próximo" onClick={() => setDia(mover(dia, vista, 1))}>›</button>
          </div>
          <div className="cal-vistas" role="group" aria-label="Vista">
            {VISTAS.map(([v, rotulo]) => (
              <button key={v} aria-pressed={vista === v} onClick={() => setVista(v)}>{rotulo}</button>
            ))}
          </div>
        </div>
        <div className="cal-filtros" role="group" aria-label="Mostrar">
          {TIPOS.map((t) => (
            <button key={t} className={`cal-filtro ${t}`} aria-pressed={tipos.has(t)} onClick={() => alternarTipo(t)}>
              <span className={`cal-marca ${t}`} aria-hidden />
              {NOME_TIPO[t]}
            </button>
          ))}
        </div>
      </header>

      {erro && (
        <p role="alert" className="cal-erro">
          {erro} <button className="botao-secundario" onClick={() => carregar()}>Tentar de novo</button>
        </p>
      )}
      {!dados && !erro && <p className="cal-carregando" role="status">Carregando calendário…</p>}

      {dados && vista === 'mes' && <Mes dia={dia} hoje={hoje} porDia={porDia} abrir={abrir} verDia={verDia} />}
      {dados && vista === 'semana' && <Semana dia={dia} hoje={hoje} porDia={porDia} abrir={abrir} verDia={verDia} />}
      {dados && vista === 'dia' && <DiaInteiro dia={dia} itens={porDia.get(dia) ?? []} abrir={abrir} />}

      {editando && (
        <Editar key={`${editando.tipo}:${editando.valor.id}`} supabase={supabase} hoje={hoje} item={editando} executar={executar} aoFechar={() => setEditando(null)} />
      )}
    </div>
  )
}

interface PropsGrade {
  dia: Dia
  hoje: Dia
  porDia: Map<Dia, ItemDoDia[]>
  abrir: (i: ItemDoDia) => void
  verDia: (d: Dia) => void
}

function Item({ item, abrir, comHora }: { item: ItemDoDia; abrir: (i: ItemDoDia) => void; comHora?: boolean }) {
  return (
    <button className={`evento ${item.tipo} ${item.feito ? 'feito' : ''}`} title={item.titulo} onClick={() => abrir(item)}>
      <span className="sr-only">{UM_TIPO[item.tipo]}{item.feito ? ', feito' : ''}: </span>
      {comHora && item.hora && <span className="cal-hora">{item.hora} </span>}
      {item.titulo}
    </button>
  )
}

const MAX_NA_CELULA = 3

function Mes({ dia, hoje, porDia, abrir, verDia }: PropsGrade) {
  const mes = dia.slice(0, 7)
  return (
    <section className="superficie cal-mes" aria-label={tituloDaVista(dia, 'mes')}>
      <div className="cal-cabeca-semana" aria-hidden>
        {diasDaSemana(dia).map((d) => <span key={d}>{nomeDoDiaCurto(d)}</span>)}
      </div>
      {gradeDoMes(dia).map((semana) => (
        <div key={semana[0]} className="cal-linha">
          {semana.map((d) => {
            const itens = porDia.get(d) ?? []
            const classes = ['cal-celula', d.slice(0, 7) !== mes && 'fora', d === hoje && 'hoje', d === dia && 'escolhido'].filter(Boolean).join(' ')
            return (
              <div key={d} className={classes}>
                {/* o número abre o dia; no celular a célula inteira é esse botão */}
                <button className="cal-numero" aria-label={`${nomeDoDiaLongo(d)}: ${contagem(itens)}. Abrir o dia`} aria-current={d === hoje ? 'date' : undefined} onClick={() => verDia(d)}>
                  <span>{Number(d.slice(8))}</span>
                  <span className="cal-marcas" aria-hidden>
                    {TIPOS.filter((t) => itens.some((i) => i.tipo === t)).map((t) => <span key={t} className={`cal-marca ${t}`} />)}
                  </span>
                </button>
                <div className="cal-itens">
                  {itens.slice(0, MAX_NA_CELULA).map((i) => <Item key={i.chave} item={i} abrir={abrir} comHora />)}
                  {itens.length > MAX_NA_CELULA && (
                    <button className="cal-mais" onClick={() => verDia(d)}>+{itens.length - MAX_NA_CELULA} no dia</button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ))}
    </section>
  )
}

function Semana({ dia, hoje, porDia, abrir, verDia }: PropsGrade) {
  return (
    <section className="superficie">
      <ol className="semana">
        {diasDaSemana(dia).map((d) => {
          const itens = porDia.get(d) ?? []
          return (
            <li key={d} className={d === hoje ? 'dia hoje' : 'dia'} aria-current={d === hoje ? 'date' : undefined}>
              <button className="dia-cabeca" onClick={() => verDia(d)} aria-label={`${nomeDoDiaLongo(d)}: ${contagem(itens)}. Abrir o dia`}>
                <span className="dia-nome">{nomeDoDiaCurto(d)}</span>
                <span className="dia-numero">{Number(d.slice(8))}</span>
                {d === hoje && <span className="selo">hoje</span>}
              </button>
              <div className="dia-itens">
                {itens.map((i) => <Item key={i.chave} item={i} abrir={abrir} comHora />)}
                {itens.length === 0 && <span className="livre">livre</span>}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

const rotuloHorario = (i: ItemDoDia | undefined) => (!i ? null : i.hora ? (i.fim ? `${i.hora}–${i.fim}` : i.hora) : 'dia todo')

function DiaInteiro({ dia, itens, abrir }: { dia: Dia; itens: ItemDoDia[]; abrir: (i: ItemDoDia) => void }) {
  return (
    <section className="superficie cal-dia" aria-label={nomeDoDiaLongo(dia)}>
      {itens.length > 0 && <p className="quando">{contagem(itens)}</p>}
      {itens.length === 0 && <p className="livre cal-vazio">Nada para este dia. Use “+ Entrega”, “+ Compromisso” ou “+ Hábito” na tela Hoje.</p>}
      <ol className="cal-lista">
        {itens.map((i, n) => (
          <li key={i.chave}>
            <button className={`cal-linha-dia ${i.feito ? 'feito' : ''}`} onClick={() => abrir(i)}>
              {/* o horário aparece só quando muda: os itens do mesmo horário ficam agrupados */}
              <span className="cal-horario">{rotuloHorario(i) !== rotuloHorario(itens[n - 1]) && rotuloHorario(i)}</span>
              <span className={`marca-tipo ${i.tipo}`}>{UM_TIPO[i.tipo]}</span>
              <span className="cal-texto">
                <span className="titulo-item">{i.titulo}</span>
                {(i.detalhe || i.recorrente || i.feito) && (
                  <span className="quando">{[i.detalhe, i.recorrente && 'repete', i.feito && 'feito'].filter(Boolean).join(', ')}</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
