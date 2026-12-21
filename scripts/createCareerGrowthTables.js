const fs = require('fs')
const path = require('path')
const { connection: createConnection } = require('../global')

const SQL = fs.readFileSync(path.join(__dirname, 'createCareerGrowthTables.sql'), 'utf8')

function ensureCareerGrowthTables () {
  const connection = createConnection()
  connection.query(SQL, function (error) {
    connection.end()
    if (error) {
      console.error('创建就业能力成长表失败:', error)
      process.exitCode = 1
      return
    }
    console.log('就业能力成长表已创建或已存在')
  })
}

if (require.main === module) ensureCareerGrowthTables()

module.exports = { ensureCareerGrowthTables }
