import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { botaoFantasma, botaoPrimario, campo } from '../ui.ts'
import { AdicionarCompromisso, AdicionarEntrega, AdicionarHabito } from './Adicionar.tsx'
import { Editar } from './Editar.tsx'
import { aplicar, type Dados, type Executar, type ItemEditavel } from './edicao.ts'
import { hojeNoFuso, inicioDaSemana, ocorreEm, prazo } from './datas.ts'
import { FRASES } from './frases.ts'
import { comNome, contextoDoDia, fraseDaVisita, memoriaDoNavegador, periodoDoDia, resumoDoDia } from './saudacao.ts'

export type { Dados }

export default function Hoje({ supabase, fuso, nome, aoMudarNome }: {
  supabase: SupabaseClient
  fuso: string
  nome: string | null
  aoMudarNome: (nome: string) => void
}) {
  const hoje = hojeNoFuso(fuso)
  const [dados, setDados] = useState<Dados | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    const [h, r, c, e] = await Promise.all([
      supabase.from('habits').select('id, title, per_week, minutes, remind_at').eq('archived', false).order('created_at'),
      supabase.from('habit_logs').select('habit_id, day').gte('day', inicioDaSemana(hoje)),
      // shortcut: traz todos os compromissos e filtra aqui; filtrar no banco quando forem centenas.
      supabase.from('events').select('id, title, start_date, start_time, end_time, timezone, rrule, repeat_until').lte('start_date', hoje),
      supabase.from('assignments').select('id, kind, title, course, due_date, done_at, source').is('done_at', null).is('cancelled_at', null).is('hidden_at', null).order('due_date').limit(20),
    ])
    const falha = h.error ?? r.error ?? c.error ?? e.error
    if (falha) return setErro(`Não foi possível carregar: ${falha.message}. Confira a conexão e recarregue a página.`)
    setErro(null)
    setDados({ habitos: h.data ?? [], registros: r.data ?? [], compromissos: c.data ?? [], entregas: e.data ?? [] })
  }, [supabase, hoje])

  useEffect(() => {
    // buscar do banco é sincronizar com um sistema externo: uso legítimo de efeito
    // oxlint-disable-next-line react/set-state-in-effect
    carregar()
  }, [carregar])

  // Erros de ação aparecem no topo; depois recarrega para refletir o banco.
  // `antes` muda a tela na hora (otimista); se o banco recusar, o recarregar desfaz.
  async function agir(acao: PromiseLike<{ error: { message: string } | null }>, antes?: (d: Dados) => Dados) {
    if (antes) setDados((d) => d && antes(d))
    const { error } = await acao
    if (error) setErro(`Não foi possível salvar: ${error.message}`)
    await carregar()
  }
  const executar: Executar = (o, acao) => agir(acao, (d) => aplicar(d, o))

  if (erro && !dados) return <p role="alert" className="text-danger">{erro}</p>
  if (!dados) return <p className="text-muted">Carregando…</p>
  return (
    <PainelHoje supabase={supabase} fuso={fuso} hoje={hoje} nome={nome} aoMudarNome={aoMudarNome} dados={dados} erro={erro} agir={agir} executar={executar} aoSalvar={carregar} />
  )
}

interface PropsPainel {
  supabase: SupabaseClient
  fuso: string
  hoje: string
  nome: string | null
  aoMudarNome: (nome: string) => void
  /** só nos testes: a hora da saudação */
  agora?: Date
  dados: Dados
  erro: string | null
  agir: (acao: PromiseLike<{ error: { message: string } | null }>, antes?: (d: Dados) => Dados) => void
  executar: Executar
  aoSalvar: () => void
}

/** Só desenha: recebe os dados prontos (assim dá para testar sem banco). */
type Tipo = 'entrega' | 'compromisso' | 'habito'
const ATALHOS: [Tipo, string][] = [
  ['entrega', '+ Entrega'],
  ['compromisso', '+ Compromisso'],
  ['habito', '+ Hábito'],
]

