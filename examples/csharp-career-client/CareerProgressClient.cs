using System.Net.Http.Json;
using System.Text.Json;

namespace CareerProgressDevice;

public sealed class CareerProgressClient(HttpClient httpClient, string deviceKey)
{
    public async Task<ProgressReportResult> ReportAsync(
        string taskKey,
        double? delta = null,
        double? absolute = null,
        int durationMinutes = 0,
        string note = "",
        string? eventKey = null,
        CancellationToken cancellationToken = default)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, "device/progress/report");
        request.Headers.Add("X-Device-Key", deviceKey);
        request.Content = JsonContent.Create(new
        {
            taskKey,
            delta,
            absolute,
            durationMinutes,
            note,
            eventKey = eventKey ?? Guid.NewGuid().ToString("N"),
            occurredAt = DateTimeOffset.Now
        });

        using var response = await httpClient.SendAsync(request, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode)
            throw new HttpRequestException($"进度上报失败 ({(int)response.StatusCode}): {body}");

        return JsonSerializer.Deserialize<ProgressReportResult>(body, JsonOptions)
               ?? throw new InvalidOperationException("服务端返回为空");
    }

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };
}

public sealed record ProgressReportResult(int Code, bool Success, string Message, ProgressData? Data);
public sealed record ProgressData(bool Duplicate, double Progress, int PointsEarned, Badge[]? NewBadges);
public sealed record Badge(string Key, string Name, string Icon, string Description);
