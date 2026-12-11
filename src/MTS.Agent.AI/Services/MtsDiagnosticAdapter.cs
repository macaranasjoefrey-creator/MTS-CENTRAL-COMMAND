using System.Net.Http.Json;
using MTS.Agent.AI.Models;

namespace MTS.Agent.AI.Services;

/// <summary>
/// Routes sanitized endpoint diagnostics through Central Command's AI adapter.
/// Endpoints never connect directly to OpenCode or Ollama runtime ports.
/// </summary>
public sealed class MtsDiagnosticAdapter
{
    private readonly HttpClient _centralCommandClient;

    public MtsDiagnosticAdapter(HttpClient centralCommandClient)
    {
        _centralCommandClient = centralCommandClient;
    }

    public async Task<DiagnosticProposal> RequestProposalAsync(
        DiagnosticAnalysisRequest request,
        CancellationToken cancellationToken = default)
    {
        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(TimeSpan.FromSeconds(45));

        var response = await _centralCommandClient.PostAsJsonAsync(
            "/api/v1/diagnostics/analyze",
            request,
            timeoutCts.Token);

        response.EnsureSuccessStatusCode();

        var envelope = await response.Content.ReadFromJsonAsync<DiagnosticProposalEnvelope>(timeoutCts.Token)
            ?? throw new InvalidOperationException("Central Command returned an empty diagnostic proposal.");

        return envelope.Proposal;
    }
}
