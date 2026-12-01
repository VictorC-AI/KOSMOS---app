// Conteúdo fictício de cada seção, só para julgar o visual.
import type { ReactNode } from 'react'
import type { Secao } from './planetas.ts'

type Tipo = 'entrega' | 'compromisso' | 'habito'
const NOME_TIPO: Record<Tipo, string> = { entrega: 'Entrega', compromisso: 'Compromisso', habito: 'Hábito' }

export function Conteudo({ secao }: { secao: Secao }) {
  if (secao === 'hoje') return <Hoje />
  if (secao === 'calendario') return <Semana />
  if (secao === 'habitos') return <Habitos />
  return <Avisos />
}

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

function Hoje() {
  return (
    <>
      <Cabecalho destaque titulo="Boa noite, Victor" resumo="Duas entregas e um compromisso hoje. Uma entrega vence às 23:59.">
        <button className="botao-primario">Adicionar entrega</button>
        <button className="botao-secundario">Adicionar compromisso</button>
      </Cabecalho>
      <div className="grade-hoje">
        <section className="superficie">
          <h2>Agora</h2>
          <ul className="lista">
            <Item tipo="entrega" titulo="Lista 4 de Cálculo II" quando="até 23:59" />
            <Item tipo="compromisso" titulo="Dentista" quando="16:00" />
            <Item tipo="entrega" titulo="Relatório de Engenharia de Software" quando="até 23:59" />
          </ul>
        </section>
        <section className="superficie">
          <h2>Hábitos de hoje</h2>
          <ul className="lista">
            <Item tipo="habito" titulo="Ler 20 minutos" quando="falta" />
            <Item tipo="habito" titulo="Corrida" quando="feito" />
          </ul>
        </section>
      </div>
    </>
  )
}

const DIAS: { dia: string; n: number; hoje?: boolean; itens: [Tipo, string][] }[] = [
  { dia: 'seg', n: 30, itens: [] },
  { dia: 'ter', n: 1, hoje: true, itens: [['entrega', 'Lista 4'], ['compromisso', 'Dentista 16:00']] },
  { dia: 'qua', n: 2, itens: [['habito', 'Corrida']] },
  { dia: 'qui', n: 3, itens: [['compromisso', 'Grupo de estudo 19:00']] },
  { dia: 'sex', n: 4, itens: [['entrega', 'Relatório ES'], ['habito', 'Corrida']] },
  { dia: 'sáb', n: 5, itens: [] },
  { dia: 'dom', n: 6, itens: [['habito', 'Corrida']] },
]

function Semana() {
  return (
    <>
      <Cabecalho titulo="Semana de 30/11 a 6/12" resumo="Duas entregas, dois compromissos e três corridas.">
        <button className="botao-secundario">Semana anterior</button>
        <button className="botao-secundario">Próxima semana</button>
      </Cabecalho>
      <section className="superficie">
        <ol className="semana">
          {DIAS.map((d) => (
            <li key={d.n} className={d.hoje ? 'dia hoje' : 'dia'} aria-current={d.hoje ? 'date' : undefined}>
              <p className="dia-cabeca">
                <span className="dia-nome">{d.dia}</span>
                <span className="dia-numero">{d.n}</span>
                {d.hoje && <span className="selo">hoje</span>}
              </p>
              <ul className="dia-itens">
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
    </>
  )
}

const HABITOS = [
  { nome: 'Corrida', meta: 3, feitos: [true, false, true, false, false, false, false] },
  { nome: 'Ler 20 minutos', meta: 5, feitos: [true, true, false, true, true, false, false] },
  { nome: 'Estudar inglês', meta: 4, feitos: [false, true, false, false, false, false, false] },
]

function Habitos() {
  return (
    <>
      <Cabecalho titulo="Hábitos desta semana" resumo="Ler 20 minutos está a uma vez da meta." />
      <ul className="grade-habitos">
        {HABITOS.map((h) => {
          const n = h.feitos.filter(Boolean).length
          return (
            <li key={h.nome} className="superficie cartao-habito">
              <div className="habito-linha">
                <h2>{h.nome}</h2>
                <span className="quando">{n} de {h.meta}</span>
              </div>
              {/* uma "fase da lua" por dia: cheia = feito */}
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
    </>
  )
}

function Avisos() {
  return (
    <>
      <Cabecalho titulo="2 avisos novos" resumo="Mudanças do Moodle e lembretes de prazo.">
        <button className="botao-secundario">Marcar todos como lidos</button>
      </Cabecalho>
      <section className="superficie">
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
    </>
  )
}
