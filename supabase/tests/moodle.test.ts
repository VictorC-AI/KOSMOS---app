// Moodle, avisos e lembretes: o link fica escondido, os campos do Moodle
// ficam com o servidor e a edição do usuário é anotada pelo banco.

import type pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  SEM_PERMISSAO,
  VIOLA_CHECK,
  codigoDoErro,
  conectar,
  criarUsuario,
  emTransacao,
  entrarComo,
  entrarComoServidor,
  sairParaAdmin,
} from './banco.ts'

const LINK = 'https://moodle.ggte.unicamp.br/calendar/export_execute.php?userid=1&authtoken=ficticio&preset_what=all&preset_time=recentupcoming'

let db: pg.Client

beforeAll(async () => {
  db = conectar()
  await db.connect()
})

afterAll(async () => {
  await db.end()
})

async function tentar(sql: string, params: unknown[] = []): Promise<string | undefined> {
  await db.query('savepoint s')
  const codigo = await codigoDoErro(db.query(sql, params))
  await db.query('rollback to savepoint s')
  return codigo
}

// Entrega importada, criada como o servidor faz.
async function importar(usuario: string): Promise<string> {
  await entrarComoServidor(db)
  const { rows } = await db.query<{ id: string }>(
    `insert into public.assignments (user_id, kind, title, course, due_date, source, external_id, moodle_due_date, moodle_modified)
     values ($1, 'trabalho', 'Lista 3', 'MC102', '2026-11-19', 'moodle', '101@moodle', '2026-11-19', 'x') returning id`,
    [usuario],
  )
  await sairParaAdmin(db)
  return rows[0]!.id
}

describe('link do Moodle', () => {
  it('fica no Vault: o usuário vê a situação, nunca o link', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      await db.query('select public.definir_link_moodle($1)', [LINK])
      const { rows } = await db.query('select user_id, last_status from public.moodle_feeds')
      expect(rows).toEqual([{ user_id: a, last_status: null }])
      expect(await tentar('select secret_id from public.moodle_feeds')).toBe(SEM_PERMISSAO)
      expect(await tentar('select public.link_moodle($1)', [a])).toBe(SEM_PERMISSAO)
      expect(await tentar('select * from vault.decrypted_secrets')).toBe(SEM_PERMISSAO)
    })
  })

  it('o servidor lê o link; trocar o link não cria segunda linha', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      await db.query('select public.definir_link_moodle($1)', [LINK])
      await db.query('select public.definir_link_moodle($1)', [`${LINK}&outro=1`])
      await sairParaAdmin(db)
      await entrarComoServidor(db)
      const { rows } = await db.query('select public.link_moodle($1) as url', [a])
      expect(rows).toEqual([{ url: `${LINK}&outro=1` }])
      expect((await db.query('select count(*)::int as n from public.moodle_feeds')).rows).toEqual([{ n: 1 }])
    })
  })

  it('recusa link que não é https da Unicamp', async () => {
    await emTransacao(db, async () => {
      await entrarComo(db, await criarUsuario(db, 'a@teste.local'))
      const definir = 'select public.definir_link_moodle($1)'
      expect(await tentar(definir, [LINK.replace('https', 'http')])).toBe(VIOLA_CHECK)
      expect(await tentar(definir, ['https://unicamp.br.exemplo.com/calendar/export_execute.php?x=1'])).toBe(VIOLA_CHECK)
      expect(await tentar(definir, ['https://169.254.169.254/export_execute.php?x=1'])).toBe(VIOLA_CHECK)
    })
  })

  it('desconectar apaga o link do Vault', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      await db.query('select public.definir_link_moodle($1)', [LINK])
      await db.query('select public.remover_link_moodle()')
      await sairParaAdmin(db)
      const { rows } = await db.query("select count(*)::int as n from vault.secrets where name = 'moodle_' || $1", [a])
      expect(rows).toEqual([{ n: 0 }])
    })
  })
})

describe('entregas do Moodle', () => {
  it('edição do usuário é anotada; a do servidor, não', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      const id = await importar(a)
      await entrarComo(db, a)
      await db.query("update public.assignments set due_date = '2026-11-17', done_at = now() where id = $1", [id])
      await db.query("update public.assignments set title = 'Lista 3 (grupo)' where id = $1", [id])
      await sairParaAdmin(db)
      await entrarComoServidor(db)
      await db.query("update public.assignments set course = 'MC102 A' where id = $1", [id])
      const { rows } = await db.query('select user_edited from public.assignments where id = $1', [id])
      expect(rows).toEqual([{ user_edited: ['due_date', 'title'] }])
    })
  })

  it('o usuário não mexe nos campos do Moodle nem cria entrega "do Moodle"', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      const id = await importar(a)
      await entrarComo(db, a)
      expect(await tentar("update public.assignments set user_edited = '{}' where id = $1", [id])).toBe(SEM_PERMISSAO)
      expect(await tentar('update public.assignments set cancelled_at = now() where id = $1', [id])).toBe(SEM_PERMISSAO)
      expect(
        await tentar("insert into public.assignments (kind, title, due_date, source, external_id, moodle_due_date) values ('prova', 'x', '2026-12-01', 'moodle', 'y', '2026-12-01')"),
      ).toBe(SEM_PERMISSAO)
    })
  })

  it('entrega do Moodle se oculta, não se apaga; a manual se apaga', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      const b = await criarUsuario(db, 'b@teste.local')
      const doMoodle = await importar(a)
      await entrarComo(db, a)
      const manual = (await db.query<{ id: string }>("insert into public.assignments (kind, title, due_date) values ('trabalho', 'Minha', '2026-11-20') returning id")).rows[0]!.id
      // apagar a do Moodle não tem efeito (a política restritiva barra); a manual some
      expect((await db.query('delete from public.assignments where id = $1', [doMoodle])).rowCount).toBe(0)
      expect((await db.query('delete from public.assignments where id = $1', [manual])).rowCount).toBe(1)
      expect((await db.query('update public.assignments set hidden_at = now() where id = $1', [doMoodle])).rowCount).toBe(1)
      await sairParaAdmin(db)
      // outra conta não oculta nem apaga o que não é dela
      await entrarComo(db, b)
      expect((await db.query('update public.assignments set hidden_at = null where id = $1', [doMoodle])).rowCount).toBe(0)
      await sairParaAdmin(db)
      const { rows } = await db.query('select hidden_at is not null as oculta from public.assignments where user_id = $1', [a])
      expect(rows).toEqual([{ oculta: true }])
    })
  })

  it('o mesmo UID não entra duas vezes para a mesma conta', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await importar(a)
      await entrarComoServidor(db)
      expect(
        await tentar(
          "insert into public.assignments (user_id, kind, title, due_date, source, external_id, moodle_due_date) values ($1, 'trabalho', 'x', '2026-11-19', 'moodle', '101@moodle', '2026-11-19')",
          [a],
        ),
      ).toBe('23505')
    })
  })
})

