export type RiskLevel = 1 | 2 | 3 | 4;

export type OperatorRole = 'admin' | 'technician' | 'viewer';

export type TargetScope = 'device' | 'group' | 'facility';

export type TaskOrigin = 'operator' | 'ai_proposal' | 'scheduled_policy';

export type TaskStatus =
  | 'pending_approval'
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'rejected'
  | 'cancelled';

export type ConnectionStatus = 'online' | 'offline' | 'degraded' | 'maintenance';

export type SupportIssueCategory =
  | 'Computer Problems'
  | 'Printer Problems'
  | 'Internet and Network Issues'
  | 'Microsoft 365'
  | 'Email Problems'
  | 'Software Installation'
  | 'Hardware Issues'
  | 'Account and Access Problems'
  | 'Configuration Requests'
  | 'Other Technical Issues';

export type InvestigationStatus =
  | 'new_ticket'
  | 'classifying'
  | 'device_identifying'
  | 'diagnosing'
  | 'ai_analyzing'
  | 'awaiting_approval'
  | 'remediating'
  | 'verifying'
  | 'escalated'
  | 'resolved';

export type AiAnalysisStatus =
  | 'not_started'
  | 'analyzing'
  | 'proposal_ready'
  | 'unavailable_deterministic_fallback'
  | 'human_escalation_recommended'
  | 'completed';

export type PolicyDecision =
  | 'APPROVED'
  | 'REJECTED'
  | 'AWAITING_APPROVAL'
  | 'HUMAN_REVIEW_REQUIRED';

export type VerificationOutcome =
  | 'VERIFIED_SUCCESS'
  | 'VERIFICATION_FAILED'
  | 'PARTIALLY_RESOLVED'
  | 'VERIFICATION_UNAVAILABLE';

export type CustomerNotificationEvent =
  | 'ticket_received'
  | 'investigation_started'
  | 'diagnostics_completed'
  | 'additional_info_required'
  | 'technician_assigned'
  | 'remediation_initiated'
  | 'issue_resolved'
  | 'incident_escalated';

export interface Organization {
  id: string;
  slug: string;
  name: string;
}

export interface Facility {
  id: string;
  organizationId: string;
  code: string;
  name: string;
  timezone: string;
}

export interface DeviceGroup {
  id: string;
  organizationId: string;
  facilityId: string;
  name: string;
  description: string;
  deviceIds: string[];
}

export interface EnrolledDevice {
  id: string;
  organizationId: string;
  facilityId: string;
  hostname: string;
  hardwareFingerprint: string;
  osVersion: string;
  agentVersion: string;
  connectionStatus: ConnectionStatus;
  lastHeartbeatAt: string;
  enrolledAt: string;
  ipAddress: string;
  cpuModel: string;
  memoryGb: number;
  diskFreeGb: number;
  pendingUpdates: number;
  printersDetected: number;
  currentActivity?: string;
  supportedCapabilities?: string[];
  primaryUserEmail?: string;
}

export interface EnrollmentTokenRecord {
  id: string;
  organizationId: string;
  facilityId: string;
  tokenHash: string;
  tokenPrefix: string;
  issuedBy: string;
  expiresAt: string;
  consumedAt: string | null;
  consumedByDeviceId: string | null;
  createdAt: string;
}

export interface AutomationModule {
  id: string;
  version: string;
  name: string;
  category:
    | 'inventory'
    | 'diagnostics'
    | 'printers'
    | 'software'
    | 'drivers'
    | 'configuration'
    | 'recovery'
    | 'm365'
    | 'network'
    | 'system';
  description: string;
  riskLevel: RiskLevel;
  requiredPrivilege: 'LocalUser' | 'LocalService' | 'SYSTEM';
  supportedPlatforms: string[];
  preconditions: string[];
  validationProcedure: string;
  recoveryProcedure: string;
  hasRecoveryProcedure: boolean;
  isApproved: boolean;
  timeoutSeconds: number;
  lastExecutedAt?: string | null;
}

