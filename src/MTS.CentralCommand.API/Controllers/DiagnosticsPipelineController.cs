using Microsoft.AspNetCore.Mvc;
using MTS.CentralCommand.Core.Models;
using MTS.Integrations.Zendesk;

namespace MTS.CentralCommand.API.Controllers;

[ApiController]
[Route("api/v1/pipeline")]
public sealed class DiagnosticsPipelineController : ControllerBase
{
    private readonly MtsAiAdapterService _aiAdapter;
    private readonly MtsPolicyEngine _policyEngine;
    private readonly ZendeskTicketService _zendesk;

    public DiagnosticsPipelineController(
        MtsAiAdapterService aiAdapter,
        MtsPolicyEngine policyEngine,
        ZendeskTicketService zendesk)
    {
        _aiAdapter = aiAdapter;
        _policyEngine = policyEngine;
        _zendesk = zendesk;
    }

    [HttpPost("diagnose-and-authorize")]
    public async Task<ActionResult<object>> DiagnoseAndAuthorize(
        [FromBody] PipelineDiagnosticRequest request,
        CancellationToken cancellationToken)
    {
        var aiResponse = await _aiAdapter.AnalyzeAsync(request, cancellationToken);
        var policyDecision = _policyEngine.Authorize(request, aiResponse);

        if (!policyDecision.Allowed)
        {
            return Forbid();
        }

        return Ok(new { aiResponse, policyDecision });
    }

    [HttpPost("verification-report")]
    public async Task<ActionResult<ZendeskIncidentSync>> ReportVerification(
        [FromBody] VerificationResult verification,
        [FromQuery] string organizationId,
        [FromQuery] string facilityId,
        [FromQuery] string incidentId,
        CancellationToken cancellationToken)
    {
        var sync = await _zendesk.SyncFromVerificationAsync(
            organizationId,
            facilityId,
            incidentId,
            verification,
            cancellationToken);

        return Ok(sync);
    }
}

public sealed class MtsAiAdapterService
{
    private readonly HttpClient _openCodeClient;

    public MtsAiAdapterService(HttpClient openCodeClient)
    {
        _openCodeClient = openCodeClient;
    }

    public async Task<StructuredAiResponse> AnalyzeAsync(
        PipelineDiagnosticRequest request,
        CancellationToken cancellationToken)
    {
        // Localhost OpenCode Server boundary; never invoked directly by client endpoints.
        var health = await _openCodeClient.GetAsync("/global/health", cancellationToken);
        health.EnsureSuccessStatusCode();

        throw new NotSupportedException(
            "Configure OpenCode session prompt mapping and configurable model provider endpoint.");
    }
}

public sealed class MtsPolicyEngine
{
    private static readonly HashSet<string> ApprovedModules =
    [
        "mod.inventory.collect",
        "mod.diagnostics.spooler",
        "mod.remediate.spooler-reset",
        "mod.printers.provision-driver",
        "mod.system.registry-baseline"
    ];

    public PolicyAuthorizationResult Authorize(
        PipelineDiagnosticRequest request,
        StructuredAiResponse aiResponse)
    {
        if (string.IsNullOrWhiteSpace(aiResponse.AutomationModuleId)
            || !ApprovedModules.Contains(aiResponse.AutomationModuleId))
        {
            return new PolicyAuthorizationResult(
                Allowed: false,
                InitialStatus: "denied",
                Reason: "Unknown or unapproved automation module rejected by MTS Policy Engine.",
                TargetDeviceIds: []
            );
        }

        var requiresHuman = aiResponse.RiskLevel is "privileged" or "high_risk";
        return new PolicyAuthorizationResult(
            Allowed: true,
            InitialStatus: requiresHuman ? "pending_approval" : "queued",
            Reason: requiresHuman
                ? "AI proposal requires human administrator approval prior to execution."
                : "Authorized for deterministic MTS Execution Service dispatch.",
            TargetDeviceIds: [request.DeviceId]
        );
    }
}
