// Texto para a pessoa a partir da resposta da função moodle-sync.

export type RespostaSync =
  | { ok: true; criadas: number; atualizadas: number; canceladas: number }
  | { ok: false; erro: string }

const ERROS: Record<string, string> = {
  sem_link: 'Link do Moodle não encontrado. Cole o link de novo.',
  link_expirado: 'O Moodle recusou o link. Gere um novo em Calendário > Exportar calendário e cole aqui.',
  moodle_indisponivel: 'O Moodle não respondeu. Tente de novo mais tarde.',
  resposta_invalida: 'O Moodle respondeu algo que não é um calendário. Confira se o link é o de exportação.',
}

export function mensagemDaSincronizacao(r: RespostaSync): { texto: string; ok: boolean } {
  if (!r.ok) return { texto: ERROS[r.erro] ?? 'Não foi possível sincronizar agora. Tente de novo mais tarde.', ok: false }
  const partes = [
    r.criadas && `${r.criadas} nova${r.criadas > 1 ? 's' : ''}`,
    r.atualizadas && `${r.atualizadas} atualizada${r.atualizadas > 1 ? 's' : ''}`,
    r.canceladas && `${r.canceladas} cancelada${r.canceladas > 1 ? 's' : ''}`,
  ].filter(Boolean)
  return { texto: partes.length ? `Sincronizado: ${partes.join(', ')}.` : 'Sincronizado: nada mudou no Moodle.', ok: true }
}
