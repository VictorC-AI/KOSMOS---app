// Conteúdo fictício de cada seção, só para julgar o visual.
import type { Secao } from './planetas.ts'

type Tipo = 'entrega' | 'compromisso' | 'habito'
const NOME_TIPO: Record<Tipo, string> = { entrega: 'Entrega', compromisso: 'Compromisso', habito: 'Hábito' }

export function Conteudo({ secao }: { secao: Secao }) {
  if (secao === 'hoje') return <Hoje />
  if (secao === 'calendario') return <Semana />
  if (secao === 'habitos') return <Habitos />
  return <Avisos />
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

function Hoje() {
  return (
    <>
      <section className="bloco">
        <h2>Boa noite, Victor</h2>
        <p className="resumo">Duas entregas e um compromisso hoje. Uma entrega vence às 23:59.</p>
        <div className="acoes">
          <button className="botao-primario">Adicionar entrega</button>
          <button className="botao-secundario">Adicionar compromisso</button>
        </div>
      </section>
      <section className="bloco">
        <h3>Agora</h3>
        <ul className="lista">
          <Item tipo="entrega" titulo="Lista 4 de Cálculo II" quando="até 23:59" />
          <Item tipo="compromisso" titulo="Dentista" quando="16:00" />
          <Item tipo="entrega" titulo="Relatório de Engenharia de Software" quando="até 23:59" />
          <Item tipo="habito" titulo="Ler 20 minutos" quando="falta hoje" />
        </ul>
      </section>
    </>
  )
}

const DIAS = [
  { dia: 'seg', n: 30, itens: [] as [Tipo, string][] },
  { dia: 'ter', n: 1, hoje: true, itens: [['entrega', 'Lista 4'], ['compromisso', 'Dentista']] as [Tipo, string][] },
  { dia: 'qua', n: 2, itens: [['habito', 'Corrida']] as [Tipo, string][] },
  { dia: 'qui', n: 3, itens: [['compromisso', 'Grupo de estudo']] as [Tipo, string][] },
  { dia: 'sex', n: 4, itens: [['entrega', 'Relatório ES'], ['habito', 'Corrida']] as [Tipo, string][] },
  { dia: 'sáb', n: 5, itens: [] as [Tipo, string][] },
  { dia: 'dom', n: 6, itens: [['habito', 'Corrida']] as [Tipo, string][] },
]

function Semana() {
  return (
    <section className="bloco">
      <div className="cabeca-bloco">
        <h2>Semana de 30/11 a 6/12</h2>
        <button className="botao-secundario">Ver mês</button>
      </div>
      <ol className="semana">
        {DIAS.map((d) => (
          <li key={d.n} className={d.hoje ? 'dia hoje' : 'dia'} aria-current={d.hoje ? 'date' : undefined}>
            <span className="dia-nome">{d.dia}</span>
            <span className="dia-numero">{d.n}</span>
            <ul>
              {d.itens.map(([t, nome]) => (
                <li key={nome} className={`evento ${t}`}>
                  <span className="sr-only">{NOME_TIPO[t]}: </span>
                  {nome}
                </li>
              ))}
              {d.itens.length === 0 && <li className="livre">livre</li>}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  )
}

const HABITOS = [
  { nome: 'Corrida', meta: 3, feitos: [true, false, true, false, false, false, false] },
  { nome: 'Ler 20 minutos', meta: 5, feitos: [true, true, false, true, true, false, false] },
  { nome: 'Estudar inglês', meta: 4, feitos: [false, true, false, false, false, false, false] },
]

function Habitos() {
  return (
    <section className="bloco">
      <h2>Esta semana</h2>
      <ul className="lista">
        {HABITOS.map((h) => {
          const n = h.feitos.filter(Boolean).length
          return (
            <li key={h.nome} className="habito">
              <div className="habito-linha">
                <span className="titulo-item">{h.nome}</span>
                <span className="quando">{n} de {h.meta}</span>
              </div>
              <ol className="fases" aria-label={`${n} de ${h.meta} dias feitos`}>
                {h.feitos.map((f, i) => (
                  <li key={i} className={f ? 'fase feita' : 'fase'} title={f ? 'feito' : 'não feito'} />
                ))}
              </ol>
              <button className="botao-secundario">Marcar hoje</button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Avisos() {
  return (
    <section className="bloco">
      <div className="cabeca-bloco">
        <h2>Avisos</h2>
        <button className="botao-secundario">Marcar todos como lidos</button>
      </div>
      <ul className="lista">
        <li className="aviso">
          <span className="selo">Novo</span>
          <span className="titulo-item">Data alterada: Lista 4 de Cálculo II</span>
          <span className="quando">Moodle mudou de quinta para hoje, 23:59</span>
        </li>
        <li className="aviso">
          <span className="selo">Novo</span>
          <span className="titulo-item">Nova entrega em Banco de Dados</span>
          <span className="quando">Projeto 2, até 12/12</span>
        </li>
        <li className="aviso">
          <span className="titulo-item">Lembrete: Relatório de Engenharia de Software</span>
          <span className="quando">vence em 3 dias</span>
        </li>
      </ul>
    </section>
  )
}
