-- =====================================================================
-- Editar e apagar (01/12/2026)
--
-- Entrega que veio do Moodle não se apaga: se apagasse, a próxima
-- sincronização traria de volta (o UID continua no feed). Ela fica
-- "oculta" (hidden_at): some das telas, dos avisos e dos lembretes, e a
-- sincronização continua atualizando os dados em silêncio.
-- Entregas manuais, compromissos e hábitos se apagam de verdade.
-- =====================================================================

alter table public.assignments add column hidden_at timestamptz;

-- o usuário pode ocultar (e reexibir) as próprias entregas
grant update (hidden_at) on public.assignments to authenticated;

-- Regra no banco, não só na tela: o usuário não apaga entrega do Moodle.
-- Política restritiva: soma-se ("e") à "Só a própria conta".
create policy "Moodle se oculta, não se apaga" on public.assignments
  as restrictive
  for delete
  to authenticated
  using (source = 'manual');
