// 仅在现有 authenticate 中间件之后挂载。绝不把网关配置或登录令牌下发给小程序。
module.exports = function listMiniApps(req, res) {
  res.set('Cache-Control', 'no-store')
  try {
    const rows = JSON.parse(process.env.MPAAS_MINIAPPS || '[]')
    if (!Array.isArray(rows)) throw new Error('Expected a list')
    const seen = new Set()
    const data = rows.filter(row => row.enabled !== false).map(row => {
      const { id, name, description = '' } = row
      if ((row.enabled !== undefined && row.enabled !== true) ||
          typeof id !== 'string' || !/^\d{16}$/.test(id) || seen.has(id) ||
          typeof name !== 'string' || !name.trim() || name.length > 32 ||
          typeof description !== 'string' || description.length > 80) {
        throw new Error('Invalid miniapp')
      }
      seen.add(id)
      return { id, name: name.trim(), description: description.trim() }
    })
    res.json({ code: 200, data })
  } catch {
    res.status(503).json({ code: 503, message: '小程序列表暂不可用' })
  }
}