export function PainelHoje({ supabase, fuso, hoje, nome, aoMudarNome, agora, dados, erro, agir, executar, aoSalvar }: PropsPainel) {
  const [aberto, setAberto] = useState<Tipo | null>(null)
  const [editando, setEditando] = useState<ItemEditavel | null>(null)
  const doDia = dados.compromissos
    .filter((c) => ocorreEm(c, hoje))
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
  const props = { supabase, hoje, aoSalvar }
  const resumo = { habitos: dados.habitos, registros: dados.registros, entregas: dados.entregas, compromissosHoje: doDia.length }
  // a frase da visita fica guardada no navegador: não muda a cada clique
  const contexto = contextoDoDia(resumo, hoje, periodoDoDia(fuso, agora))
  const abertura = (t: Tipo) => ({
    aberto: aberto === t,
    aoAlternar: (abrir: boolean) => setAberto((atual) => (abrir ? t : atual === t ? null : atual)),
  })

  // Atalho: abre o formulário, rola até ele e põe o cursor no primeiro campo.
  function abrir(t: Tipo) {
    setAberto(t)
    requestAnimationFrame(() => {
      const alvo = document.getElementById(`adicionar-${t}`)
      const semMovimento = matchMedia('(prefers-reduced-motion: reduce)').matches
      alvo?.scrollIntoView({ behavior: semMovimento ? 'auto' : 'smooth', block: 'center' })
      alvo?.querySelector('input')?.focus({ preventScroll: true })
    })
  }

  return (
    <div className="conteudo">
      <header className="cabecalho destaque">
        <p className="text-sm text-muted">{formatarDia(hoje)}</p>
        <h1>{comNome(fraseDaVisita(FRASES, contexto, hoje, memoriaDoNavegador()), nome)}</h1>
        <p className="resumo">{resumoDoDia(resumo, hoje)}</p>
        {!nome && <DefinirNome supabase={supabase} aoSalvar={aoMudarNome} />}
        <nav aria-label="Adicionar" className="acoes">
          {ATALHOS.map(([t, rotulo]) => (
            <button key={t} className="botao-secundario" onClick={() => abrir(t)}>
              {rotulo}
            </button>
          ))}
        </nav>
      </header>
      {erro && <p role="alert" className="text-sm text-danger">{erro}</p>}



      <div className="grade-2">
        <div className="conteudo">
          <Secao titulo="Próximas entregas">
            {dados.entregas.length === 0 && <Vazio>Nenhuma entrega pendente.</Vazio>}
            <ul className="grid gap-2">
              {dados.entregas.map((e) => {
                const p = prazo(hoje, e.due_date)
                return (
                  <li
                    key={e.id}
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border-l-4 bg-surface-raised px-3 py-2 ${p.urgente ? 'border-warning' : 'border-tipo-entrega'}`}
                  >
                    <span className="font-mono text-sm text-muted">{formatarDia(e.due_date)}</span>
                    <button className="min-h-11 text-left hover:underline" onClick={() => setEditando({ tipo: 'entrega', valor: e })}>
                      <span className="text-xs uppercase text-muted">{e.kind} · </span>
                      {e.title}
                      {e.course && <span className="text-muted"> · {e.course}</span>}
                    </button>
                    <span className={`text-sm ${p.urgente ? 'font-semibold text-warning' : 'text-muted'}`}>
                      {p.urgente && '⚠ '}{p.texto}
                    </span>
                    <button
                      className={`${botaoFantasma} ml-auto`}
                      onClick={() =>
                        agir(supabase.from('assignments').update({ done_at: new Date().toISOString() }).eq('id', e.id), (d) => ({
                          ...d,
                          entregas: d.entregas.filter((x) => x.id !== e.id),
                        }))
                      }
                    >
                      Marcar como entregue
                    </button>
                  </li>
                )
              })}
            </ul>
            <div id="adicionar-entrega">
              <AdicionarEntrega {...props} {...abertura('entrega')} />
            </div>
          </Secao>
          <Secao titulo="Compromissos de hoje">
            {doDia.length === 0 && <Vazio>Nada marcado para hoje.</Vazio>}
            <ul className="grid gap-2">
              {doDia.map((c) => (
                <li key={c.id}>
                  <button
                    className="flex w-full items-baseline gap-3 rounded-lg border-l-4 border-tipo-compromisso bg-surface-raised px-3 py-2 text-left hover:bg-surface-raised"
                    onClick={() => setEditando({ tipo: 'compromisso', valor: c })}
                  >
                    <span className="font-mono text-sm text-muted">{c.start_time.slice(0, 5)}–{c.end_time.slice(0, 5)}</span>
                    <span>{c.title}</span>
                    {c.rrule && <span className="ml-auto text-xs text-muted">repete</span>}
                  </button>
                </li>
              ))}
            </ul>
            <div id="adicionar-compromisso">
              <AdicionarCompromisso {...props} fuso={fuso} {...abertura('compromisso')} />
            </div>
          </Secao>
        </div>
        <Secao titulo="Hábitos">
          {dados.habitos.length === 0 && <Vazio>Nenhum hábito ainda. Que tal "Academia, 3 vezes por semana"?</Vazio>}
          <ul className="grid gap-1">
            {dados.habitos.map((h) => {
              const feitoHoje = dados.registros.some((r) => r.habit_id === h.id && r.day === hoje)
              const naSemana = dados.registros.filter((r) => r.habit_id === h.id).length
              return (
                <li key={h.id} className="flex min-h-11 items-center gap-3 rounded-lg px-2 hover:bg-surface-raised">
                    <input
                      type="checkbox"
                      aria-label={`${h.title}: feito hoje`}
                      className="size-5 shrink-0 accent-accent"
                      checked={feitoHoje}
                      onChange={() =>
                        agir(
                          feitoHoje
                            ? supabase.from('habit_logs').delete().eq('habit_id', h.id).eq('day', hoje)
                            : supabase.from('habit_logs').insert({ habit_id: h.id, day: hoje }),
                          (d) => ({
                            ...d,
                            registros: feitoHoje
                              ? d.registros.filter((r) => !(r.habit_id === h.id && r.day === hoje))
                              : [...d.registros, { habit_id: h.id, day: hoje }],
                          }),
                        )
                      }
                    />
                    <button className={`min-h-11 text-left hover:underline ${feitoHoje ? 'text-muted line-through' : ''}`} onClick={() => setEditando({ tipo: 'habito', valor: h })}>
                      {h.title}
                      {h.minutes && <span className="text-muted"> · {h.minutes} min</span>}
                    </button>
                    {h.per_week < 7 && (
                      <span className={`ml-auto font-mono text-sm ${naSemana >= h.per_week ? 'text-success' : 'text-muted'}`}>
                        {naSemana}/{h.per_week} na semana{naSemana >= h.per_week && ' ✓'}
                      </span>
                    )}
                </li>
              )
            })}
          </ul>
          <div id="adicionar-habito">
            <AdicionarHabito {...props} {...abertura('habito')} />
          </div>
        </Secao>
      </div>
      {editando && (
        <Editar key={`${editando.tipo}:${editando.valor.id}`} supabase={supabase} hoje={hoje} item={editando} executar={executar} aoFechar={() => setEditando(null)} />
      )}
    </div>
  )
}

// Conta criada antes do campo de nome: pergunta uma vez, aqui mesmo.
function DefinirNome({ supabase, aoSalvar }: { supabase: SupabaseClient; aoSalvar: (nome: string) => void }) {
  const [erro, setErro] = useState<string | null>(null)
  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const nome = String(new FormData(e.currentTarget).get('nome') ?? '').trim()
    if (!nome) return
    // o RLS limita ao próprio perfil; o filtro só existe porque update pede um
    const { error } = await supabase.from('profiles').update({ display_name: nome }).not('id', 'is', null)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    aoSalvar(nome)
  }
  return (
    <form onSubmit={salvar} className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1">
        <span className="text-sm text-muted">Como quer ser chamado?</span>
        <input name="nome" required maxLength={60} className={`${campo} w-56`} />
      </label>
      <button className={botaoPrimario}>Salvar nome</button>
      {erro && <p role="alert" className="w-full text-sm text-danger">{erro}</p>}
    </form>
  )
}

// Cartão sólido (visual galáxia): o conteúdo nunca fica direto sobre o céu.
function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="superficie pb-4">
      <h2 className="mb-3">{titulo}</h2>
      {children}
    </section>
  )
}

function Vazio({ children }: { children: ReactNode }) {
  return <p className="py-2 text-sm text-muted">{children}</p>
}

// '2026-11-18' -> 'qua, 18/11' (meio-dia UTC para o fuso do aparelho não mudar o dia)
function formatarDia(d: string): string {
  return new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' })
}
