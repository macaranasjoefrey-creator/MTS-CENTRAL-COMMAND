using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using MTS.Agent.Core.Contracts;
using MTS.Agent.Security;

namespace MTS.Agent.Windows.Services;

/// <summary>
/// Handles operator-initiated workstation enrollment from the WinUI 3 interface
/// using a single-use token issued in MTS Central Command.
/// </summary>
public sealed class EnrollmentCoordinator
{
    private readonly HttpClient _httpClient;
    private readonly DpapiDeviceIdentityStore _identityStore;

    public EnrollmentCoordinator(HttpClient httpClient, DpapiDeviceIdentityStore identityStore)
    {
        _httpClient = httpClient;
        _identityStore = identityStore;
    }

    public async Task<DeviceEnrollmentResponse> EnrollWorkstationAsync(
        string enrollmentToken,
        CancellationToken cancellationToken = default)
    {
        var hostname = Environment.MachineName;
        var fingerprint = ComputeMachineFingerprint(hostname);

        var request = new DeviceEnrollmentRequest(
            EnrollmentToken: enrollmentToken.Trim(),
            Hostname: hostname,
            HardwareFingerprint: fingerprint,
            OsVersion: Environment.OSVersion.VersionString,
            AgentVersion: "1.0.0-sprint1",
            IpAddress: "127.0.0.1",
            CpuModel: Environment.GetEnvironmentVariable("PROCESSOR_IDENTIFIER") ?? "x64 Windows CPU",
            MemoryGb: 16,
            DiskFreeGb: 128
        );

        var response = await _httpClient.PostAsJsonAsync("/api/v1/enroll", request, cancellationToken);
        response.EnsureSuccessStatusCode();

        var result = await response.Content.ReadFromJsonAsync<DeviceEnrollmentResponse>(cancellationToken)
            ?? throw new InvalidOperationException("Central Command returned an empty enrollment response.");

        await _identityStore.SaveAsync(result, cancellationToken);
        return result;
    }

    private static string ComputeMachineFingerprint(string hostname)
    {
        var raw = $"{hostname}:{Environment.ProcessorCount}:{Environment.UserDomainName}";
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(raw));
        return $"WIN-{Convert.ToHexString(hash)[..16]}";
    }
}
