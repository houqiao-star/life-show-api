const fs = require('node:fs')
const path = require('node:path')
const { withTransaction } = require('../global')

const sql = fs.readFileSync(path.join(__dirname, 'createWeightHonors.sql'), 'utf8')
withTransaction(client => client.query(sql))
  .then(() => console.log('减重荣誉表已就绪'))
  .catch(error => {
    console.error('创建减重荣誉表失败', error.message)
    process.exitCode = 1
  })
