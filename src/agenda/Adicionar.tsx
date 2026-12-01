// Formulários curtos para cadastrar entregas, compromissos e hábitos.
// O user_id não é enviado: o banco preenche com a conta logada.
import { useState, type FormEvent, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { botaoPrimario, campo } from '../ui.ts'
import type { Dia } from './datas.ts'
import { lerCompromisso, lerEntrega, lerHabito } from './edicao.ts'
import type { Compromisso, Entrega, Habito } from './tipos.ts'

// Quem abre e fecha é a tela (os atalhos do topo abrem o formulário certo).
interface Abertura {
  aberto: boolean
  aoAlternar: (aberto: boolean) => void
}

interface Props extends Abertura {
  supabase: SupabaseClient
  hoje: Dia
  aoSalvar: () => void
}

function Formulario({ titulo, rotulo, salvar, children, aberto, aoAlternar }: Abertura & {
  titulo: string
  rotulo: string
  salvar: (dados: FormData) => Promise<{ error: { message: string } | null }>
  children: ReactNode
}) {
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    setEnviando(true)
    const { error } = await salvar(new FormData(form))
    setEnviando(false)
    if (error) return setErro(`Não foi possível salvar: ${error.message}`)
    setErro(null)
    form.reset()
    aoAlternar(false)
  }

  return (
    <details open={aberto} onToggle={(e) => aoAlternar(e.currentTarget.open)} className="mt-2">
      <summary className="flex min-h-11 cursor-pointer items-center text-sm text-accent-text">{titulo}</summary>
      <form onSubmit={enviar} className="grid gap-3 rounded-lg border border-border bg-surface p-3 sm:grid-cols-2">
        {children}
        {erro && <p role="alert" className="text-sm text-danger sm:col-span-2">{erro}</p>}
        <button className={`${botaoPrimario} sm:col-span-2`} disabled={enviando}>{enviando ? 'Salvando…' : rotulo}</button>
      </form>
    </details>
  )
}

export function Campo({ rotulo, children, largo }: { rotulo: string; children: ReactNode; largo?: boolean }) {
  return (
    <label className={`grid gap-1 ${largo ? 'sm:col-span-2' : ''}`}>
      <span className="text-sm text-muted">{rotulo}</span>
      {children}
    </label>
  )
}


// Campos de cada tipo: usados para adicionar (Adicionar*) e para editar (Editar.tsx).

export function CamposEntrega({ inicial, hoje }: { inicial?: Partial<Entrega>; hoje: Dia }) {
  return (
    <>
      <Campo rotulo="Título" largo><input name="title" required maxLength={200} defaultValue={inicial?.title} className={campo} /></Campo>
      <Campo rotulo="Tipo">
        <select name="kind" defaultValue={inicial?.kind ?? 'trabalho'} className={campo}><option value="trabalho">Trabalho</option><option value="prova">Prova</option></select>
      </Campo>
      <Campo rotulo="Data de entrega"><input name="due_date" type="date" required defaultValue={inicial?.due_date ?? hoje} className={campo} /></Campo>
      <Campo rotulo="Disciplina (opcional)" largo><input name="course" maxLength={100} defaultValue={inicial?.course ?? ''} className={campo} /></Campo>
    </>
  )
}

export function CamposCompromisso({ inicial, hoje }: { inicial?: Partial<Compromisso>; hoje: Dia }) {
  return (
    <>
      <Campo rotulo="Título" largo><input name="title" required maxLength={200} defaultValue={inicial?.title} className={campo} /></Campo>
      <Campo rotulo="Dia" largo><input name="start_date" type="date" required defaultValue={inicial?.start_date ?? hoje} className={campo} /></Campo>
      <Campo rotulo="Início"><input name="start_time" type="time" required defaultValue={inicial?.start_time?.slice(0, 5)} className={campo} /></Campo>
      <Campo rotulo="Fim"><input name="end_time" type="time" required defaultValue={inicial?.end_time?.slice(0, 5)} className={campo} /></Campo>
      <Campo rotulo="Repetir">
        <select name="rrule" defaultValue={inicial?.rrule ?? ''} className={campo}>
          <option value="">Não repete</option>
          <option value="FREQ=DAILY">Todo dia</option>
          <option value="FREQ=WEEKLY">Toda semana</option>
          <option value="FREQ=MONTHLY">Todo mês</option>
        </select>
      </Campo>
      <Campo rotulo="Até (opcional)"><input name="repeat_until" type="date" defaultValue={inicial?.repeat_until ?? ''} className={campo} /></Campo>
    </>
  )
}

export function CamposHabito({ inicial }: { inicial?: Partial<Habito> }) {
  return (
    <>
      <Campo rotulo="Hábito" largo><input name="title" required maxLength={100} placeholder="Ex.: Academia" defaultValue={inicial?.title} className={campo} /></Campo>
      <Campo rotulo="Vezes por semana">
        <input name="per_week" type="number" min={1} max={7} required defaultValue={inicial?.per_week ?? 7} className={campo} />
      </Campo>
      <Campo rotulo="Minutos por vez (opcional)"><input name="minutes" type="number" min={1} max={1440} defaultValue={inicial?.minutes ?? ''} className={campo} /></Campo>
      <Campo rotulo="Lembrar às (opcional)"><input name="remind_at" type="time" defaultValue={inicial?.remind_at?.slice(0, 5) ?? ''} className={campo} /></Campo>
    </>
  )
}

export function AdicionarEntrega({ supabase, hoje, aoSalvar, ...abertura }: Props) {
  return (
    <Formulario
      {...abertura}
      titulo="+ Adicionar entrega"
      rotulo="Salvar entrega"
      salvar={async (f) => {
        const r = await supabase.from('assignments').insert(lerEntrega(f))
        if (!r.error) aoSalvar()
        return r
      }}
    >
      <CamposEntrega hoje={hoje} />
    </Formulario>
  )
}

export function AdicionarCompromisso({ supabase, hoje, aoSalvar, fuso, ...abertura }: Props & { fuso: string }) {
  return (
    <Formulario
      {...abertura}
      titulo="+ Adicionar compromisso"
      rotulo="Salvar compromisso"
      salvar={async (f) => {
        const r = await supabase.from('events').insert({ ...lerCompromisso(f), timezone: fuso })
        if (!r.error) aoSalvar()
        return r
      }}
    >
      <CamposCompromisso hoje={hoje} />
    </Formulario>
  )
}

export function AdicionarHabito({ supabase, aoSalvar, ...abertura }: Omit<Props, 'hoje'>) {
  return (
    <Formulario
      {...abertura}
      titulo="+ Adicionar hábito"
      rotulo="Salvar hábito"
      salvar={async (f) => {
        const r = await supabase.from('habits').insert(lerHabito(f))
        if (!r.error) aoSalvar()
        return r
      }}
    >
      <CamposHabito />
    </Formulario>
  )
}
