// Conteúdo fictício de cada seção, só para julgar o visual. Datas, horários,
// saudação e resumo vêm do relógio real (fuso do navegador) pelas funções da tela Hoje.
import type { ReactNode } from 'react'
import { diasEntre, hojeNoFuso, inicioDaSemana, ocorreEm, prazo, somarDias, type Dia } from '../agenda/datas.ts'
import { FRASES } from '../agenda/frases.ts'
import { comNome, contextoDoDia, fraseDaVisita, habitosDeHoje, memoriaDoNavegador, periodoDoDia, resumoDoDia } from '../agenda/saudacao.ts'
import { dadosFicticios, type DadosFicticios } from './dados.ts'
import type { Secao } from './planetas.ts'

type Tipo = 'entrega' | 'compromisso' | 'habito'
const NOME_TIPO: Record<Tipo, string> = { entrega: 'Entrega', compromisso: 'Compromisso', habito: 'Hábito' }

interface Contexto {
  fuso: string
  hoje: Dia
  agora: Date
  dados: DadosFicticios
}

export function Conteudo({ secao, fuso, agora }: { secao: Secao; fuso: string; agora: Date }) {
  const hoje = hojeNoFuso(fuso, agora)
  const ctx: Contexto = { fuso, hoje, agora, dados: dadosFicticios(hoje, fuso) }
  if (secao === 'hoje') return <Hoje {...ctx} />
  if (secao === 'calendario') return <Semana {...ctx} />
  if (secao === 'habitos') return <Habitos {...ctx} />
  return <Avisos {...ctx} />
}

