// Service worker do KOSMOS: só notificações push (sem cache offline).
// Adaptado do LAEG/BeaCreative. O servidor manda { titulo, corpo, url, tag }.

// Só endereços do próprio app; qualquer outra coisa abre a tela inicial.
function urlDoAviso(url) {
  try {
    const destino = new URL(typeof url === 'string' ? url : './', self.registration.scope)
    if (destino.origin === self.location.origin) return destino.href
  } catch {
    // url inválida: cai na tela inicial
  }
  return self.registration.scope
}

self.addEventListener('push', (event) => {
  let aviso = {}
  try {
    aviso = event.data ? event.data.json() : {}
  } catch {
    aviso = { corpo: event.data ? event.data.text() : '' }
  }
  // Sempre mostra: no Safari, push sem notificação visível cancela a inscrição.
  event.waitUntil(
    self.registration.showNotification(aviso.titulo || 'Aviso', {
      body: aviso.corpo || '',
      icon: './icons/icon-192.png',
      tag: aviso.tag || undefined,
      data: { url: urlDoAviso(aviso.url) },
    }),
  )
})

// Tocar no aviso: usa uma janela do app já aberta ou abre uma nova.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = urlDoAviso(event.notification.data && event.notification.data.url)
  event.waitUntil(
    (async () => {
      const janelas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const aberta = janelas.find((j) => new URL(j.url).origin === self.location.origin)
      if (aberta) {
        await aberta.focus()
        return aberta.navigate(url)
      }
      return self.clients.openWindow(url)
    })(),
  )
})
