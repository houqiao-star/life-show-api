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

function healthRecordFromRow (row) {
  if (!row) return null
  try {
    var record = typeof row.content === 'string' ? JSON.parse(row.content) : row.content
    if (!record || record.kind !== 'health-body-record-v1') return null
    delete record.kind
    return record
  } catch (error) {
    return null
  }
}

// 当前 App 的身体记录。继续使用 slimming 表，避免额外建表。
app.get('/slimming/health/list', function (req, res) {
  var connection = global.connection()
  var current = positiveInt(req.query.current, 1)
  var size = positiveInt(req.query.size, 200, 500)
  var offset = (current - 1) * size
  var sql = 'select * from slimming where user_id = ? and name LIKE ? order by "beginDate" asc, "endDate" asc limit ? offset ?'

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

app.post('/slimming/health/save', function (req, res) {
  var connection = global.connection()
  var body = req.body || {}
  var record = body.record || body
  var weight = Number(record.weight)
  var height = Number(body.height || record.height)

  if (!record.id || !record.date || !record.time || !weight) {
    connection.end()
    return res.status(400).json({ code: 400, success: false, message: '健康记录参数不完整' })
  }

  var name = 'health:' + String(record.id)
  var content = JSON.stringify(Object.assign({ kind: 'health-body-record-v1' }, record, {
    weight: weight,
    height: height || null
  }))
  var values = [content, record.date, record.time, weight, height || null, null]

  connection.query('select id from slimming where user_id = ? and name = ? limit 1', [req.user.id, name], function (findErr, rows) {
    if (findErr) {
      connection.end()
      return fail(res, findErr)
    }

    if (rows && rows.length) {
      var updateSql = 'update slimming set content = ?, "beginDate" = ?, "endDate" = ?, weight = ?, info = ?, weekend = ? where id = ? and user_id = ?'
      connection.query(updateSql, values.concat([rows[0].id, req.user.id]), function (updateErr) {
        connection.end()
        if (updateErr) return fail(res, updateErr)
        return res.json({ code: 200, success: true, message: '已同步', data: record })
      })
      return
    }

    var insertSql = 'insert into slimming (id, name, content, "beginDate", "endDate", weight, info, weekend, user_id) values(0,?,?,?,?,?,?,?,?)'
    connection.query(insertSql, [name].concat(values, [req.user.id]), function (insertErr) {
      connection.end()
      if (insertErr) return fail(res, insertErr)
      return res.json({ code: 201, success: true, message: '已同步', data: record })
    })
  })
})

app.post('/slimming/health/delete', function (req, res) {
  var connection = global.connection()
  var recordId = req.body && req.body.id
  if (!recordId) {
    connection.end()
    return res.status(400).json({ code: 400, success: false, message: '缺少记录 ID' })
  }
  connection.query('delete from slimming where name = ? and user_id = ?', ['health:' + recordId, req.user.id], function (err, data) {
    connection.end()
    if (err) return fail(res, err)
    return res.json({ code: 200, success: true, message: '已删除', data: data })
  })
})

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
