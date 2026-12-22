# 减重荣誉

## 发布顺序

1. 核对 `global.js` 中实际传给 `new Pool` 的目标数据库。当前项目沿用既有连接池配置。运行 `npm run db:weight`，或在目标 Supabase 项目的 SQL Editor 中执行 `scripts/createWeightHonors.sql`。迁移可重复运行。新版体重保存、删除和荣誉查询依赖这张表。
2. 发布 `life-show-api`。后端数据库角色需要读写 `public.weight_honors`、`public.slimming` 并能读取 `auth.users`。新表启用 RLS，普通客户端无直接写入权限。
3. 发布 App 和 PC。App 默认使用 `https://life-show-api.onrender.com/api`。PC 保留旧的生产地址，若两端要用 App 的默认服务，请在 PC 构建环境配置 `REACT_APP_API_ORIGIN=https://life-show-api.onrender.com` 后运行 `npm run build`，域名末尾省略 `/api`。这一配置适用于整个 PC 站点。
4. 使用同一账号打开健康页和 PC 的“减重荣誉”页面（`/#/weight-honors`）。同步后刷新另一端核对领取状态。若需要退回旧版，先回退客户端，再回退后端，保留荣誉表。

## 接口与数据

以下接口都使用用户登录凭证 `Authorization: Bearer <accessToken>`。个人操作从验证后的登录态获取账号，忽略请求传入的用户 ID。

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/api/slimming/honors` | 按本人完整历史补发勋章，返回变化、最佳减重、下一枚、勋章和领取时间 |
| POST | `/api/slimming/honors/claim` | 提交 `{"badgeKey":"silver"}`，返回更新后的进度和 `alreadyClaimed` |
| GET | `/api/slimming/honors/users?current=1&size=20&keyword=` | 管理员按邮箱或手机号搜索，最多每页 50 人。返回账号标识、减重变化及勋章进度 |
| POST | `/api/slimming/health/save` 和 `/api/slimming/health/delete` | 保留原有 data，新增顶层 honors。体重写入和勋章发放在同一事务内提交 |

历史数据在本人首次查询、保存、删除或领取时结算。管理员列表只读取并计算进度，不代领。管理员由 Supabase 的 `app_metadata.role` 或 `app_metadata.roles` 中的 `admin` 指定，也可以在后端设置逗号分隔的 `WEIGHT_ADMIN_USER_IDS`。就业模块专用白名单不自动获得健康数据权限。

以按日期和时间排序的首条有效记录作为起点，减去最低体重再从千克换算成斤。门槛为 1、2、5、10、20、30 斤。修改或删除记录后重新计算当前统计，已写入的勋章及领取时间独立保留。删除账号会级联清除荣誉。奖励是个人心愿，兑换不涉及支付。

未登录返回 401，非管理员访问列表或领取未解锁奖励返回 403，未知勋章返回 400。同一勋章重复领取返回首次领取时间。

## 测试

安装开发依赖后运行 `npm run test:weight`。测试在内存 PostgreSQL 中执行迁移及 HTTP 请求，使用模拟身份，不连接线上 Supabase。
