using System.Text.Json.Serialization;

namespace MTS.Agent.AI.Models;

public sealed record DiagnosticAnalysisRequest(
    string OrganizationId,
    string DeviceId,
    string Symptom,
    string DiagnosticLog,
    string ProviderPreference = "auto"
);

public sealed record DiagnosticProposalEnvelope(
    [property: JsonPropertyName("proposal")] DiagnosticProposal Proposal
);

public sealed record DiagnosticProposal(
    string IncidentId,
    string CorrelationId,
    string Summary,
    string ProbableCause,
    string[] Evidence,
    string RecommendedAction,
    string? RecommendedModuleId,
    Dictionary<string, string> RecommendedParameters,
    string ExpectedOutcome,
    string VerificationMethod,
    string RecoveryProcedure,
    double Confidence,
    bool RequiresHumanApproval,
    string RuntimeProvider,
    string ModelId,
    int DurationMs,
    string PolicyGateStatus,
    string PolicyGateReason
);
