using System.Diagnostics;
using MTS.Agent.Core.Contracts;

namespace MTS.Agent.Automation;

/// <summary>
/// Executes strictly approved deterministic PowerShell / Windows Native API modules.
/// Never accepts raw scripts from AI runtimes.
/// </summary>
public sealed class WindowsPowerShellExecutor
{
    private static readonly IReadOnlyDictionary<string, string> ApprovedCommands =
        new Dictionary<string, string>
        {
            ["mod.inventory.collect"] = "Get-CimInstance Win32_ComputerSystem | ConvertTo-Json -Compress",
            ["mod.diagnostics.spooler"] = "Get-Service Spooler | Select-Object Name,Status | ConvertTo-Json -Compress",
            ["mod.remediate.spooler-reset"] = "Restart-Service -Name Spooler -Force; (Get-Service Spooler).Status",
        };

    public async Task<(int ExitCode, string Output)> ExecuteApprovedModuleAsync(
        string moduleId,
        TimeSpan timeout,
        CancellationToken cancellationToken)
    {
        if (!ApprovedCommands.TryGetValue(moduleId, out var command))
        {
            throw new InvalidOperationException($"Module '{moduleId}' is not registered in approved executor catalog.");
        }

        var psi = new ProcessStartInfo
        {
            FileName = "powershell.exe",
            Arguments = $"-NoProfile -NonInteractive -ExecutionPolicy RemoteSigned -Command \"{command}\"",
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
        };

        using var process = Process.Start(psi)
            ?? throw new InvalidOperationException("Failed to launch Windows PowerShell host.");
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        cts.CancelAfter(timeout);

        var stdout = await process.StandardOutput.ReadToEndAsync(cts.Token);
        await process.WaitForExitAsync(cts.Token);
        return (process.ExitCode, stdout.Trim());
    }
}
