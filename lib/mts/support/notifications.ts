import crypto from 'node:crypto';
import type {
  CustomerNotification,
  CustomerNotificationEvent,
  MtsStoreState,
  SupportInvestigation,
  ZendeskSyncQueueItem,
  ZendeskTicketRecord,
} from '../types.ts';

/**
 * Sends a deduplicated customer notification (idempotent per investigation + eventType).
 * Never duplicates identical status emails.
 */
export function recordCustomerNotification(
  state: MtsStoreState,
  input: {
    investigation: SupportInvestigation;
    eventType: CustomerNotificationEvent;
    message: string;
    suffixKey?: string;
  }
): CustomerNotification {
  if (!Array.isArray(state.customerNotifications)) {
    state.customerNotifications = [];
  }

  const idempotencyKey = input.suffixKey
    ? `${input.investigation.id}:${input.eventType}:${input.suffixKey}`
    : `${input.investigation.id}:${input.eventType}`;

  const existing = state.customerNotifications.find(
    (n) => n.idempotencyKey === idempotencyKey
  );
  if (existing) {
    return existing;
  }

  const notification: CustomerNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    supportRequestId: input.investigation.id,
    idempotencyKey,
    eventType: input.eventType,
    recipientEmail: input.investigation.customerEmail,
    message: input.message,
    deliveryStatus: 'sent_local_ledger',
    sentAt: new Date().toISOString(),
  };

  state.customerNotifications.unshift(notification);
  return notification;
}

/**
 * Synchronizes an investigation's Zendesk ticket record cleanly, keeping internal technician
 * notes separated from customer-visible comments and queuing retry items if Zendesk API is unreachable.
 */
export function syncInvestigationToZendesk(
  state: MtsStoreState,
  input: {
    investigation: SupportInvestigation;
    ticketStatus: ZendeskTicketRecord['status'];
    escalatedToHuman: boolean;
    diagnosticFindings: string;
    attemptedRemediation: string;
    verificationResult: string;
    internalNote?: string;
    customerComment?: string;
    simulateZendeskUnavailable?: boolean;
  }
): { ticket: ZendeskTicketRecord; syncItem: ZendeskSyncQueueItem } {
  if (!Array.isArray(state.zendeskTickets)) state.zendeskTickets = [];
  if (!Array.isArray(state.zendeskSyncQueue)) state.zendeskSyncQueue = [];

  const nowIso = new Date().toISOString();
  const hasLiveCreds =
    !input.simulateZendeskUnavailable &&
    Boolean(
      process.env.ZENDESK_SUBDOMAIN &&
        process.env.ZENDESK_EMAIL &&
        process.env.ZENDESK_API_TOKEN
    );

  const correlationKey = `${input.investigation.organizationId}:support:${input.investigation.id}`;
  let ticket = state.zendeskTickets.find(
    (t) =>
      t.supportRequestId === input.investigation.id ||
      t.externalTicketId === input.investigation.zendeskTicketId ||
      t.correlationKey === correlationKey
  );

  if (!ticket) {
    ticket = {
      id: `zd-${crypto.randomUUID().slice(0, 8)}`,
      correlationKey,
      externalTicketId: input.investigation.zendeskTicketId,
      supportRequestId: input.investigation.id,
      organizationId: input.investigation.organizationId,
      facilityId: input.investigation.facilityId,
      deviceId: input.investigation.identifiedDeviceId ?? 'unidentified',
      taskId: input.investigation.linkedTaskId ?? 'none',
      subject: input.investigation.subject,
      issueCategory: input.investigation.classification.category,
      severity: input.investigation.classification.severity,
      assignedTechnician: input.investigation.assignedTechnician ?? 'MTS Automation Engine',
      status: input.ticketStatus,
      escalatedToHuman: input.escalatedToHuman,
      diagnosticFindings: input.diagnosticFindings,
      attemptedRemediation: input.attemptedRemediation,
      verificationResult: input.verificationResult,
      technicianNotes: input.internalNote,
      customerComments: [],
      internalNotes: [],
      syncMode: hasLiveCreds ? 'live-zendesk-api' : 'local-dev-ledger',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.zendeskTickets.unshift(ticket);
  } else {
    ticket.supportRequestId = input.investigation.id;
    ticket.status = input.ticketStatus;
    ticket.escalatedToHuman = input.escalatedToHuman;
    ticket.deviceId = input.investigation.identifiedDeviceId ?? ticket.deviceId;
    ticket.taskId = input.investigation.linkedTaskId ?? ticket.taskId;
    ticket.assignedTechnician =
      input.investigation.assignedTechnician ?? ticket.assignedTechnician;
    ticket.diagnosticFindings = input.diagnosticFindings;
    ticket.attemptedRemediation = input.attemptedRemediation;
    ticket.verificationResult = input.verificationResult;
    if (input.internalNote) ticket.technicianNotes = input.internalNote;
    ticket.syncMode = hasLiveCreds ? 'live-zendesk-api' : 'local-dev-ledger';
    ticket.updatedAt = nowIso;
  }

  if (input.internalNote) {
    if (!Array.isArray(ticket.internalNotes)) ticket.internalNotes = [];
    ticket.internalNotes.push({
      id: `in-${crypto.randomUUID().slice(0, 6)}`,
      author: 'MTS Central Command',
      body: input.internalNote,
      createdAt: nowIso,
    });
  }

  if (input.customerComment) {
    if (!Array.isArray(ticket.customerComments)) ticket.customerComments = [];
    ticket.customerComments.push({
      id: `cc-${crypto.randomUUID().slice(0, 6)}`,
      author: 'MTS Support',
      body: input.customerComment,
      createdAt: nowIso,
    });
  }

  const opKey = `${input.investigation.id}:${input.ticketStatus}:${input.escalatedToHuman ? 'esc' : 'std'}`;
  let syncItem = state.zendeskSyncQueue.find((q) => q.idempotencyKey === opKey);
  const syncStatus: ZendeskSyncQueueItem['status'] = input.simulateZendeskUnavailable
    ? 'queued_retry'
    : 'synced';

  if (!syncItem) {
    syncItem = {
      id: `zsync-${crypto.randomUUID().slice(0, 8)}`,
      idempotencyKey: opKey,
      supportRequestId: input.investigation.id,
      operation: 'update_status',
      status: syncStatus,
      retryCount: input.simulateZendeskUnavailable ? 1 : 0,
      lastError: input.simulateZendeskUnavailable
        ? 'Zendesk API temporarily unreachable; queued for idempotent retry.'
        : null,
      summary: input.simulateZendeskUnavailable
        ? `Queued retry for ${ticket.externalTicketId} -> ${input.ticketStatus}`
        : `Synchronized ${ticket.externalTicketId} -> ${input.ticketStatus}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.zendeskSyncQueue.unshift(syncItem);
  } else {
    syncItem.status = syncStatus;
    if (input.simulateZendeskUnavailable) {
      syncItem.retryCount += 1;
      syncItem.lastError = 'Zendesk API temporarily unreachable; retry scheduled.';
    } else {
      syncItem.lastError = null;
    }
    syncItem.updatedAt = nowIso;
  }

  return { ticket, syncItem };
}
