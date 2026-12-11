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
  actor: string;
  actorRole: OperatorRole | 'endpoint_agent' | 'policy_engine';
  action: string;
  targetType: 'device' | 'enrollment_token' | 'task' | 'diagnostic' | 'policy' | 'package' | 'printer' | 'ai_config';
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
}