const diaMes = (d: Dia) => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`
const hora = (t: string) => t.slice(0, 5)
const diaDaSemana = (d: Dia) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('pt-BR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '')

// Cabeçalho da seção, sobre o céu (o planeta fica à direita, fora do texto).
// destaque: só a saudação da tela Hoje é grande; nas outras o título é menor.
function Cabecalho({ titulo, resumo, destaque, children }: { titulo: string; resumo?: string; destaque?: boolean; children?: ReactNode }) {
  return (
    <header className={destaque ? 'cabecalho destaque' : 'cabecalho'}>
      <h1>{titulo}</h1>
      {resumo && <p className="resumo">{resumo}</p>}
      {children && <div className="acoes">{children}</div>}
    </header>
  )
}

function Item({ tipo, titulo, quando }: { tipo: Tipo; titulo: string; quando: string }) {
  return (
    <li className="item">
      <span className={`marca-tipo ${tipo}`}>{NOME_TIPO[tipo]}</span>
      <span className="titulo-item">{titulo}</span>
      <span className="quando">{quando}</span>
    </li>
  )
}

function Hoje({ fuso, hoje, agora, dados }: Contexto) {
  const compromissosHoje = dados.compromissos.filter((c) => ocorreEm(c, hoje))
  const proximas = dados.entregas.filter((e) => !e.done_at && diasEntre(hoje, e.due_date) <= 3)
  const faltam = new Set(habitosDeHoje(dados.habitos, dados.registros, hoje).map((h) => h.id))
  const resumo = { ...dados, compromissosHoje: compromissosHoje.length }
  const frase = fraseDaVisita(FRASES, contextoDoDia(resumo, hoje, periodoDoDia(fuso, agora)), hoje, memoriaDoNavegador())
  return (
    <>
      <Cabecalho
        destaque
        titulo={comNome(frase, 'Victor')}
        resumo={resumoDoDia(resumo, hoje)}
      >
        <button className="botao-primario">Adicionar entrega</button>
        <button className="botao-secundario">Adicionar compromisso</button>
      </Cabecalho>
      <div className="grade-hoje">
        <section className="superficie">
          <h2>Agora</h2>
          <ul className="lista">
            {compromissosHoje.map((c) => (
              <Item key={c.id} tipo="compromisso" titulo={c.title} quando={`${hora(c.start_time)}–${hora(c.end_time)}`} />
            ))}
            {proximas.map((e) => (
              <Item key={e.id} tipo="entrega" titulo={e.title} quando={prazo(hoje, e.due_date).texto} />
            ))}
          </ul>
        </section>
        <section className="superficie">
          <h2>Hábitos de hoje</h2>
          <ul className="lista">
            {dados.habitos.map((h) => (
              <Item key={h.id} tipo="habito" titulo={h.title} quando={faltam.has(h.id) ? 'falta' : 'em dia'} />
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}

function semanaDe(hoje: Dia): Dia[] {
  const seg = inicioDaSemana(hoje)
  return Array.from({ length: 7 }, (_, i) => somarDias(seg, i))
}

function Semana({ hoje, dados }: Contexto) {
  const dias = semanaDe(hoje)
  const doDia = (dia: Dia): [Tipo, string][] => [
    ...dados.compromissos.filter((c) => ocorreEm(c, dia)).map((c): [Tipo, string] => ['compromisso', `${c.title} ${hora(c.start_time)}`]),
    ...dados.entregas.filter((e) => e.due_date === dia).map((e): [Tipo, string] => ['entrega', e.title]),
    ...dados.registros.filter((r) => r.day === dia).map((r): [Tipo, string] => ['habito', dados.habitos.find((h) => h.id === r.habit_id)?.title ?? 'Hábito']),
  ]
  const itens = dias.map(doDia)
  const conta = (t: Tipo) => itens.flat().filter(([x]) => x === t).length
  return (
    <>
      <Cabecalho
        titulo={`Semana de ${diaMes(dias[0]!)} a ${diaMes(dias[6]!)}`}
        resumo={`${conta('entrega')} entregas, ${conta('compromisso')} compromissos e ${conta('habito')} hábitos feitos.`}
      >
        <button className="botao-secundario">Semana anterior</button>
        <button className="botao-secundario">Próxima semana</button>
      </Cabecalho>
      <section className="superficie">
        <ol className="semana">
          {dias.map((dia, i) => {
            const eHoje = dia === hoje
            return (
              <li key={dia} className={eHoje ? 'dia hoje' : 'dia'} aria-current={eHoje ? 'date' : undefined}>
                <p className="dia-cabeca">
                  <span className="dia-nome">{diaDaSemana(dia)}</span>
                  <span className="dia-numero">{Number(dia.slice(8))}</span>
                  {eHoje && <span className="selo">hoje</span>}
                </p>
                <ul className="dia-itens">
                  {itens[i]!.map(([t, nome]) => (
                    <li key={`${t}${nome}`} className={`evento ${t}`}>
                      <span className="sr-only">{NOME_TIPO[t]}: </span>
                      {nome}
                    </li>
                  ))}
                  {itens[i]!.length === 0 && <li className="livre">livre</li>}
                </ul>
              </li>
            )
          })}
        </ol>
      </section>
    </>
  )
}

function Habitos({ hoje, dados }: Contexto) {
  const dias = semanaDe(hoje)
  const linhas = dados.habitos.map((h) => {
    const feitos = dias.map((dia) => dados.registros.some((r) => r.habit_id === h.id && r.day === dia))
    return { h, feitos, n: feitos.filter(Boolean).length }
  })
  const perto = linhas.filter((l) => l.n < l.h.per_week).sort((a, b) => a.h.per_week - a.n - (b.h.per_week - b.n))[0]
  const falta = perto ? perto.h.per_week - perto.n : 0
  return (
    <>
      <Cabecalho
        titulo="Hábitos desta semana"
        resumo={perto ? `${perto.h.title} está a ${falta} ${falta === 1 ? 'vez' : 'vezes'} da meta.` : 'Todas as metas da semana batidas.'}
      />
      <ul className="grade-habitos">
        {linhas.map(({ h, feitos, n }) => (
          <li key={h.id} className="superficie cartao-habito">
            <div className="habito-linha">
              <h2>{h.title}</h2>
              <span className="quando">{n} de {h.per_week}</span>
            </div>
            {/* uma "fase da lua" por dia: cheia = feito */}
            <ol className="fases" aria-label={`${n} de ${h.per_week} dias feitos`}>
              {feitos.map((f, i) => (
                <li key={dias[i]} className={f ? 'fase feita' : 'fase'} title={`${diaDaSemana(dias[i]!)}: ${f ? 'feito' : 'não feito'}`} />
              ))}
            </ol>
            <button className="botao-secundario">Marcar hoje</button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Avisos({ hoje, dados }: Contexto) {
  const [lista4, relatorio, , projeto] = dados.entregas
  return (
    <>
      <Cabecalho titulo="2 avisos novos" resumo="Mudanças do Moodle e lembretes de prazo.">
        <button className="botao-secundario">Marcar todos como lidos</button>
      </Cabecalho>
      <section className="superficie">
        <ul className="lista">
          <li className="aviso">
            <span className="selo">Novo</span>
            <span className="titulo-item">Data alterada: {lista4!.title}</span>
            <span className="quando">O Moodle mudou o prazo para {diaMes(lista4!.due_date)}: {prazo(hoje, lista4!.due_date).texto}</span>
          </li>
          <li className="aviso">
            <span className="selo">Novo</span>
            <span className="titulo-item">Nova entrega: {projeto!.title}</span>
            <span className="quando">até {diaMes(projeto!.due_date)}</span>
          </li>
          <li className="aviso">
            <span className="titulo-item">Lembrete: {relatorio!.title}</span>
            <span className="quando">{prazo(hoje, relatorio!.due_date).texto}</span>
          </li>
        </ul>
      </section>
    </>
  )
}
