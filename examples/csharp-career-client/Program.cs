using CareerProgressDevice;

var deviceKey = Environment.GetEnvironmentVariable("LIFE_SHOW_DEVICE_KEY");
if (string.IsNullOrWhiteSpace(deviceKey))
{
    Console.Error.WriteLine("请先设置环境变量 LIFE_SHOW_DEVICE_KEY。设备密钥可在 App 的就业成长页面创建。");
    return 1;
}

var taskKey = args.ElementAtOrDefault(0) ?? "csharp_language";
var delta = double.TryParse(args.ElementAtOrDefault(1), out var parsedDelta) ? parsedDelta : 5;
var minutes = int.TryParse(args.ElementAtOrDefault(2), out var parsedMinutes) ? parsedMinutes : 25;
var note = args.ElementAtOrDefault(3) ?? "C#上位机自动上报";

using var httpClient = new HttpClient
{
    BaseAddress = new Uri("https://life-show-api.onrender.com/api/"),
    Timeout = TimeSpan.FromSeconds(30)
};
var client = new CareerProgressClient(httpClient, deviceKey);

try
{
    var result = await client.ReportAsync(taskKey, delta: delta, durationMinutes: minutes, note: note);
    Console.WriteLine($"{result.Message}，当前进度 {result.Data?.Progress:F0}%，获得 {result.Data?.PointsEarned ?? 0} 积分");
    if (result.Data?.NewBadges is { Length: > 0 })
        Console.WriteLine("新勋章：" + string.Join("、", result.Data.NewBadges.Select(x => x.Icon + x.Name)));
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine(error.Message);
    return 2;
}