export interface AutomationTask {
  id: string;
  organizationId: string;
  facilityId: string | null;
  supportRequestId?: string | null;
  moduleId: string;
  moduleName: string;
  targetScope: TargetScope;
  targetId: string;
  targetLabel: string;
  targetDeviceIds: string[];
  riskLevel: RiskLevel;
  status: TaskStatus;
  requestedBy: string;
  approvedBy: string | null;
  origin: TaskOrigin;
  policyReason: string;
  parameters: Record<string, string>;
  resultSummary: string | null;
  durationSeconds?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  organizationId: string;
  correlationId?: string;
  actor: string;
  actorRole: OperatorRole | 'endpoint_agent' | 'policy_engine' | 'customer_portal' | 'zendesk_webhook';
  action: string;
  targetType:
    | 'device'
    | 'enrollment_token'
    | 'task'
    | 'diagnostic'
    | 'policy'
    | 'package'
    | 'printer'
    | 'ai_config'
    | 'support_request'
    | 'zendesk_sync'
    | 'escalation';
  targetId: string;
  outcome: 'allowed' | 'denied' | 'pending' | 'completed' | 'failed';
  detail: string;
  createdAt: string;
}

export interface DiagnosticProposal {
  incidentId: string;
  correlationId: string;
  summary: string;
  probableCause: string;
  evidence: string[];
  recommendedAction: string;
  recommendedModuleId: string | null;
  recommendedParameters: Record<string, string>;
  expectedOutcome: string;
  verificationMethod: string;
  recoveryProcedure: string;
  confidence: number;
  risks: string[];
  requiresHumanApproval: boolean;
  runtimeProvider: 'opencode-server' | 'ollama-local' | 'gemini-hosted';
  modelId: string;
  durationMs: number;
  policyGateStatus: 'approved_for_queue' | 'requires_human_approval' | 'blocked_unknown_module';
  policyGateReason: string;
  rawContract?: unknown;
}

export interface ZendeskTicketRecord {
  id: string;
  correlationKey: string;
  externalTicketId: string;
  supportRequestId?: string | null;
  organizationId: string;
  facilityId: string | null;
  deviceId: string;
  taskId: string;
  subject: string;
  issueCategory?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  assignedTechnician?: string;
  status: 'new' | 'open' | 'pending_human' | 'in_progress' | 'solved' | 'escalated';
  escalatedToHuman: boolean;
  diagnosticFindings: string;
  attemptedRemediation: string;
  verificationResult: string;
  technicianNotes?: string;
  customerComments?: { id: string; author: string; body: string; createdAt: string }[];
  internalNotes?: { id: string; author: string; body: string; createdAt: string }[];
  syncMode: 'live-zendesk-api' | 'local-dev-ledger';
  updatedAt: string;
  createdAt: string;
}

export interface PrinterProfile {
  id: string;
  organizationId: string;
  facilityId: string;
  name: string;
  model: string;
  driverName: string;
  driverVersion: string;
  portAddress: string;
  packageAvailable: boolean;
  supportedOs: string;
  deploymentStatus: 'deployed' | 'ready' | 'attention_required';
  deployedEndpoints: number;
  lastDeployedAt: string | null;
}

export interface PackageArtifact {
  id: string;
  name: string;
  category: 'software' | 'driver' | 'configuration';
  version: string;
  publisher: string;
  sha256: string;
  signatureStatus: 'signed_trusted' | 'unsigned' | 'expired';
  integrityStatus: 'verified' | 'unverified';
  approvalStatus: 'approved' | 'pending_review' | 'deprecated';
  compatibility: string;
  sizeMb: number;
  updatedAt: string;
}

export interface AiRuntimeSettings {
  diagnosticsEnabled: boolean;
  preferredProvider: 'auto' | 'opencode' | 'ollama' | 'gemini';
  selectedModel: string;
  timeoutSeconds: number;
  requireHumanApprovalLevel3: boolean;
  lastSuccessfulInferenceAt: string | null;
}

export interface SupportClassification {
  category: SupportIssueCategory;
  technicalService: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  automationAvailable: boolean;
  requiresHumanIntervention: boolean;
  recommendedDiagnosticSuite: 'printer' | 'computer' | 'network' | 'software' | 'm365' | 'manual';
  recommendedModuleId: string | null;
  rationale: string;
}

