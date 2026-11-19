// Web Push sem biblioteca: criptografia do conteúdo (RFC 8291,
// "aes128gcm") e assinatura VAPID (RFC 8292, JWT ES256) com o WebCrypto.
// Portado do LAEG (worker/webpush.js), que adaptou o sistema de aprovação
// da BeaCreative, em produção. Conferido contra o exemplo do Apêndice A
// da RFC 8291 (webpush.test.ts): se cifrar() mudar e o teste quebrar,
// nenhum aparelho consegue abrir os avisos.

const texto = new TextEncoder()

// Só serviços de push dos navegadores: a mesma lista de registrar_inscricao_push.
const HOSTS_PUSH = /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)(:443)?\//i

export function deBase64url(b64: string): Uint8Array<ArrayBuffer> {
  const limpo = b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/')
  const bin = atob(limpo + '='.repeat((4 - (limpo.length % 4)) % 4))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

export function paraBase64url(bytes: ArrayBuffer | Uint8Array): string {
  let bin = ''
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function juntar(...partes: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const saida = new Uint8Array(partes.reduce((soma, p) => soma + p.length, 0))
  let pos = 0
  for (const p of partes) {
    saida.set(p, pos)
    pos += p.length
  }
  return saida
}

async function hkdf(salt: Uint8Array<ArrayBuffer>, ikm: Uint8Array<ArrayBuffer>, info: Uint8Array<ArrayBuffer>, tamanho: number) {
  const chave = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, chave, tamanho * 8))
}

// Chave P-256 a partir do "d" (privada) e do ponto público sem compressão (0x04 || x || y).
function jwkP256(d: string | undefined, publica: Uint8Array) {
  return {
    kty: 'EC',
    crv: 'P-256',
    ext: true,
    x: paraBase64url(publica.slice(1, 33)),
    y: paraBase64url(publica.slice(33, 65)),
    ...(d && { d }),
  }
}

// tipo de chave do WebCrypto, sem depender dos tipos do navegador
type Chave = Awaited<ReturnType<typeof crypto.subtle.importKey>>

export interface Aparelho {
  endpoint: string
  p256dh: string
  auth: string
}

/** Cifra o conteúdo para um aparelho (RFC 8291). `servidor` e `salt` só no teste; no envio são novos a cada mensagem. */
export async function cifrar(
  conteudo: string,
  { p256dh, auth }: Pick<Aparelho, 'p256dh' | 'auth'>,
  teste: { servidor?: { publica: string; privada: string }; salt?: Uint8Array<ArrayBuffer> } = {},
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublica = deBase64url(p256dh)
  const segredo = deBase64url(auth)
  const salt = teste.salt ?? crypto.getRandomValues(new Uint8Array(16))

  let privada: Chave
  let asPublica: Uint8Array<ArrayBuffer>
  if (teste.servidor) {
    asPublica = deBase64url(teste.servidor.publica)
    privada = await crypto.subtle.importKey('jwk', jwkP256(teste.servidor.privada, asPublica), { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  } else {
    const par = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as { privateKey: Chave; publicKey: Chave }
    privada = par.privateKey
    asPublica = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  }

  const uaChave = await crypto.subtle.importKey('raw', uaPublica, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaChave }, privada, 256))

  const ikm = await hkdf(segredo, ecdh, juntar(texto.encode('WebPush: info\0'), uaPublica, asPublica), 32)
  const cek = await hkdf(salt, ikm, texto.encode('Content-Encoding: aes128gcm\0'), 16)
  const nonce = await hkdf(salt, ikm, texto.encode('Content-Encoding: nonce\0'), 12)

  // Um registro só: o conteúdo seguido do delimitador 0x02 (último registro, sem preenchimento).
  const claro = juntar(texto.encode(conteudo), new Uint8Array([2]))
  const chaveAes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, chaveAes, claro))

  // Cabeçalho: salt (16) || tamanho do registro (4096) || tamanho da chave (1) || chave pública (65)
  return juntar(salt, new Uint8Array([0, 0, 0x10, 0]), new Uint8Array([asPublica.length]), asPublica, cifrado)
}

export interface ChavesVapid {
  publica: string // ponto sem compressão, base64url (a mesma do app)
  privada: string // o "d", base64url
  contato: string // https://… ou mailto:…
}

// Assinatura VAPID: JWT ES256 com o endereço do serviço de push (aud), validade e contato.
async function vapid(chaves: ChavesVapid, endpoint: string): Promise<string> {
  const chave = await crypto.subtle.importKey('jwk', jwkP256(chaves.privada, deBase64url(chaves.publica)), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  const corpo = (o: object) => paraBase64url(texto.encode(JSON.stringify(o)))
  const semAssinatura = `${corpo({ typ: 'JWT', alg: 'ES256' })}.${corpo({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: chaves.contato,
  })}`
  // o WebCrypto já devolve r || s (64 bytes), o formato que o JWT espera
  const assinatura = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, chave, texto.encode(semAssinatura))
  return `vapid t=${semAssinatura}.${paraBase64url(assinatura)}, k=${chaves.publica}`
}

export interface MensagemPush {
  titulo: string
  corpo: string
  url: string
  tag: string
}

/** Envia para um aparelho. Devolve o status do serviço (201 = aceito; 404/410 = o aparelho não existe mais). */
export async function enviarPush(chaves: ChavesVapid, aparelho: Aparelho, mensagem: MensagemPush): Promise<number> {
  if (!HOSTS_PUSH.test(aparelho.endpoint)) return 410 // tratado como aparelho inválido: será apagado
  const resp = await fetch(aparelho.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapid(chaves, aparelho.endpoint),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(24 * 60 * 60), // fora do ar por mais de um dia: o aviso já perdeu o sentido
      Urgency: 'high',
    },
    body: await cifrar(JSON.stringify(mensagem), aparelho),
    redirect: 'error',
  })
  return resp.status
}
