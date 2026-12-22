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

## PC 端用户进度权限

登录后的 PC 端通过 `GET /api/career/users` 查看就业能力进度：

- 普通账号只返回自己的进度。
- 管理员账号可分页、搜索并查看全部 Supabase 用户的进度。

管理员必须由服务端可信配置指定，不能由浏览器自行声明。任选一种方式：

```env
CAREER_ADMIN_USER_IDS=uuid-1,uuid-2
CAREER_ADMIN_EMAILS=admin@example.com
```

也可以在 Supabase Auth 用户的 `app_metadata` 中设置 `role: "admin"` 或在 `roles` 数组中加入 `admin`。修改 Render 环境变量后需要重新部署服务。