describe('avisos e lembretes', () => {
  it('o usuário lê e marca como lido só os próprios avisos, mas não cria', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      const b = await criarUsuario(db, 'b@teste.local')
      await entrarComoServidor(db)
      await db.query(
        "insert into public.notifications (user_id, kind, title, body) values ($1, 'moodle', 'MC102', 'Nova: Lista 4'), ($2, 'moodle', 'MA111', 'Cancelada: x')",
        [a, b],
      )
      await sairParaAdmin(db)
      await entrarComo(db, a)
      expect((await db.query('select title from public.notifications')).rows).toEqual([{ title: 'MC102' }])
      expect((await db.query('update public.notifications set read_at = now()')).rowCount).toBe(1)
      expect(await tentar("update public.notifications set body = 'x'")).toBe(SEM_PERMISSAO)
      expect(await tentar("insert into public.notifications (user_id, kind, title, body) values ($1, 'moodle', 'x', 'y')", [a])).toBe(SEM_PERMISSAO)
      expect(await tentar('select * from public.reminders_sent')).toBe(SEM_PERMISSAO)
    })
  })

  it('lembretes: padrão 3, 1 e 0 dias; recusa valores fora de 0 a 30', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      expect((await db.query('select reminder_days from public.profiles')).rows).toEqual([{ reminder_days: [3, 1, 0] }])
      await db.query("update public.profiles set reminder_days = '{7,2}'")
      expect(await tentar("update public.profiles set reminder_days = '{31}'")).toBe(VIOLA_CHECK)
      expect(await tentar("update public.profiles set reminder_days = '{-1}'")).toBe(VIOLA_CHECK)
    })
  })

  it('cada lembrete sai uma vez só', async () => {
    await emTransacao(db, async () => {
      const id = await importar(await criarUsuario(db, 'a@teste.local'))
      await entrarComoServidor(db)
      await db.query('insert into public.reminders_sent (assignment_id, days_before) values ($1, 1)', [id])
      expect(await tentar('insert into public.reminders_sent (assignment_id, days_before) values ($1, 1)', [id])).toBe('23505')
    })
  })
})

describe('preferências de aviso', () => {
  it('o usuário configura silêncio, tipos desligados e horário do hábito', async () => {
    await emTransacao(db, async () => {
      await entrarComo(db, await criarUsuario(db, 'a@teste.local'))
      await db.query("update public.profiles set quiet_start = '22:00', quiet_end = '07:00', notify_off = '{moodle}'")
      const { rows } = await db.query("insert into public.habits (title, remind_at) values ('Inglês', '19:30') returning remind_at")
      expect(rows).toEqual([{ remind_at: '19:30:00' }])
    })
  })

  it('recusa silêncio pela metade e tipo de aviso desconhecido', async () => {
    await emTransacao(db, async () => {
      await entrarComo(db, await criarUsuario(db, 'a@teste.local'))
      expect(await tentar("update public.profiles set quiet_start = '22:00'")).toBe(VIOLA_CHECK)
      expect(await tentar("update public.profiles set notify_off = '{email}'")).toBe(VIOLA_CHECK)
    })
  })

  it('lembrete de hábito: só o servidor registra, uma vez por dia', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      const { rows } = await db.query<{ id: string }>("insert into public.habits (title) values ('Inglês') returning id")
      const habito = rows[0]!.id
      expect(await tentar("insert into public.habit_reminders_sent (habit_id, day) values ($1, '2026-11-18')", [habito])).toBe(SEM_PERMISSAO)
      await sairParaAdmin(db)
      await entrarComoServidor(db)
      await db.query("insert into public.habit_reminders_sent (habit_id, day) values ($1, '2026-11-18')", [habito])
      expect(await tentar("insert into public.habit_reminders_sent (habit_id, day) values ($1, '2026-11-18')", [habito])).toBe('23505')
      await db.query("insert into public.notifications (user_id, kind, title, body) values ($1, 'habito', 'Hora de: Inglês', '')", [a])
    })
  })
})
