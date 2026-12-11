using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using MTS.Agent.Core.Contracts;

namespace MTS.Agent.Security;

/// <summary>
/// Persists device enrollment identity and bearer credential encrypted via Windows DPAPI (LocalMachine scope).
/// </summary>
public sealed class DpapiDeviceIdentityStore
{
    private readonly string _identityFilePath;
    private static readonly byte[] Entropy = Encoding.UTF8.GetBytes("MTS-AGENT-IDENTITY-V1");

    public DpapiDeviceIdentityStore(string? programDataRoot = null)
    {
        var root = programDataRoot
            ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.CommonApplicationData), "MTS", "Agent");
        Directory.CreateDirectory(root);
        _identityFilePath = Path.Combine(root, "device-identity.dpapi");
    }

    public async Task SaveAsync(DeviceEnrollmentResponse identity, CancellationToken cancellationToken = default)
    {
        var json = JsonSerializer.Serialize(identity);
        var plaintextBytes = Encoding.UTF8.GetBytes(json);
        var protectedBytes = ProtectedData.Protect(plaintextBytes, Entropy, DataProtectionScope.LocalMachine);
        await File.WriteAllBytesAsync(_identityFilePath, protectedBytes, cancellationToken);
    }

    public async Task<DeviceEnrollmentResponse?> LoadAsync(CancellationToken cancellationToken = default)
    {
        if (!File.Exists(_identityFilePath))
        {
            return null;
        }

        var protectedBytes = await File.ReadAllBytesAsync(_identityFilePath, cancellationToken);
        var plaintextBytes = ProtectedData.Unprotect(protectedBytes, Entropy, DataProtectionScope.LocalMachine);
        return JsonSerializer.Deserialize<DeviceEnrollmentResponse>(Encoding.UTF8.GetString(plaintextBytes));
    }
}
