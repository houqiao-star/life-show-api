# 就业能力成长 API

数据库初始化：

```bash
npm ci
node scripts/createCareerGrowthTables.js
```

受账号 Bearer Token 保护的接口位于 `/api/career/*`。C# 上位机使用 App 创建的一次性设备密钥，通过 `X-Device-Key` 请求：

```http
POST /api/device/progress/report
X-Device-Key: cpg_xxx
Content-Type: application/json

{
  "eventKey": "device-event-001",
  "taskKey": "device_protocol",
  "delta": 5,
  "durationMinutes": 30,
  "note": "完成Modbus重连测试"
}
```

`eventKey` 在同一账号内唯一，重试必须复用相同值。完整 .NET 8 示例见 `examples/csharp-career-client`。

金融类奖励只记录预算与买卖计划，不对接券商或自动交易。
