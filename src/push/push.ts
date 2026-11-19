// Notificações push neste aparelho: ativar, desligar e manter a inscrição
// em dia. Adaptado do LAEG (notificacoes.js), que veio da BeaCreative.
// A permissão só é pedida no toque em "Ativar", nunca sozinha. No iPhone
// só funciona com o app instalado na tela de início (iOS 16.4+).
import type { SupabaseClient } from '@supabase/supabase-js'

// Par da chave privada que fica só nos segredos do Supabase (VAPID_PRIVATE_KEY).
// Trocar esta chave invalida todas as inscrições.
export const VAPID_PUBLIC_KEY = 'BLiX_adbAFEtHcinC-N7onz_QfCH_cqFHABI6XFQwBzpTZlt8UQPN2fpZSMeavQx-bLKB8TWQff7ib3JLJqC-Qk'

export type SituacaoPush = 'ativo' | 'pode-ativar' | 'bloqueado' | 'instalar-iphone' | 'sem-suporte'

const suporta = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const ehIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
const instalado = () => matchMedia('(display-mode: standalone)').matches || ('standalone' in navigator && navigator.standalone === true)

async function inscricaoAtual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration()
  return registro ? registro.pushManager.getSubscription() : null
}

export async function situacaoPush(): Promise<SituacaoPush> {
  if (ehIos() && !instalado()) return 'instalar-iphone'
  if (!suporta()) return 'sem-suporte'
  if (Notification.permission === 'denied') return 'bloqueado'
  const inscricao = await inscricaoAtual().catch(() => null)
  return inscricao && Notification.permission === 'granted' ? 'ativo' : 'pode-ativar'
}

/** Só o tipo de aparelho vai para o banco, não o user agent inteiro. Android antes de Linux. */
export function tipoAparelho(ua: string): string {
  if (/iPhone|iPad|iPod/.test(ua)) return 'iPhone'
  if (/Android/.test(ua)) return 'Android'
  if (/Windows/.test(ua)) return 'Windows'
  if (/Macintosh|Mac OS X/.test(ua)) return 'Mac'
  if (/Linux/.test(ua)) return 'Linux'
  return 'outro'
}

function chaveDoServidor(): Uint8Array<ArrayBuffer> {
  const b64 = VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0))
}

async function registrar(supabase: SupabaseClient, inscricao: PushSubscription): Promise<void> {
  const { keys } = inscricao.toJSON()
  const { error } = await supabase.rpc('registrar_inscricao_push', {
    p_endpoint: inscricao.endpoint,
    p_p256dh: keys?.p256dh,
    p_auth: keys?.auth,
    p_device: tipoAparelho(navigator.userAgent),
  })
  if (error) throw new Error(error.message)
}

const inscrever = (registro: ServiceWorkerRegistration) =>
  registro.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: chaveDoServidor() })

// "Desligar neste aparelho" é escolha da pessoa: a renovação automática respeita.
const DESLIGADO = 'kosmos.push-desligado'
function lembrarDesligado(sim: boolean) {
  try {
    if (sim) localStorage.setItem(DESLIGADO, '1')
    else localStorage.removeItem(DESLIGADO)
  } catch {
    // sem localStorage (aba privada): a renovação segue valendo
  }
}
function foiDesligado(): boolean {
  try {
    return localStorage.getItem(DESLIGADO) === '1'
  } catch {
    return false
  }
}

/** "Ativar notificações": pede a permissão (neste toque), inscreve e guarda no banco. */
export async function ativarPush(supabase: SupabaseClient): Promise<void> {
  if (!suporta()) throw new Error('Este navegador não recebe notificações.')
  const permissao = await Notification.requestPermission()
  if (permissao !== 'granted') {
    throw new Error(permissao === 'denied' ? 'As notificações foram bloqueadas neste navegador.' : 'As notificações não foram ativadas.')
  }
  const registro = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  await registrar(supabase, (await registro.pushManager.getSubscription()) ?? (await inscrever(registro)))
  lembrarDesligado(false)
}

/** Desliga neste aparelho: tira do banco e cancela no navegador. */
export async function desativarPush(supabase: SupabaseClient): Promise<void> {
  lembrarDesligado(true)
  await esquecerEsteAparelho(supabase)
}

/**
 * Ao entrar, com a permissão já dada: deixa este aparelho inscrito e no
 * banco, sem pedir nada. Se a linha sumiu do banco, o servidor a apagou
 * porque o serviço respondeu 404/410: inscreve do zero em vez de reusar.
 */
export async function sincronizarPush(supabase: SupabaseClient): Promise<void> {
  if (!suporta() || Notification.permission !== 'granted' || foiDesligado()) return
  const registro = await navigator.serviceWorker.getRegistration()
  if (!registro) return
  let inscricao = await registro.pushManager.getSubscription()
  if (inscricao) {
    const vencida = inscricao.expirationTime !== null && inscricao.expirationTime < Date.now()
    const { data, error } = await supabase.from('push_subscriptions').select('id').eq('endpoint', inscricao.endpoint).maybeSingle()
    if (error) throw new Error(error.message) // na dúvida, não mexe na inscrição
    if (vencida || !data) {
      await inscricao.unsubscribe().catch(() => false)
      inscricao = null
    }
  }
  await registrar(supabase, inscricao ?? (await inscrever(registro)))
}

/** Ao sair da conta: este aparelho para de receber os avisos dela. */
export async function esquecerEsteAparelho(supabase: SupabaseClient): Promise<void> {
  if (!suporta()) return
  const inscricao = await inscricaoAtual().catch(() => null)
  if (!inscricao) return
  await supabase.from('push_subscriptions').delete().eq('endpoint', inscricao.endpoint)
  await inscricao.unsubscribe().catch(() => false)
}
