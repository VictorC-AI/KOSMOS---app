// Inscrições de push: só endereços dos serviços oficiais, cada conta com
// os próprios aparelhos.

import type pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { SEM_PERMISSAO, VIOLA_CHECK, codigoDoErro, conectar, criarUsuario, emTransacao, entrarComo, entrarComoVisitante, sairParaAdmin } from './banco.ts'

const FCM = 'https://fcm.googleapis.com/fcm/send/ficticio'
const REGISTRAR = 'select public.registrar_inscricao_push($1, $2, $3, $4)'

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

describe('inscrição de push', () => {
  it('aceita serviço oficial e guarda só o tipo de aparelho', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      await entrarComo(db, a)
      await db.query(REGISTRAR, [FCM, 'chave', 'segredo', 'Android'])
      await db.query(REGISTRAR, ['https://web.push.apple.com/abc', 'chave', 'segredo', 'Mozilla/5.0 (iPhone...)'])
      const { rows } = await db.query('select device from public.push_subscriptions order by device')
      expect(rows).toEqual([{ device: 'Android' }, { device: 'outro' }])
    })
  })

  it('recusa endereço que não é de serviço de push', async () => {
    await emTransacao(db, async () => {
      await entrarComo(db, await criarUsuario(db, 'a@teste.local'))
      expect(await tentar(REGISTRAR, ['https://exemplo.com/fcm.googleapis.com/x', 'c', 's', 'Android'])).toBe(VIOLA_CHECK)
      expect(await tentar(REGISTRAR, ['https://fcm.googleapis.com.exemplo.com/x', 'c', 's', 'Android'])).toBe(VIOLA_CHECK)
      expect(await tentar(REGISTRAR, ['http://fcm.googleapis.com/x', 'c', 's', 'Android'])).toBe(VIOLA_CHECK)
      expect(await tentar(REGISTRAR, [FCM, '', 's', 'Android'])).toBe(VIOLA_CHECK)
    })
  })

  it('cada conta vê e apaga só os próprios aparelhos, e não lê as chaves', async () => {
    await emTransacao(db, async () => {
      const a = await criarUsuario(db, 'a@teste.local')
      const b = await criarUsuario(db, 'b@teste.local')
      await entrarComo(db, b)
      await db.query(REGISTRAR, [`${FCM}/b`, 'c', 's', 'Android'])
      await sairParaAdmin(db)
      await entrarComo(db, a)
      await db.query(REGISTRAR, [`${FCM}/a`, 'c', 's', 'Android'])
      expect((await db.query('select endpoint from public.push_subscriptions')).rows).toEqual([{ endpoint: `${FCM}/a` }])
      expect((await db.query('delete from public.push_subscriptions')).rowCount).toBe(1)
      expect(await tentar('select p256dh, auth from public.push_subscriptions')).toBe(SEM_PERMISSAO)
      expect(await tentar("insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, 'https://fcm.googleapis.com/x', 'c', 's')", [a])).toBe(SEM_PERMISSAO)
      await sairParaAdmin(db)
      expect((await db.query('select count(*)::int as n from public.push_subscriptions')).rows).toEqual([{ n: 1 }])
    })
  })

  it('visitante sem login não inscreve', async () => {
    await emTransacao(db, async () => {
      await entrarComoVisitante(db)
      expect(await tentar(REGISTRAR, [FCM, 'c', 's', 'Android'])).toBe(SEM_PERMISSAO)
    })
  })
})
