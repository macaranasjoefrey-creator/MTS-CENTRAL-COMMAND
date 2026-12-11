namespace MTS.CentralCommand.Core.Models;

public sealed record PipelineDiagnosticRequest(
    string OrganizationId,
    string FacilityId,
    string DeviceId,
    string Symptom,
    string DiagnosticLog,
    string ProviderPreference = "auto"
);

public sealed record StructuredAiResponse(
    string IncidentId,
    string CorrelationId,
    string DeviceId,
    string Issue,
    string RootCause,
    string[] Evidence,
    string RecommendedAction,
    string? AutomationModuleId,
    Dictionary<string, string> Parameters,
    string RiskLevel,
    string VerificationMethod,
    string ExpectedResult,
    bool RecoveryAvailable,
    string RecoveryProcedure
);

public sealed record PolicyAuthorizationResult(
    bool Allowed,
    string InitialStatus,
    string Reason,
    string[] TargetDeviceIds
);

public sealed record VerificationResult(
    string TaskId,
    string DeviceId,
    bool Passed,
    string ObservedState,
    bool RecoveryInvoked,
    DateTimeOffset VerifiedAtUtc
);

public sealed record ZendeskIncidentSync(
    string CorrelationKey,
    string TicketId,
    string OrganizationId,
    string FacilityId,
    string DeviceId,
    string Status,
    string Summary,
    bool EscalatedToHuman
);
