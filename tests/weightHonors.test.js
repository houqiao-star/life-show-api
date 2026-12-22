const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const express = require('express')
const { PGlite } = require('@electric-sql/pglite')
const { summarize } = require('../router/keep/weightHonors')

function record (day, weight) {
  const date = '2026-01-0' + day
  return { id: date + '-08:00', date, time: '08:00', weight }
}

test('chronological baseline, all thresholds, invalid data and rebound', () => {
  const data = summarize([record(3, 79), null, record(1, 80), record(2, 65), record(4, 0)], [])
  assert.equal(data.bestLossJin, 30)
  assert.equal(data.currentLossJin, 2)
  assert.equal(data.nextBadge, null)
  assert.equal(data.badges.filter(b => b.unlocked).length, 6)
  assert.equal(summarize([], []).badges.some(b => b.unlocked), false)
})

test('authenticated routes against isolated PostgreSQL', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text, phone text, created_at timestamptz default now(), deleted_at timestamptz);
    create table slimming (id serial primary key, user_id uuid, name text, content text, weight numeric, "beginDate" text, "endDate" text, info numeric, weekend text);
  `)
  const sql = readFileSync(require.resolve('../scripts/createWeightHonors.sql'), 'utf8')
  await db.exec(sql)
  await db.exec(sql)
  const users = {
    owner: { id: '00000000-0000-4000-8000-000000000001', user_metadata: { role: 'admin' } },
    admin: { id: '00000000-0000-4000-8000-000000000002', app_metadata: { role: 'admin' } }
  }
  for (const [name, user] of Object.entries(users)) {
    await db.query('insert into auth.users (id,email) values ($1,$2)', [user.id, name + '@example.org'])
  }
  // Replace both external connections before loading the real middleware and router.
  require.cache[require.resolve('../global')] = { exports: { withTransaction: fn => db.transaction(fn) } }
  require.cache[require.resolve('../supabase')] = { exports: { auth: { getUser: async token => ({ data: { user: users[token] } }) } } }
  const app = express()
  app.use(express.json(), require('../middleware/auth').authenticate, require('../router/keep/slimming'))
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await new Promise(resolve => server.once('listening', resolve))
  async function call (path, body, token = 'owner') {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = 'Bearer ' + token
    const res = await fetch('http://127.0.0.1:' + server.address().port + '/slimming/' + path, {
      method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined
    })
    return res.json()
  }
  assert.equal((await call('honors', null, '')).code, 401)
  assert.equal((await call('honors/users')).code, 403)
  assert.equal((await call('health/save', { record: record(1, -1) })).code, 400)
  const claim = { badgeKey: 'silver', userId: users.owner.id }
  assert.equal((await call('honors/claim', claim)).code, 403)
  assert.equal((await call('honors/claim', { badgeKey: 'fake' })).code, 400)
  await call('health/save', { record: record(1, 80) })
  const save = await call('health/save', { record: record(2, 77.5) })
  assert.equal(save.honors.badges.filter(b => b.awardedAt).length, 3)
  await call('health/save', { record: record(2, 79.5) })
  await call('health/delete', { id: record(2).id })
  const results = await Promise.all([call('honors/claim', claim), call('honors/claim', claim)])
  assert.deepEqual(results.map(r => r.data.alreadyClaimed).sort(), [false, true])
  const reloaded = (await call('honors')).data
  assert.equal(reloaded.bestLossJin, 0)
  assert.equal(reloaded.badges[2].claimedAt, results[0].data.badges[2].claimedAt)
  assert.equal((await call('honors/claim', claim, 'admin')).code, 403)
  const page = (await call('honors/users?keyword=owner&size=1', null, 'admin')).data
  assert.equal(page.total, 1)
  assert.deepEqual(page.records[0].badges, ['轻装启程', '青铜盾', '白银盾'])
  assert.deepEqual(Object.keys(page.records[0]).sort(), ['account', 'badges', 'bestLossJin', 'currentLossJin', 'hasRecords', 'id', 'nextBadge'])
  assert.equal((await db.query('select count(*)::int as n from weight_honors')).rows[0].n, 3)
  const seed = { ...record(1, 90), kind: 'health-body-record-v1' }
  await db.query(`insert into slimming (user_id, name, content)
      select $1, 'health:' || n, $2 from generate_series(1,500) n`, [users.admin.id, JSON.stringify(seed)])
  await db.query('insert into slimming (user_id, name, content) values ($1,$2,$3)',
    [users.admin.id, 'health:501', JSON.stringify({ ...seed, ...record(2, 85) })])
  const history = (await call('honors', null, 'admin')).data
  assert.equal(history.recordCount, 501)
  assert.equal(history.bestLossJin, 10)
  assert.equal(history.badges.filter(b => b.awardedAt).length, 4)
  assert.equal(history.canViewAll, true)
  assert.equal((await call('honors', null, 'owner')).data.canViewAll, false)
})
