import crypto from 'node:crypto';
import type {
  AutomationModule,
  DeviceGroup,
  EnrolledDevice,
  Facility,
  OperatorRole,
  TaskOrigin,
  TaskStatus,
  TargetScope,
} from './types.ts';

export interface PolicyEvaluationInput {
  organizationId: string;
  actorRole: OperatorRole;
  origin: TaskOrigin;
  targetScope: TargetScope;
  targetId: string;
  module: AutomationModule | undefined;
  facilities: Facility[];
  groups: DeviceGroup[];
  devices: EnrolledDevice[];
}

export interface PolicyEvaluationResult {
  allowed: boolean;
  initialStatus: TaskStatus | 'denied';
  targetFacilityId: string | null;
  targetLabel: string;
  resolvedDeviceIds: string[];
  reason: string;
}

export function hashSecret(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function generateOpaqueToken(prefix: string): {
  plaintext: string;
  tokenHash: string;
  tokenPrefix: string;
} {
  const random = crypto.randomBytes(18).toString('base64url');
  const plaintext = `${prefix}_${random}`;
  return {
    plaintext,
    tokenHash: hashSecret(plaintext),
    tokenPrefix: plaintext.slice(0, 12),
  };
}

/**
 * Independent MTS execution policy gate.
 * Enforces organization/facility isolation, target scope resolution,
 * module approval/recovery preconditions, and Risk Levels 1-4.
 * AI proposals can never bypass this gate.
 */
export function evaluateExecutionPolicy(
  input: PolicyEvaluationInput
): PolicyEvaluationResult {
  if (input.actorRole === 'viewer') {
    return {
      allowed: false,
      initialStatus: 'denied',
      targetFacilityId: null,
      targetLabel: input.targetId,
      resolvedDeviceIds: [],
      reason: 'Viewer role is read-only and cannot dispatch automation tasks.',
    };
  }

  if (!input.module) {
    return {
      allowed: false,
      initialStatus: 'denied',
      targetFacilityId: null,
      targetLabel: input.targetId,
      resolvedDeviceIds: [],
      reason: 'Unknown automation module rejected by policy gate.',
    };
  }

  if (!input.module.isApproved) {
    return {
      allowed: false,
      initialStatus: 'denied',
      targetFacilityId: null,
      targetLabel: input.targetId,
      resolvedDeviceIds: [],
      reason: `Module ${input.module.id} is not approved for execution.`,
    };
  }

  if (input.module.riskLevel >= 3 && !input.module.hasRecoveryProcedure) {
    return {
      allowed: false,
      initialStatus: 'denied',
      targetFacilityId: null,
      targetLabel: input.targetId,
      resolvedDeviceIds: [],
      reason: `Privileged/High-Risk module ${input.module.id} lacks a verified recovery procedure.`,
    };
  }

  // Scope validation & strict organization isolation
  let resolvedDevices: EnrolledDevice[] = [];
  let targetFacilityId: string | null = null;
  let targetLabel = input.targetId;

  if (input.targetScope === 'device') {
    const device = input.devices.find((d) => d.id === input.targetId);
    if (!device || device.organizationId !== input.organizationId) {
      return {
        allowed: false,
        initialStatus: 'denied',
        targetFacilityId: null,
        targetLabel,
        resolvedDeviceIds: [],
        reason: 'Cross-organization or unknown device target rejected.',
      };
    }
    resolvedDevices = [device];
    targetFacilityId = device.facilityId;
    targetLabel = device.hostname;
  } else if (input.targetScope === 'group') {
    const group = input.groups.find((g) => g.id === input.targetId);
    if (!group || group.organizationId !== input.organizationId) {
      return {
        allowed: false,
        initialStatus: 'denied',
        targetFacilityId: null,
        targetLabel,
        resolvedDeviceIds: [],
        reason: 'Cross-organization or unknown device group rejected.',
      };
    }
    resolvedDevices = input.devices.filter(
      (d) => d.organizationId === input.organizationId && group.deviceIds.includes(d.id)
    );
    targetFacilityId = group.facilityId;
    targetLabel = `${group.name} (${resolvedDevices.length} endpoints)`;
  } else if (input.targetScope === 'facility') {
    const facility = input.facilities.find((f) => f.id === input.targetId);
    if (!facility || facility.organizationId !== input.organizationId) {
      return {
        allowed: false,
        initialStatus: 'denied',
        targetFacilityId: null,
        targetLabel,
        resolvedDeviceIds: [],
        reason: 'Cross-organization or unknown facility rejected.',
      };
    }
    resolvedDevices = input.devices.filter(
      (d) => d.organizationId === input.organizationId && d.facilityId === facility.id
    );
    targetFacilityId = facility.id;
    targetLabel = `${facility.name} (${resolvedDevices.length} endpoints)`;
  }

  if (resolvedDevices.length === 0) {
    return {
      allowed: false,
      initialStatus: 'denied',
      targetFacilityId,
      targetLabel,
      resolvedDeviceIds: [],
      reason: 'Target scope resolved to 0 enrolled endpoints.',
    };
  }

  const resolvedDeviceIds = resolvedDevices.map((d) => d.id);
  const isBulk = resolvedDeviceIds.length > 1 || input.targetScope !== 'device';

  // AI-generated proposals NEVER receive automatic execution authority for Risk >= 3 or bulk scope
  if (input.origin === 'ai_proposal' && (input.module.riskLevel >= 3 || isBulk)) {
    return {
      allowed: true,
      initialStatus: 'pending_approval',
      targetFacilityId,
      targetLabel,
      resolvedDeviceIds,
      reason: `AI remediation proposal at Risk Level ${input.module.riskLevel} requires human approval before dispatch.`,
    };
  }

  // Risk Level 4 always requires human approval
  if (input.module.riskLevel === 4) {
    return {
      allowed: true,
      initialStatus: 'pending_approval',
      targetFacilityId,
      targetLabel,
      resolvedDeviceIds,
      reason: 'Risk Level 4 (High Risk) requires explicit administrator approval.',
    };
  }

  // Bulk changes at Level 3 require human approval
  if (input.module.riskLevel === 3 && isBulk) {
    return {
      allowed: true,
      initialStatus: 'pending_approval',
      targetFacilityId,
      targetLabel,
      resolvedDeviceIds,
      reason: 'Bulk Risk Level 3 operation across multiple endpoints requires administrator approval.',
    };
  }

  // Technicians require approval for Level 3 privileged actions
  if (input.module.riskLevel === 3 && input.actorRole !== 'admin') {
    return {
      allowed: true,
      initialStatus: 'pending_approval',
      targetFacilityId,
      targetLabel,
      resolvedDeviceIds,
      reason: 'Risk Level 3 (Privileged) dispatched by non-admin technician requires administrator approval.',
    };
  }

  return {
    allowed: true,
    initialStatus: 'queued',
    targetFacilityId,
    targetLabel,
    resolvedDeviceIds,
    reason: `Authorized under Risk Level ${input.module.riskLevel} policy for ${input.targetScope} scope.`,
  };
}
