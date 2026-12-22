const express = require('express')
const crypto = require('crypto')
const router = express.Router()
const global = require('../global')

const ROADMAP = [
  {
    key: 'foundation',
    name: '基础筑基',
    subtitle: '写得出、看得懂、能协作',
    passScore: 80,
    tasks: [
      { key: 'csharp_language', name: 'C#语言与.NET基础', target: '完成语法、集合、LINQ、异常和异步基础' },
      { key: 'git_workflow', name: 'Git协作', target: '能独立完成分支、提交、合并和冲突处理' },
      { key: 'sql_basics', name: 'SQL与数据建模', target: '能设计表并完成常用增删改查' }
    ]
  },
  {
    key: 'desktop',
    name: '上位机开发',
    subtitle: '让软件稳定连接真实设备',
    passScore: 80,
    tasks: [
      { key: 'winforms_wpf', name: 'WinForms/WPF界面', target: '完成可维护的桌面端交互界面' },
      { key: 'async_io', name: '异步与多线程', target: '不卡UI地处理耗时任务和取消操作' },
      { key: 'device_protocol', name: '串口/TCP/设备协议', target: '实现重连、超时、校验和异常恢复' }
    ]
  },
  {
    key: 'engineering',
    name: '工程能力',
    subtitle: '从能跑升级为可维护、可交付',
    passScore: 80,
    tasks: [
      { key: 'architecture', name: '分层与架构', target: '拆分UI、业务、通信和数据访问层' },
      { key: 'testing', name: '测试与质量', target: '为关键逻辑编写单元和集成测试' },
      { key: 'logging_deployment', name: '日志、配置与发布', target: '定位线上问题并完成安装包发布' }
    ]
  },
  {
    key: 'project',
    name: '项目实战',
    subtitle: '做出一套能演示、能部署的作品',
    passScore: 80,
    tasks: [
      { key: 'upper_machine_mvp', name: '上位机完整项目', target: '设备接入、实时数据、报警和历史查询完整闭环' },
      { key: 'api_sync', name: 'API与移动端同步', target: '上位机、服务端和App可靠同步' },
      { key: 'release_docs', name: '交付文档', target: '提供README、架构图、部署和测试说明' }
    ]
  },
  {
    key: 'employable',
    name: '可就业',
    subtitle: '作品、表达和求职形成闭环',
    passScore: 85,
    tasks: [
      { key: 'portfolio', name: '作品集与简历', target: '用数据说明项目价值和个人贡献' },
      { key: 'interview', name: '面试能力', target: '完成技术讲解、场景题和项目复盘' },
      { key: 'applications', name: '有效投递', target: '完成目标岗位分析、投递和复盘迭代' }
    ]
  }
]

