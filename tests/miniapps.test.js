const test = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const catalog = require('../router/miniapps')

test('小程序目录只返回可见字段和启用项，配置异常时拒绝下发', async t => {
  const original = process.env.MPAAS_MINIAPPS
  const app = express()
  app.get('/api/miniapps', catalog)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    if (original === undefined) delete process.env.MPAAS_MINIAPPS
    else process.env.MPAAS_MINIAPPS = original
  })
  await new Promise(resolve => server.once('listening', resolve))
  const get = () => fetch('http://127.0.0.1:' + server.address().port + '/api/miniapps')
  delete process.env.MPAAS_MINIAPPS
  assert.deepEqual((await (await get()).json()).data, [])
  const item = { id: '9999999999999999', name: '投篮计数', description: '训练' }
  process.env.MPAAS_MINIAPPS = JSON.stringify([{ ...item, secret: 'ignore' }, { ...item, enabled: false }])
  const result = await get()
  assert.equal(result.headers.get('cache-control'), 'no-store')
  assert.deepEqual((await result.json()).data, [item])
  for (const bad of ['oops', null, [item, item], [{ ...item, id: 1234567890123456 }], [{ ...item, enabled: 'false' }]]) {
    process.env.MPAAS_MINIAPPS = JSON.stringify(bad)
    assert.equal((await get()).status, 503)
  }
})
