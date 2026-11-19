import { useCallback, useEffect, useState } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { campo } from '../ui.ts'

type Tipo = 'moodle' | 'lembrete' | 'habito'
const TIPOS: [Tipo, string][] = [
  ['moodle', 'Mudanças do Moodle'],
  ['lembrete', 'Lembretes de entrega'],
  ['habito', 'Lembretes de hábito'],
]

interface Perfil {
  quiet_start: string | null
  quiet_end: string | null
  notify_off: Tipo[]
}
interface HabitoHorario {
  id: string
  title: string
  remind_at: string | null
}

const hhmm = (t: string | null) => (t ? t.slice(0, 5) : '')

export default function Preferencias({ supabase }: { supabase: SupabaseClient }) {
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [habitos, setHabitos] = useState<HabitoHorario[]>([])
  const [mensagem, setMensagem] = useState<{ texto: string; ok: boolean } | null>(null)

  const carregar = useCallback(async () => {
    const [p, h] = await Promise.all([
      supabase.from('profiles').select('quiet_start, quiet_end, notify_off').single(),
      supabase.from('habits').select('id, title, remind_at').eq('archived', false).order('created_at'),
    ])
    const falha = p.error ?? h.error
    if (falha) return setMensagem({ texto: `Não foi possível ler as preferências: ${falha.message}`, ok: false })
    setPerfil(p.data)
    setHabitos(h.data ?? [])
  }, [supabase])

  useEffect(() => {
    // buscar do banco é sincronizar com um sistema externo: uso legítimo de efeito
    // oxlint-disable-next-line react/set-state-in-effect
    carregar()
  }, [carregar])

  async function salvar(acao: PromiseLike<{ error: { message: string } | null }>, ok = 'Preferências salvas.') {
    const { error } = await acao
    setMensagem(error ? { texto: `Não foi possível salvar: ${error.message}`, ok: false } : { texto: ok, ok: true })
    await carregar()
  }

  // o RLS limita ao próprio perfil; o filtro só existe porque update pede um
  const atualizarPerfil = (mudancas: Partial<Perfil>) => supabase.from('profiles').update(mudancas).not('id', 'is', null)

  if (!perfil) {
    return mensagem ? <p role="alert" className="text-sm text-danger">{mensagem.texto}</p> : <p className="text-sm text-muted">Carregando…</p>
  }
  const silencioLigado = perfil.quiet_start !== null

  return (
    <div className="grid gap-6">
      <fieldset className="grid gap-1">
        <legend className="mb-1 text-sm text-muted">Quais avisos receber (desligado: não aparece nem aqui nem no celular).</legend>
        {TIPOS.map(([tipo, rotulo]) => {
          const ligado = !perfil.notify_off.includes(tipo)
          return (
            <label key={tipo} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={ligado}
                onChange={() =>
                  salvar(atualizarPerfil({ notify_off: ligado ? [...perfil.notify_off, tipo] : perfil.notify_off.filter((t) => t !== tipo) }))
                }
              />
              {rotulo}
            </label>
          )
        })}
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm text-muted">
          Horário silencioso: nada toca no celular; os lembretes esperam e saem quando ele acaba.
        </legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="size-5 accent-accent"
            checked={silencioLigado}
            onChange={() =>
              salvar(atualizarPerfil(silencioLigado ? { quiet_start: null, quiet_end: null } : { quiet_start: '22:00', quiet_end: '07:00' }))
            }
          />
          Ativar horário silencioso
        </label>
        {silencioLigado && (
          <div className="flex flex-wrap gap-3">
            <label className="grid gap-1">
              <span className="text-sm text-muted">Das</span>
              <input
                type="time"
                required
                className={`${campo} w-36`}
                defaultValue={hhmm(perfil.quiet_start)}
                onBlur={(e) => e.target.value && e.target.value !== hhmm(perfil.quiet_start) && salvar(atualizarPerfil({ quiet_start: e.target.value }))}
              />
            </label>
            <label className="grid gap-1">
              <span className="text-sm text-muted">Até</span>
              <input
                type="time"
                required
                className={`${campo} w-36`}
                defaultValue={hhmm(perfil.quiet_end)}
                onBlur={(e) => e.target.value && e.target.value !== hhmm(perfil.quiet_end) && salvar(atualizarPerfil({ quiet_end: e.target.value }))}
              />
            </label>
          </div>
        )}
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm text-muted">Lembrete dos hábitos: um aviso por dia, no horário escolhido, se ainda não estiver feito.</legend>
        {habitos.length === 0 && <p className="text-sm text-muted">Nenhum hábito cadastrado.</p>}
        {habitos.map((h) => (
          <div key={h.id} className="flex flex-wrap items-center gap-3">
            <span className="min-w-32">{h.title}</span>
            <input
              type="time"
              aria-label={`Horário do lembrete de ${h.title}`}
              className={`${campo} w-36`}
              defaultValue={hhmm(h.remind_at)}
              onBlur={(e) =>
                e.target.value !== hhmm(h.remind_at) &&
                salvar(supabase.from('habits').update({ remind_at: e.target.value || null }).eq('id', h.id), e.target.value ? 'Lembrete salvo.' : 'Lembrete removido.')
              }
            />
            {!h.remind_at && <span className="text-sm text-muted">sem lembrete</span>}
          </div>
        ))}
      </fieldset>

      {mensagem && (
        <p role={mensagem.ok ? 'status' : 'alert'} className={`text-sm ${mensagem.ok ? 'text-success' : 'text-danger'}`}>
          {mensagem.texto}
        </p>
      )}
    </div>
  )
}
