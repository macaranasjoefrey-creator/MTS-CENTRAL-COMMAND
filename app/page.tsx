import { CentralCommandApp } from '@/components/mts/CentralCommandApp';
import { getRecentAiReasoningLogs } from '@/lib/mts/ai/logger';
import { probeAiProviders } from '@/lib/mts/ai/providers';
import { readStore } from '@/lib/mts/store';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const state = readStore();
  const defaultOrgId = state.organizations[0]?.id ?? 'org-northstar';
  const initialProviders = await probeAiProviders();
  const initialReasoningLogs = getRecentAiReasoningLogs(15);

  const initialInvestigations = (state.investigations ?? []).filter(
    (i) => i.organizationId === defaultOrgId
  );
  const invIds = new Set(initialInvestigations.map((i) => i.id));

  return (
    <CentralCommandApp
      initialOrganizations={state.organizations}
      initialFacilities={state.facilities.filter((f) => f.organizationId === defaultOrgId)}
      initialGroups={state.groups.filter((g) => g.organizationId === defaultOrgId)}
      initialDevices={state.devices.filter((d) => d.organizationId === defaultOrgId)}
      initialModules={state.modules}
      initialTasks={state.tasks.filter((t) => t.organizationId === defaultOrgId)}
      initialAuditLogs={state.auditLogs.filter((a) => a.organizationId === defaultOrgId)}
      initialTokens={state.enrollmentTokens
        .filter((t) => t.organizationId === defaultOrgId)
        .map((t) => ({
          id: t.id,
          organizationId: t.organizationId,
          facilityId: t.facilityId,
          tokenPrefix: t.tokenPrefix,
          issuedBy: t.issuedBy,
          expiresAt: t.expiresAt,
          consumedAt: t.consumedAt,
          consumedByDeviceId: t.consumedByDeviceId,
          createdAt: t.createdAt,
        }))}
      initialProviders={initialProviders}
      initialReasoningLogs={initialReasoningLogs}
      initialZendeskTickets={(state.zendeskTickets ?? []).filter(
        (z) => z.organizationId === defaultOrgId
      )}
      initialPrinters={(state.printers ?? []).filter(
        (p) => p.organizationId === defaultOrgId
      )}
      initialPackages={state.packages ?? []}
      initialAiSettings={state.aiSettings}
      initialInvestigations={initialInvestigations}
      initialDiagnosticSessions={(state.diagnosticSessions ?? []).filter((d) =>
        invIds.has(d.supportRequestId)
      )}
      initialVerificationRecords={(state.verificationRecords ?? []).filter((v) =>
        invIds.has(v.supportRequestId)
      )}
      initialEscalations={(state.escalations ?? []).filter((e) =>
        invIds.has(e.supportRequestId)
      )}
      initialCustomerNotifications={(state.customerNotifications ?? []).filter((n) =>
        invIds.has(n.supportRequestId)
      )}
      initialZendeskSyncQueue={(state.zendeskSyncQueue ?? []).filter((q) =>
        invIds.has(q.supportRequestId)
      )}
    />
  );
}