const QUESTIONS = {
  foundation: [
    ['async/await 的主要作用是什么？', ['自动创建线程', '以可读方式组织异步流程', '替代异常处理', '提高CPU频率'], 1, 'async/await 用于组织异步流程，不等同于自动创建线程。'],
    ['Git 中用于把分支提交整合进当前分支的常用命令是？', ['merge', 'clone', 'status', 'init'], 0, 'merge 用于合并分支历史。'],
    ['SQL 参数化查询最重要的安全价值是？', ['减少字段', '避免SQL注入', '自动建表', '压缩数据库'], 1, '参数化把数据与SQL结构分离。'],
    ['C# using 语句常用于确保什么？', ['资源释放', '网络加速', '代码加密', '进程常驻'], 0, 'using/await using 可确保可释放资源被正确清理。'],
    ['LINQ 的典型用途是？', ['查询和转换集合', '编译操作系统', '修改CPU指令', '创建数据库用户'], 0, 'LINQ 提供统一的集合查询和转换能力。']
  ],
  desktop: [
    ['上位机读取串口数据时，最不应该做的是？', ['后台接收', '解析缓冲区', '在UI线程阻塞等待', '处理断线'], 2, '阻塞UI线程会导致界面假死。'],
    ['TCP 是哪种通信方式？', ['面向连接的字节流', '无连接广播', '仅限本机', '文件格式'], 0, 'TCP 提供可靠的面向连接字节流。'],
    ['设备协议出现半包/粘包时应如何处理？', ['按消息边界缓存并解析', '每次读取都当完整包', '关闭日志', '增加窗口颜色'], 0, '需要基于长度、分隔符或状态机组帧。'],
    ['CancellationToken 用来做什么？', ['安全取消异步任务', '保存密码', '增加线程数量', '刷新数据库'], 0, '协作式取消比强制终止线程更安全。'],
    ['掉线重连策略应优先包含什么？', ['无限紧密重试', '退避、上限和状态提示', '忽略异常', '重启电脑'], 1, '退避和上限可避免重试风暴。']
  ],
  engineering: [
    ['分层架构的主要价值是？', ['增加文件数量', '降低耦合并便于测试', '取消需求', '避免版本控制'], 1, '职责清晰能降低改动影响范围。'],
    ['单元测试应优先覆盖什么？', ['关键业务规则和边界', '所有字体颜色', '第三方网站首页', '操作系统源码'], 0, '高风险核心逻辑最值得优先覆盖。'],
    ['日志记录异常时最有价值的信息通常包括？', ['时间、上下文、堆栈和关联ID', '只有“出错了”', '用户密码', '随机字符串'], 0, '结构化上下文帮助复现和定位问题。'],
    ['配置中的数据库密码应该放在哪里？', ['提交到Git', '安全环境变量或密钥服务', '页面标题', '截图'], 1, '密钥不应进入源码仓库。'],
    ['幂等接口的含义是？', ['重复请求不会产生意外重复结果', '接口永不失败', '无需鉴权', '只能调用一次'], 0, '幂等键可避免网络重试造成重复写入。']
  ],
  project: [
    ['一个可交付上位机项目至少应具备什么？', ['只有主界面截图', '异常处理、日志、配置和部署说明', '只在作者电脑运行', '删除测试'], 1, '可交付意味着别人能安装、运行和排错。'],
    ['移动端与上位机同步的推荐方式是？', ['共享数据库密码', '通过鉴权API交换数据', '复制本地文件', '公开管理员令牌'], 1, '服务端API是更安全清晰的边界。'],
    ['README 最重要的内容之一是？', ['运行、配置和验证步骤', '个人隐私', '数据库密码', '无关链接'], 0, '读者应能按文档复现项目。'],
    ['设备上报需要 eventKey 的原因是？', ['好看', '网络重试时去重', '改变时区', '增加流量'], 1, '幂等事件键避免重复累计进度。'],
    ['项目演示最能体现能力的是？', ['只讲技术名词', '展示问题、方案、结果和取舍', '隐藏所有异常', '只展示代码行数'], 1, '完整叙事能证明解决问题的能力。']
  ],
  employable: [
    ['简历项目描述最推荐的结构是？', ['职责、行动、量化结果', '只列技术栈', '复制招聘要求', '写生活经历'], 0, '行动与结果比技术名词堆砌更可信。'],
    ['面试遇到不会的问题，较好的做法是？', ['编造答案', '说明边界并展示分析思路', '沉默到底', '否定问题'], 1, '诚实说明并结构化分析能体现工程思维。'],
    ['投递后复盘最值得记录什么？', ['岗位匹配、反馈和改进动作', '公司Logo颜色', '天气', '随机备注'], 0, '可执行的反馈才能改善下一轮。'],
    ['讲解上位机项目时，应重点说明什么？', ['设备场景、可靠性设计和本人贡献', '只说用了C#', '只展示UI', '隐藏测试'], 0, '业务场景、可靠性和贡献是岗位判断重点。'],
    ['“达到可就业”更可靠的证据是？', ['一个可运行项目、测试文档和清晰讲解', '看完教程', '收藏很多文章', '安装开发工具'], 0, '可验证产出比学习时长更能证明能力。']
  ]
}

