# C# 上位机进度上报示例

1. 在 App 的“我的 → 就业能力成长 → 连接C#上位机”中创建设备密钥。
2. 把密钥写入上位机所在电脑的环境变量，不要提交到 Git：

```powershell
$env:LIFE_SHOW_DEVICE_KEY="cpg_xxx"
```

3. 上报一次学习或项目进度：

```powershell
dotnet run -- csharp_language 10 30 "完成异步编程练习"
```

参数依次为：任务键、增加百分比、投入分钟数、说明。网络重试时请复用同一个 `eventKey`，服务端会进行幂等去重。

常用任务键：`csharp_language`、`git_workflow`、`sql_basics`、`winforms_wpf`、`async_io`、`device_protocol`、`architecture`、`testing`、`logging_deployment`、`upper_machine_mvp`、`api_sync`、`release_docs`、`portfolio`、`interview`、`applications`。
