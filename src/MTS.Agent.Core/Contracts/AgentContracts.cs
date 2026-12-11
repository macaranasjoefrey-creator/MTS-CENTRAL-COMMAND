namespace MTS.Agent.Core.Contracts;

public enum RiskLevel
{
    ReadOnly = 1,
    LowRisk = 2,
    Privileged = 3,
    HighRisk = 4
}

public sealed record DeviceEnrollmentRequest(
    string EnrollmentToken,
    string Hostname,
    string HardwareFingerprint,
    string OsVersion,
    string AgentVersion,
    string IpAddress,
    string CpuModel,
    int MemoryGb,
    int DiskFreeGb
);

public sealed record DeviceEnrollmentResponse(
    EnrolledDeviceIdentity Device,
    string DeviceCredential,
    string OrganizationId,
    string FacilityId
);

public sealed record EnrolledDeviceIdentity(
    string Id,
    string OrganizationId,
    string FacilityId,
    string Hostname,
    string HardwareFingerprint,
    string AgentVersion
);

public sealed record HeartbeatPayload(
    string ConnectionStatus,
    string AgentVersion,
    int DiskFreeGb,
    int PendingUpdates,
    int PrintersDetected
);

public sealed record LocalTaskEnvelope(
    string TaskId,
    string ModuleId,
    RiskLevel RiskLevel,
    int RetryCount,
    int MaxRetries,
    DateTimeOffset CreatedAtUtc,
    string Status
);