const REWARDS = [
  { key: 'meal', title: '奖励自己一顿美餐', type: 'meal', icon: '🍲', cost: 120, amount: null, description: '完成阶段目标后，认真享受一顿喜欢的饭。' },
  { key: 'basketball_shoes', title: '一双篮球鞋', type: 'gear', icon: '🏀', cost: 1200, amount: null, description: '长期坚持的实物奖励，兑换后进入待购买清单。' },
  { key: 'fund_plan', title: '100元基金计划', type: 'fund_plan', icon: '📈', cost: 500, amount: 100, description: '解锁一笔基金买入/卖出计划预算，必须自行确认，不会自动交易。' },
  { key: 'stock_plan', title: '200元股票计划', type: 'stock_plan', icon: '📊', cost: 800, amount: 200, description: '解锁一笔股票买入/卖出计划预算，必须自行确认，不会自动交易。' }
]

const BADGES = [
  { key: 'first_step', name: '迈出第一步', icon: '🌱', description: '完成第一次有效进度上报' },
  { key: 'streak_7', name: '七日不辍', icon: '🔥', description: '连续学习或实践7天' },
  { key: 'points_500', name: '成长500', icon: '⭐', description: '累计获得500积分' },
  { key: 'foundation_pass', name: '基础扎实', icon: '🧱', description: '通过基础筑基阶段' },
  { key: 'upper_machine_builder', name: '上位机创造者', icon: '🖥️', description: '完成上位机完整项目任务' },
  { key: 'full_stack_link', name: '端云贯通', icon: '🔗', description: '完成API与移动端同步任务' },
  { key: 'job_ready', name: '准备就业', icon: '🏆', description: '通过全部阶段和最终测评' }
]

const TASKS = new Map()
ROADMAP.forEach(stage => stage.tasks.forEach(task => TASKS.set(task.key, { ...task, stageKey: stage.key })))

function query (connection, sql, params = []) {
  return new Promise((resolve, reject) => {
    connection.query(sql, params, (error, result) => error ? reject(error) : resolve(result))
  })
}

function clamp (value, min, max) {
  return Math.min(max, Math.max(min, Number(value) || 0))
}

function chinaDate (date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(date)
}

function dayDiff (from, to) {
  return Math.round((new Date(to + 'T00:00:00Z') - new Date(from + 'T00:00:00Z')) / 86400000)
}

