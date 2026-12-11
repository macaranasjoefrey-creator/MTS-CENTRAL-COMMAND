using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using MTS.Agent.Core.Contracts;
using MTS.Agent.Security;

namespace MTS.Agent.Service;

public sealed class AgentWorker : BackgroundService
{
    private readonly ILogger<AgentWorker> _logger;
    private readonly IHttpClientFactory _httpClientFactory;
    private readonly DpapiDeviceIdentityStore _identityStore;
    private readonly string _localQueuePath;

    public AgentWorker(
        ILogger<AgentWorker> logger,
        IHttpClientFactory httpClientFactory,
        DpapiDeviceIdentityStore identityStore)
    {
        _logger = logger;
        _httpClientFactory = httpClientFactory;
        _identityStore = identityStore;
        var root = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData),
            "MTS",
            "Agent",
            "Queue");
        Directory.CreateDirectory(root);
        _localQueuePath = Path.Combine(root, "pending-tasks.json");
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("MTS Agent Background Service started.");

        var identity = await _identityStore.LoadAsync(stoppingToken);
        if (identity is null)
        {
            _logger.LogWarning("Endpoint not yet enrolled. Waiting for enrollment token via WinUI 3 or CLI bootstrap.");
        }

        var retryDelay = TimeSpan.FromSeconds(15);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                identity ??= await _identityStore.LoadAsync(stoppingToken);
                if (identity is not null)
                {
                    await SendHeartbeatAsync(identity, stoppingToken);
                    retryDelay = TimeSpan.FromSeconds(30);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Central Command communication failed. Retrying in {DelaySeconds}s.", retryDelay.TotalSeconds);
                retryDelay = TimeSpan.FromSeconds(Math.Min(retryDelay.TotalSeconds * 2, 300));
            }

            await Task.Delay(retryDelay, stoppingToken);
        }
    }

    private async Task SendHeartbeatAsync(DeviceEnrollmentResponse identity, CancellationToken ct)
    {
        var client = _httpClientFactory.CreateClient("CentralCommand");
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", identity.DeviceCredential);

        var drive = new DriveInfo(Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\");
        var freeGb = (int)Math.Max(0, drive.AvailableFreeSpace / (1024L * 1024L * 1024L));

        var payload = new HeartbeatPayload(
            ConnectionStatus: "online",
            AgentVersion: "1.0.0-sprint1",
            DiskFreeGb: freeGb,
            PendingUpdates: 0,
            PrintersDetected: 0
        );

        var response = await client.PostAsJsonAsync($"/api/v1/devices/{identity.Device.Id}/heartbeat", payload, ct);
        response.EnsureSuccessStatusCode();
        _logger.LogInformation("Heartbeat acknowledged by Central Command for {Hostname}.", identity.Device.Hostname);
    }

    public async Task PersistPendingTaskAsync(LocalTaskEnvelope envelope, CancellationToken ct = default)
    {
        var items = File.Exists(_localQueuePath)
            ? JsonSerializer.Deserialize<List<LocalTaskEnvelope>>(await File.ReadAllTextAsync(_localQueuePath, ct)) ?? []
            : [];
        items.Add(envelope);
        await File.WriteAllTextAsync(_localQueuePath, JsonSerializer.Serialize(items), ct);
    }
}
