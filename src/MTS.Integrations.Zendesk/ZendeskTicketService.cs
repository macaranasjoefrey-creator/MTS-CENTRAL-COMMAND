using System.Collections.Concurrent;
using MTS.CentralCommand.Core.Models;

namespace MTS.Integrations.Zendesk;

public sealed class ZendeskTicketService
{
    private readonly ConcurrentDictionary<string, ZendeskIncidentSync> _correlationIndex = new();

    public Task<ZendeskIncidentSync> SyncFromVerificationAsync(
        string organizationId,
        string facilityId,
        string incidentId,
        VerificationResult verification,
        CancellationToken cancellationToken)
    {
        var correlationKey = $"{organizationId}:{verification.DeviceId}:{incidentId}";
        var status = verification.Passed ? "solved" : "open";
        var escalated = !verification.Passed;

        var record = _correlationIndex.AddOrUpdate(
            correlationKey,
            _ => new ZendeskIncidentSync(
                CorrelationKey: correlationKey,
                TicketId: $"ZD-{Math.Abs(correlationKey.GetHashCode()) % 90000 + 10000}",
                OrganizationId: organizationId,
                FacilityId: facilityId,
                DeviceId: verification.DeviceId,
                Status: status,
                Summary: verification.ObservedState,
                EscalatedToHuman: escalated),
            (_, existing) => existing with
            {
                Status = status,
                Summary = verification.ObservedState,
                EscalatedToHuman = escalated
            });

        return Task.FromResult(record);
    }
}