function hashToken (token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

function envList (name) {
  return String(process.env[name] || '')
    .split(',')
    .map(item => item.trim().toLowerCase())
    .filter(Boolean)
}

function isCareerAdmin (user) {
  if (!user) return false
  const metadata = user.app_metadata || {}
  const roles = Array.isArray(metadata.roles) ? metadata.roles : []
  if (metadata.role === 'admin' || roles.includes('admin')) return true

  const adminIds = envList('CAREER_ADMIN_USER_IDS')
  const adminEmails = envList('CAREER_ADMIN_EMAILS')
  return adminIds.includes(String(user.id || '').toLowerCase()) ||
    adminEmails.includes(String(user.email || '').toLowerCase())
}

function publicCareerUser (user) {
  return {
    id: user.id,
    email: user.email || null,
    phone: user.phone || null,
    createdAt: user.created_at || user.createdAt || null,
    lastSignInAt: user.last_sign_in_at || user.lastSignInAt || null
  }
}

async function ensureProfile (connection, userId) {
  await query(connection, 'insert into career_profiles (user_id) values (?) on conflict (user_id) do nothing returning user_id', [userId])
  const rows = await query(connection, 'select * from career_profiles where user_id = ?', [userId])
  return rows[0]
}

async function touchProfile (connection, userId, points) {
  const profile = await ensureProfile(connection, userId)
  const today = chinaDate()
  let streak = Number(profile.streak_days || 0)
  if (!profile.last_active_date) streak = 1
  else {
    const lastDate = chinaDate(new Date(profile.last_active_date))
    const diff = dayDiff(lastDate, today)
    if (diff === 1) streak += 1
    else if (diff > 1) streak = 1
  }
  await query(connection,
    'update career_profiles set total_points = total_points + ?, available_points = available_points + ?, streak_days = ?, last_active_date = ?, updated_at = now() where user_id = ?',
    [points, points, streak, today, userId]
  )
}

async function buildDashboard (connection, userId) {
  const profile = await ensureProfile(connection, userId)
  const progressRows = await query(connection, 'select * from career_progress where user_id = ?', [userId])
  const attempts = await query(connection,
    'select stage_key, max(score) as best_score, count(*) as attempt_count, bool_or(passed) as passed from career_assessment_attempts where user_id = ? group by stage_key',
    [userId]
  )
  const awardedRows = await query(connection, 'select badge_key, awarded_at from career_user_badges where user_id = ?', [userId])
  const events = await query(connection,
    'select task_key, progress_after, duration_minutes, points_earned, source, note, occurred_at from career_events where user_id = ? order by occurred_at desc limit ?',
    [userId, 10]
  )
  const redemptionRows = await query(connection,
    'select id, reward_key, reward_title, reward_type, points_cost, money_amount, action, status, note, created_at from career_redemptions where user_id = ? order by created_at desc limit ?',
    [userId, 10]
  )
  const progressMap = new Map(progressRows.map(row => [row.task_key, row]))
  const assessmentMap = new Map(attempts.map(row => [row.stage_key, row]))
  let previousAchieved = true

  const stages = ROADMAP.map((stage, index) => {
    const tasks = stage.tasks.map(task => {
      const row = progressMap.get(task.key)
      return {
        ...task,
        progress: row ? Number(row.progress_value) : 0,
        durationMinutes: row ? Number(row.duration_minutes) : 0,
        source: row ? row.source : ''
      }
    })
    const taskProgress = Math.round(tasks.reduce((sum, task) => sum + task.progress, 0) / tasks.length)
    const tasksReady = tasks.every(task => task.progress >= 80)
    const assessment = assessmentMap.get(stage.key)
    const bestScore = assessment ? Number(assessment.best_score) : 0
    const assessmentPassed = Boolean(assessment && assessment.passed)
    const unlocked = index === 0 || previousAchieved
    const achieved = unlocked && tasksReady && assessmentPassed
    previousAchieved = achieved
    return {
      key: stage.key,
      name: stage.name,
      subtitle: stage.subtitle,
      passScore: stage.passScore,
      taskProgress,
      tasksReady,
      bestScore,
      attemptCount: assessment ? Number(assessment.attempt_count) : 0,
      assessmentPassed,
      unlocked,
      achieved,
      tasks
    }
  })

  const currentStage = stages.find(stage => stage.unlocked && !stage.achieved) || stages[stages.length - 1]
  const allTasks = stages.flatMap(stage => stage.tasks)
  const overallProgress = Math.round(allTasks.reduce((sum, task) => sum + task.progress, 0) / allTasks.length)
  const awardedMap = new Map(awardedRows.map(row => [row.badge_key, row]))

  return {
    profile: {
      totalPoints: Number(profile.total_points || 0),
      availablePoints: Number(profile.available_points || 0),
      streakDays: Number(profile.streak_days || 0),
      lastActiveDate: profile.last_active_date
    },
    overallProgress,
    employmentReady: stages.every(stage => stage.achieved),
    currentStageKey: currentStage.key,
    currentStageName: currentStage.name,
    stages,
    rewards: REWARDS.map(reward => ({ ...reward, affordable: Number(profile.available_points || 0) >= reward.cost })),
    badges: BADGES.map(badge => ({ ...badge, awarded: awardedMap.has(badge.key), awardedAt: awardedMap.get(badge.key) && awardedMap.get(badge.key).awarded_at })),
    recentEvents: events,
    redemptions: redemptionRows
  }
}

async function evaluateBadges (connection, userId) {
  const dashboard = await buildDashboard(connection, userId)
  const taskMap = new Map(dashboard.stages.flatMap(stage => stage.tasks.map(task => [task.key, task.progress])))
  const rules = {
    first_step: dashboard.recentEvents.length > 0,
    streak_7: dashboard.profile.streakDays >= 7,
    points_500: dashboard.profile.totalPoints >= 500,
    foundation_pass: dashboard.stages[0].achieved,
    upper_machine_builder: Number(taskMap.get('upper_machine_mvp') || 0) >= 100,
    full_stack_link: Number(taskMap.get('api_sync') || 0) >= 100,
    job_ready: dashboard.employmentReady
  }
  const newBadges = []
  for (const badge of BADGES) {
    if (!rules[badge.key]) continue
    const result = await query(connection,
      'insert into career_user_badges (user_id, badge_key) values (?, ?) on conflict (user_id, badge_key) do nothing returning id',
      [userId, badge.key]
    )
    if (result.affectedRows) newBadges.push(badge)
  }
  return newBadges
}

async function recordProgress (connection, userId, payload, deviceId, forcedSource) {
  const task = TASKS.get(payload.taskKey)
  if (!task) throw Object.assign(new Error('未知的能力任务'), { status: 400 })
  const eventKey = String(payload.eventKey || crypto.randomUUID()).slice(0, 128)
  const duplicate = await query(connection, 'select id from career_events where user_id = ? and event_key = ? limit 1', [userId, eventKey])
  if (duplicate.length) return { duplicate: true, newBadges: [] }

  const rows = await query(connection, 'select * from career_progress where user_id = ? and task_key = ? limit 1', [userId, task.key])
  const current = rows[0] ? Number(rows[0].progress_value) : 0
  const next = payload.absolute != null ? clamp(payload.absolute, 0, 100) : clamp(current + Number(payload.delta || 0), 0, 100)
  const duration = Math.max(0, Math.min(1440, parseInt(payload.durationMinutes || 0, 10) || 0))
  const source = String(forcedSource || payload.source || 'app').slice(0, 32)
  const note = String(payload.note || '').slice(0, 500)
  const points = Math.round(Math.max(0, next - current) * 2)

  if (rows.length) {
    await query(connection,
      'update career_progress set stage_key = ?, progress_value = ?, duration_minutes = duration_minutes + ?, source = ?, note = ?, updated_at = now() where user_id = ? and task_key = ?',
      [task.stageKey, next, duration, source, note, userId, task.key]
    )
  } else {
    await query(connection,
      'insert into career_progress (user_id, stage_key, task_key, progress_value, duration_minutes, source, note) values (?, ?, ?, ?, ?, ?, ?)',
      [userId, task.stageKey, task.key, next, duration, source, note]
    )
  }

  await query(connection,
    'insert into career_events (user_id, device_id, event_key, stage_key, task_key, progress_before, progress_after, duration_minutes, points_earned, source, note, occurred_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [userId, deviceId || null, eventKey, task.stageKey, task.key, current, next, duration, points, source, note, payload.occurredAt || new Date()]
  )
  await touchProfile(connection, userId, points)
  const newBadges = await evaluateBadges(connection, userId)
  return { duplicate: false, progress: next, pointsEarned: points, newBadges }
}

function success (res, data, message = 'success') {
  return res.json({ code: 200, success: true, message, data })
}

function failure (res, error) {
  const status = error.status || 500
  if (status >= 500) console.error('[career]', error)
  return res.status(status).json({ code: status, success: false, message: status === 500 ? '成长服务暂时不可用' : error.message })
}

router.get('/career/dashboard', async function (req, res) {
  const connection = global.connection()
  try {
    await evaluateBadges(connection, req.user.id)
    return success(res, await buildDashboard(connection, req.user.id))
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.get('/career/users', async function (req, res) {
  const connection = global.connection()
  try {
    const canViewAll = isCareerAdmin(req.user)
    const requestedPage = Math.max(1, parseInt(req.query.current || '1', 10) || 1)
    const requestedSize = Math.max(1, parseInt(req.query.pageSize || req.query.size || '20', 10) || 20)
    const pageSize = Math.min(50, requestedSize)
    const keyword = String(req.query.keyword || '').trim()
    let users
    let total

    if (canViewAll) {
      const params = []
      let where = ''
      if (keyword) {
        where = " where coalesce(email, '') ilike ? or coalesce(phone, '') ilike ?"
        params.push('%' + keyword + '%', '%' + keyword + '%')
      }
      const countRows = await query(connection, 'select count(*) as total from auth.users' + where, params)
      total = Number(countRows[0] && countRows[0].total) || 0
      users = await query(connection,
        'select id, email, phone, created_at, last_sign_in_at from auth.users' + where + ' order by created_at desc limit ? offset ?',
        params.concat([pageSize, (requestedPage - 1) * pageSize])
      )
    } else {
      users = [publicCareerUser(req.user)]
      total = 1
    }

    const records = []
    for (const user of users) {
      records.push({
        user: publicCareerUser(user),
        dashboard: await buildDashboard(connection, user.id)
      })
    }

    return success(res, {
      canViewAll,
      currentUserId: req.user.id,
      records,
      total,
      current: canViewAll ? requestedPage : 1,
      pageSize: canViewAll ? pageSize : 1
    })
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/career/progress/report', async function (req, res) {
  const connection = global.connection()
  try {
    const result = await recordProgress(connection, req.user.id, req.body || {}, null, 'app')
    return success(res, { result, dashboard: await buildDashboard(connection, req.user.id) }, result.duplicate ? '重复事件已忽略' : '进度已记录')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.get('/career/assessment/:stageKey', async function (req, res) {
  const connection = global.connection()
  try {
    const stage = ROADMAP.find(item => item.key === req.params.stageKey)
    if (!stage) throw Object.assign(new Error('阶段不存在'), { status: 404 })
    const dashboard = await buildDashboard(connection, req.user.id)
    const stageState = dashboard.stages.find(item => item.key === stage.key)
    if (!stageState.unlocked) throw Object.assign(new Error('请先通过上一阶段'), { status: 403 })
    const questions = QUESTIONS[stage.key].map((item, index) => ({ id: index, title: item[0], options: item[1] }))
    return success(res, { stage: stageState, questions })
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/career/assessment/:stageKey/submit', async function (req, res) {
  const connection = global.connection()
  try {
    const stage = ROADMAP.find(item => item.key === req.params.stageKey)
    if (!stage) throw Object.assign(new Error('阶段不存在'), { status: 404 })
    const dashboard = await buildDashboard(connection, req.user.id)
    const stageState = dashboard.stages.find(item => item.key === stage.key)
    if (!stageState.unlocked) throw Object.assign(new Error('请先通过上一阶段'), { status: 403 })
    const answers = Array.isArray(req.body && req.body.answers) ? req.body.answers : []
    const questions = QUESTIONS[stage.key]
    let correct = 0
    const details = questions.map((item, index) => {
      const isCorrect = Number(answers[index]) === item[2]
      if (isCorrect) correct += 1
      return { id: index, correct: isCorrect, correctAnswer: item[2], explanation: item[3] }
    })
    const score = Math.round(correct / questions.length * 100)
    const passed = score >= stage.passScore
    const previousPass = await query(connection, 'select id from career_assessment_attempts where user_id = ? and stage_key = ? and passed = true limit 1', [req.user.id, stage.key])
    await query(connection,
      'insert into career_assessment_attempts (user_id, stage_key, score, passed, answers_json) values (?, ?, ?, ?, ?)',
      [req.user.id, stage.key, score, passed, JSON.stringify(answers)]
    )
    let bonusPoints = 0
    if (passed && !previousPass.length) {
      bonusPoints = 100
      await touchProfile(connection, req.user.id, bonusPoints)
    }
    const newBadges = await evaluateBadges(connection, req.user.id)
    return success(res, { score, passed, passScore: stage.passScore, bonusPoints, details, newBadges, dashboard: await buildDashboard(connection, req.user.id) }, passed ? '测评通过' : '继续练习后再试')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/career/reward/redeem', async function (req, res) {
  const connection = global.connection()
  try {
    const reward = REWARDS.find(item => item.key === (req.body && req.body.rewardKey))
    if (!reward) throw Object.assign(new Error('奖励不存在'), { status: 404 })
    const action = req.body && req.body.action
    if ((reward.type === 'fund_plan' || reward.type === 'stock_plan') && !['buy', 'sell'].includes(action)) {
      throw Object.assign(new Error('请选择买入计划或卖出计划'), { status: 400 })
    }
    await ensureProfile(connection, req.user.id)
    const update = await query(connection,
      'update career_profiles set available_points = available_points - ?, updated_at = now() where user_id = ? and available_points >= ?',
      [reward.cost, req.user.id, reward.cost]
    )
    if (!update.affectedRows) throw Object.assign(new Error('可用积分不足'), { status: 400 })
    const financial = reward.type === 'fund_plan' || reward.type === 'stock_plan'
    const status = financial ? 'pending_manual_confirmation' : 'ready_to_claim'
    const note = financial ? '仅记录奖励预算与操作计划，不构成投资建议，不会连接券商或自动下单。' : '请在现实中完成奖励后自行确认。'
    await query(connection,
      'insert into career_redemptions (user_id, reward_key, reward_title, reward_type, points_cost, money_amount, action, status, note) values (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, reward.key, reward.title, reward.type, reward.cost, reward.amount, financial ? action : null, status, note]
    )
    return success(res, await buildDashboard(connection, req.user.id), '奖励已兑换')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/career/device/create', async function (req, res) {
  const connection = global.connection()
  try {
    const token = 'cpg_' + crypto.randomBytes(24).toString('base64url')
    const name = String((req.body && req.body.name) || 'C#上位机').slice(0, 120)
    const result = await query(connection,
      'insert into career_device_tokens (user_id, device_name, token_hash, token_prefix) values (?, ?, ?, ?)',
      [req.user.id, name, hashToken(token), token.slice(0, 12)]
    )
    return success(res, { id: result.insertId, name, token, warning: '设备密钥只显示一次，请复制到上位机安全配置中。' }, '设备密钥已创建')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.get('/career/device/list', async function (req, res) {
  const connection = global.connection()
  try {
    const rows = await query(connection, 'select id, device_name, token_prefix, enabled, last_seen_at, created_at from career_device_tokens where user_id = ? order by created_at desc', [req.user.id])
    return success(res, rows)
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/career/device/revoke', async function (req, res) {
  const connection = global.connection()
  try {
    await query(connection, 'update career_device_tokens set enabled = false where id = ? and user_id = ?', [req.body && req.body.id, req.user.id])
    return success(res, null, '设备密钥已停用')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

router.post('/device/progress/report', async function (req, res) {
  const connection = global.connection()
  try {
    const token = req.headers['x-device-key']
    if (!token) throw Object.assign(new Error('缺少 X-Device-Key'), { status: 401 })
    const rows = await query(connection, 'select id, user_id from career_device_tokens where token_hash = ? and enabled = true limit 1', [hashToken(String(token))])
    if (!rows.length) throw Object.assign(new Error('设备密钥无效或已停用'), { status: 401 })
    await query(connection, 'update career_device_tokens set last_seen_at = now() where id = ?', [rows[0].id])
    const result = await recordProgress(connection, rows[0].user_id, req.body || {}, rows[0].id, 'csharp_device')
    return success(res, result, result.duplicate ? '重复事件已忽略' : '设备进度已接收')
  } catch (error) {
    return failure(res, error)
  } finally {
    connection.end()
  }
})

module.exports = router