export interface DiagnosticFinding {
  id: string;
  problemCode: string;
  summary: string;
  severity: 'info' | 'warning' | 'error';
  evidence: string[];
  errorCodes: string[];
  relevantConfig: Record<string, string>;
}

export interface DiagnosticSession {
  id: string;
  supportRequestId: string;
  correlationId: string;
  deviceId: string;
  issueCategory: SupportIssueCategory;
  moduleSuite: 'printer' | 'computer' | 'network' | 'software' | 'm365' | 'manual';
  status: 'completed' | 'unavailable' | 'failed';
  findings: DiagnosticFinding[];
  durationMs: number;
  executedAt: string;
}

export interface VerificationCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface VerificationRecord {
  id: string;
  supportRequestId: string;
  taskId: string;
  deviceId: string;
  outcome: VerificationOutcome;
  checks: VerificationCheck[];
  summary: string;
  verifiedAt: string;
}

export interface EscalationRecord {
  id: string;
  supportRequestId: string;
  zendeskTicketId: string;
  reason: string;
  assignedTechnician: string;
  handoffSummary: string;
  remainingIssues: string;
  createdAt: string;
}

export interface CustomerNotification {
  id: string;
  supportRequestId: string;
  idempotencyKey: string;
  eventType: CustomerNotificationEvent;
  recipientEmail: string;
  message: string;
  deliveryStatus: 'sent_local_ledger' | 'queued_retry' | 'delivered';
  sentAt: string;
}

export interface ZendeskSyncQueueItem {
  id: string;
  idempotencyKey: string;
  supportRequestId: string;
  operation: 'create_ticket' | 'update_status' | 'add_internal_note' | 'add_public_comment';
  status: 'synced' | 'queued_retry' | 'failed';
  retryCount: number;
  lastError: string | null;
  summary: string;
  updatedAt: string;
  createdAt: string;
}

export interface SupportTimelineEvent {
  id: string;
  stage:
    | 'customer_portal'
    | 'zendesk_intake'
    | 'classification'
    | 'device_identification'
    | 'agent_diagnostics'
    | 'opencode_analysis'
    | 'policy_validation'
    | 'remediation'
    | 'verification'
    | 'escalation'
    | 'customer_notification';
  title: string;
  detail: string;
  status: 'completed' | 'pending' | 'warning' | 'failed';
  actor: string;
  timestamp: string;
}

export interface SupportInvestigation {
  id: string;
  correlationId: string;
  zendeskTicketId: string;
  organizationId: string;
  facilityId: string | null;
  customerId: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  description: string;
  reportedCategory: SupportIssueCategory;
  attachments: string[];
  classification: SupportClassification;
  selectedDeviceId: string | null;
  identifiedDeviceId: string | null;
  deviceIdentificationStatus: 'identified' | 'unidentified_manual_triage' | 'device_offline';
  investigationStatus: InvestigationStatus;
  aiAnalysisStatus: AiAnalysisStatus;
  policyDecision: PolicyDecision | null;
  policyReason: string | null;
  aiProposal: DiagnosticProposal | null;
  linkedTaskId: string | null;
  assignedTechnician: string | null;
  diagnosticSessionIds: string[];
  verificationId: string | null;
  escalationId: string | null;
  timeline: SupportTimelineEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface MtsStoreState {
  organizations: Organization[];
  facilities: Facility[];
  groups: DeviceGroup[];
  devices: EnrolledDevice[];
  enrollmentTokens: EnrollmentTokenRecord[];
  modules: AutomationModule[];
  tasks: AutomationTask[];
  auditLogs: AuditLogEntry[];
  zendeskTickets: ZendeskTicketRecord[];
  printers: PrinterProfile[];
  packages: PackageArtifact[];
  aiSettings: AiRuntimeSettings;
  investigations: SupportInvestigation[];
  diagnosticSessions: DiagnosticSession[];
  verificationRecords: VerificationRecord[];
  escalations: EscalationRecord[];
  customerNotifications: CustomerNotification[];
  zendeskSyncQueue: ZendeskSyncQueueItem[];
  processedWebhookIds: string[];
}
