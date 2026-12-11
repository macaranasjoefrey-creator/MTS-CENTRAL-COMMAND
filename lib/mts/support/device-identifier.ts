import type { EnrolledDevice } from '../types.ts';

export interface DeviceIdentificationResult {
  status: 'identified' | 'unidentified_manual_triage' | 'device_offline';
  device: EnrolledDevice | null;
  reason: string;
}

/**
 * Verifies device identity and ownership strictly against authorized backend inventory.
 * Never trusts raw customer-supplied device identifiers across organization boundaries.
 */
export function identifyAuthorizedDevice(input: {
  organizationId: string;
  facilityId?: string | null;
  selectedDeviceId?: string | null;
  hostnameHint?: string | null;
  customerEmail: string;
  devices: EnrolledDevice[];
}): DeviceIdentificationResult {
  const orgDevices = input.devices.filter((d) => d.organizationId === input.organizationId);

  let matched: EnrolledDevice | undefined;

  if (input.selectedDeviceId) {
    const candidate = orgDevices.find((d) => d.id === input.selectedDeviceId);
    if (!candidate) {
      return {
        status: 'unidentified_manual_triage',
        device: null,
        reason:
          'Customer-supplied device ID was not found within authorized organization boundaries; routed for technician verification.',
      };
    }
    if (input.facilityId && candidate.facilityId !== input.facilityId) {
      return {
        status: 'unidentified_manual_triage',
        device: null,
        reason:
          'Device facility mismatch rejected by backend authorization; routed for technician review.',
      };
    }
    matched = candidate;
  } else if (input.hostnameHint) {
    const hint = input.hostnameHint.trim().toLowerCase();
    matched = orgDevices.find((d) => d.hostname.toLowerCase() === hint);
  } else {
    const emailMatches = orgDevices.filter(
      (d) =>
        d.primaryUserEmail &&
        d.primaryUserEmail.toLowerCase() === input.customerEmail.trim().toLowerCase()
    );
    if (emailMatches.length === 1) {
      matched = emailMatches[0];
    }
  }

  if (!matched) {
    return {
      status: 'unidentified_manual_triage',
      device: null,
      reason:
        'No verified endpoint matched in organization inventory; ticket continues via human technician triage.',
    };
  }

  if (matched.connectionStatus === 'offline') {
    return {
      status: 'device_offline',
      device: matched,
      reason: `Authorized endpoint ${matched.hostname} is currently OFFLINE (last heartbeat ${matched.lastHeartbeatAt}). Ticket remains open for human support or retry once online.`,
    };
  }

  return {
    status: 'identified',
    device: matched,
    reason: `Verified endpoint ${matched.hostname} (${matched.osVersion}, Agent ${matched.agentVersion}) in authorized organization scope.`,
  };
}
