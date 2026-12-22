var express = require('express')
var app = express.Router()
var global = require('../../global')

function positiveInt (value, fallback, max) {
  var parsed = parseInt(value, 10)
  if (!parsed || parsed < 1) return fallback
  return Math.min(parsed, max || parsed)
}

function fail (res, err) {
  console.error('[slimming]', err)
  return res.status(500).json({ code: 500, success: false, message: '健康数据服务暂时不可用' })
}

const {
  validRecord, healthRecordFromRow, syncHonors, claimReward, canViewWeightProgress, listProgress
} = require('./weightHonors')

function accountOperation (work) {
  return async function (req, res) {
    const id = req.user.id
    res.set('Cache-Control', 'no-store')
    try {
      const result = await global.withTransaction(async client => {
        // Serialize edits, backfills and claims for this account across API instances.
        await client.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', ['weight:' + id])
        return work(client, id, req)
      })
      return res.json({ code: 200, success: true, message: 'success', ...result })
    } catch (error) {
      if ([400, 403].includes(error.status)) {
        return res.status(error.status).json({ code: error.status, success: false, message: error.message })
      }
      return fail(res, error)
    }
  }
}

app.get('/slimming/honors', accountOperation(async (client, id, req) => ({
  data: { ...await syncHonors(client, id), canViewAll: canViewWeightProgress(req.user) }
})))

app.post('/slimming/honors/claim', accountOperation(async (client, id, req) => {
  const { summary, alreadyClaimed } = await claimReward(client, id, req.body && req.body.badgeKey)
  return {
    data: { ...summary, canViewAll: canViewWeightProgress(req.user), alreadyClaimed },
    message: alreadyClaimed ? '该奖励已领取' : '奖励已领取'
  }
}))

app.get('/slimming/honors/users', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  if (!canViewWeightProgress(req.user)) {
    return res.status(403).json({ code: 403, success: false, message: '仅管理员可查看其他用户的减重进度' })
  }
  try {
    const data = await global.withTransaction(client => listProgress(client, req.query))
    return res.json({ code: 200, success: true, data })
  } catch (error) {
    return fail(res, error)
  }
})

// 当前 App 的身体记录。继续使用 slimming 表，避免额外建表。
app.get('/slimming/health/list', function (req, res) {
  var connection = global.connection()
  var current = positiveInt(req.query.current, 1)
  var size = positiveInt(req.query.size, 200, 500)
  var offset = (current - 1) * size
  var sql = 'select * from slimming where user_id = ? and name LIKE ? order by "beginDate" asc, "endDate" asc, id asc limit ? offset ?'

  connection.query(sql, [req.user.id, 'health:%', size, offset], function (err, rows) {
    if (err) {
      connection.end()
      return fail(res, err)
    }
    connection.query('select count(*) as total from slimming where user_id = ? and name LIKE ?', [req.user.id, 'health:%'], function (countErr, totals) {
      connection.end()
      if (countErr) return fail(res, countErr)
      var records = (rows || []).map(healthRecordFromRow).filter(Boolean)
      return res.json({
        code: 200,
        success: true,
        message: 'success',
        data: { records: records, total: Number(totals && totals[0] && totals[0].total) || records.length }
      })
    })
  })
})

app.post('/slimming/health/save', accountOperation(async (client, id, req) => {
  const body = req.body || {}
  const record = body.record || body
  const weight = Number(record.weight)
  const height = Number(body.height || record.height) || null
  if (!validRecord(record)) throw Object.assign(new Error('请检查体重、日期和时间'), { status: 400 })

  const name = 'health:' + record.id
  const content = JSON.stringify({ ...record, kind: 'health-body-record-v1', weight, height })
  const values = [content, record.date, record.time, weight, height, name, id]
  // Backdated imports and edits can replace the baseline of a legacy history.
  await syncHonors(client, id)
  const updated = await client.query(
    `update slimming set content = $1, "beginDate" = $2, "endDate" = $3, weight = $4, info = $5
     where name = $6 and user_id = $7 returning id`, values)
  const editing = updated.rows.length > 0
  if (!editing) {
    await client.query(
      `insert into slimming (content, "beginDate", "endDate", weight, info, name, user_id, weekend)
       values ($1,$2,$3,$4,$5,$6,$7,null)`, values)
  }
  const honors = await syncHonors(client, id)
  return { code: editing ? 200 : 201, data: record, honors, message: '已同步' }
}))

app.post('/slimming/health/delete', accountOperation(async (client, id, req) => {
  const recordId = req.body && req.body.id
  if (!recordId) throw Object.assign(new Error('缺少记录 ID'), { status: 400 })
  await syncHonors(client, id)
  const deleted = await client.query('delete from slimming where name = $1 and user_id = $2', ['health:' + recordId, id])
  return { data: { affectedRows: deleted.rowCount }, honors: await syncHonors(client, id), message: '已删除' }
}))

// 兼容 life-show-pc 原有的减脂计划接口。
app.get('/slimming/list', function (req, res) {
  var connection = global.connection()
  var current = positiveInt(req.query.current, 1)
  var size = positiveInt(req.query.size, 20, 200)
  var offset = (current - 1) * size
  connection.query('select * from slimming where user_id = ? order by id desc limit ? offset ?', [req.user.id, size, offset], function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 200, success: true, message: 'success', data: data || [] })
  })
})

app.post('/slimming/add', function (req, res) {
  var connection = global.connection()
  var row = req.body || {}
  var sql = 'insert into slimming (id, name, content, "beginDate", "endDate", weight, info, weekend, user_id) values(0,?,?,?,?,?,?,?,?)'
  var params = [row.name, row.content, row.beginDate, row.endDate, row.weight, row.info, row.weekend, req.user.id]
  connection.query(sql, params, function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 201, success: true, message: 'success', data: data })
  })
})

app.post('/slimming/edit', function (req, res) {
  var connection = global.connection()
  var row = Object.assign({}, req.query || {}, req.body || {})
  var params = [row.name, row.content, row.beginDate, row.endDate, row.weight, row.info, row.weekend, row.id, req.user.id]
  var sql = 'update slimming set name = ?, content = ?, "beginDate" = ?, "endDate" = ?, weight = ?, info = ?, weekend = ? where id = ? and user_id = ?'
  connection.query(sql, params, function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 200, success: true, message: 'success', data: data })
  })
})

app.post('/slimming/detail', function (req, res) {
  var connection = global.connection()
  var row = Object.assign({}, req.query || {}, req.body || {})
  connection.query('select * from slimming where id = ? and user_id = ?', [row.id, req.user.id], function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 200, success: true, message: 'success', data: data && data[0] })
  })
})

app.post('/slimming/delete', function (req, res) {
  var connection = global.connection()
  var row = Object.assign({}, req.query || {}, req.body || {})
  connection.query('delete from slimming where id = ? and user_id = ?', [row.id, req.user.id], function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 200, success: true, message: 'success', data: data })
  })
})

module.exports = app
