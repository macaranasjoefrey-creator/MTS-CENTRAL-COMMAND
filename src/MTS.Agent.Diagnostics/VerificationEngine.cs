using MTS.CentralCommand.Core.Models;

namespace MTS.Agent.Diagnostics;

public sealed class VerificationEngine
{
    public VerificationResult VerifyExecution(
        string taskId,
        string deviceId,
        int exitCode,
        string observedOutput,
        bool recoveryInvoked = false)
    {
        var passed = exitCode == 0 && !string.IsNullOrWhiteSpace(observedOutput);
        return new VerificationResult(
            TaskId: taskId,
            DeviceId: deviceId,
            Passed: passed,
            ObservedState: observedOutput,
            RecoveryInvoked: recoveryInvoked,
            VerifiedAtUtc: DateTimeOffset.UtcNow
        );
    }
}
