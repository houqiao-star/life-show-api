// Thresholds are in jin, measured against the first chronological weight in kg.
const badges = [
  { key: 'starter', threshold: 1, name: '轻装启程', reward: '一束鲜花' },
  { key: 'bronze', threshold: 2, name: '青铜盾', reward: '看一场电影' },
  { key: 'silver', threshold: 5, name: '白银盾', reward: '一顿美餐' },
  { key: 'gold', threshold: 10, name: '黄金盾', reward: '一套运动服' },
  { key: 'diamond', threshold: 20, name: '钻石盾', reward: '一双篮球鞋' },
  { key: 'crown', threshold: 30, name: '王者冠', reward: '一次周末旅行' }
]

function healthRecordFromRow (row) {
  try {
    const record = typeof row.content === 'string' ? JSON.parse(row.content) : row.content
    if (!record || record.kind !== 'health-body-record-v1') return null
    const { kind, ...fields } = record
    return fields
  } catch (_) {
    return null
  }
}

function validRecord (record) {
  if (!record || !record.id || !/^\d{4}-\d\d-\d\d$/.test(record.date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(record.time)) return false
  const date = new Date(record.date + 'T00:00:00Z')
  const weight = Number(record.weight)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === record.date &&
    weight >= 20 && weight <= 300
}

function summarize (records, awards) {
  const valid = records.filter(validRecord)
  valid.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
  const start = valid.length ? Number(valid[0].weight) : null
  const current = valid.length ? Number(valid[valid.length - 1].weight) : null
  const lowest = valid.reduce((min, item) => Math.min(min, Number(item.weight)), start)
  const bestLossJin = Math.round((start - lowest) * 20) / 10
  const items = badges.map(badge => {
    const saved = awards.find(row => row.badge_key === badge.key)
    return {
      ...badge,
      unlocked: Boolean(saved) || bestLossJin >= badge.threshold,
      awardedAt: saved ? saved.awarded_at : null,
      reward: saved ? saved.reward_title : badge.reward,
      claimedAt: saved ? saved.claimed_at : null
    }
  })
  const next = items.find(item => !item.unlocked)
  return {
    recordCount: valid.length,
    bestLossJin,
    currentLossJin: Math.round((start - current) * 20) / 10,
    nextBadge: next ? next.name : null,
    remainingJin: next ? Math.round((next.threshold - bestLossJin) * 10) / 10 : 0,
    badges: items
  }
}

// Read a whole page in two queries. Only derived progress leaves this module.
async function loadSummaries (client, ids) {
  const byUser = new Map(ids.map(id => [id, { records: [], awards: [] }]))
  if (ids.length) {
    const weights = await client.query(
      "select user_id, content from slimming where user_id = any($1::uuid[]) and name like 'health:%' order by id", [ids])
    const awards = await client.query(
      'select user_id, badge_key, awarded_at, reward_title, claimed_at from weight_honors where user_id = any($1::uuid[])', [ids])
    for (const row of weights.rows) byUser.get(row.user_id).records.push(healthRecordFromRow(row))
    for (const row of awards.rows) byUser.get(row.user_id).awards.push(row)
  }
  return ids.map(id => {
    const { records, awards } = byUser.get(id)
    return summarize(records, awards)
  })
}

async function syncHonors (client, userId) {
  const [summary] = await loadSummaries(client, [userId])
  const pending = summary.badges.filter(item => item.unlocked && !item.awardedAt)
  if (pending.length) {
    const saved = await client.query(
      `insert into weight_honors (user_id, badge_key, reward_title)
       select $1, badge_key, title from unnest($2::text[], $3::text[]) as b(badge_key, title)
       on conflict (user_id, badge_key) do nothing returning badge_key, awarded_at`,
      [userId, pending.map(item => item.key), pending.map(item => item.reward)])
    for (const row of saved.rows) {
      pending.find(item => item.key === row.badge_key).awardedAt = row.awarded_at
    }
  }
  return summary
}

async function claimReward (client, userId, key) {
  const summary = await syncHonors(client, userId)
  const badge = summary.badges.find(item => item.key === key)
  if (!badge) throw Object.assign(new Error('未知勋章'), { status: 400 })
  if (!badge.unlocked) throw Object.assign(new Error('还未解锁这枚勋章'), { status: 403 })
  if (badge.claimedAt) return { summary, alreadyClaimed: true }
  const result = await client.query(
    'update weight_honors set claimed_at = now() where user_id = $1 and badge_key = $2 and claimed_at is null returning claimed_at',
    [userId, key])
  badge.claimedAt = result.rows[0].claimed_at
  return { summary, alreadyClaimed: false }
}

function canViewWeightProgress (user) {
  const meta = user.app_metadata || {}
  return meta.role === 'admin' || (Array.isArray(meta.roles) && meta.roles.includes('admin')) ||
    (process.env.WEIGHT_ADMIN_USER_IDS || '').split(',').map(id => id.trim()).includes(user.id)
}

async function listProgress (client, query) {
  const size = Math.max(1, Math.min(50, parseInt(query.size, 10) || 20))
  const current = Math.max(1, Math.min(1000000, parseInt(query.current, 10) || 1))
  const keyword = String(query.keyword || '').trim().slice(0, 128)
  const filter = `from auth.users where deleted_at is null and
    (coalesce(email, '') ilike $1 or coalesce(phone, '') ilike $1)`
  const pattern = '%' + keyword + '%'
  const count = await client.query('select count(*) as total ' + filter, [pattern])
  const { rows } = await client.query(
    'select id, email, phone ' + filter + ' order by created_at desc, id limit $2 offset $3',
    [pattern, size, (current - 1) * size])
  const summaries = await loadSummaries(client, rows.map(row => row.id))
  const records = rows.map((user, index) => {
    const summary = summaries[index]
    return {
      id: user.id,
      account: user.email || user.phone || user.id,
      hasRecords: summary.recordCount > 0,
      bestLossJin: summary.bestLossJin,
      currentLossJin: summary.currentLossJin,
      badges: summary.badges.filter(item => item.unlocked).map(item => item.name),
      nextBadge: summary.nextBadge
    }
  })
  return { records, current, size, total: Number(count.rows[0].total) }
}

module.exports = { validRecord, healthRecordFromRow, summarize, syncHonors, claimReward, canViewWeightProgress, listProgress }
