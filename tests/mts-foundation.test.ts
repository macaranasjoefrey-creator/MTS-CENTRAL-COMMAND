import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateExecutionPolicy,
  generateOpaqueToken,
  hashSecret,
} from '../lib/mts/policy-engine.ts';
import {
  applyTaskDecision,
  readStore,
  redeemEnrollmentToken,
} from '../lib/mts/store.ts';

test('Policy Engine blocks cross-organization device targeting', () => {
  const state = readStore();
  const level1Module = state.modules.find((m) => m.id === 'mod.inventory.collect');
  const meridianDevice = state.devices.find((d) => d.organizationId === 'org-meridian');

  assert.ok(level1Module);
  assert.ok(meridianDevice);

  const result = evaluateExecutionPolicy({
    organizationId: 'org-northstar',
    actorRole: 'admin',
    origin: 'operator',
    targetScope: 'device',
    targetId: meridianDevice.id,
    module: level1Module,
    facilities: state.facilities,
    groups: state.groups,
    devices: state.devices,
  });

  assert.equal(result.allowed, false);
  assert.equal(result.initialStatus, 'denied');
});

test('Policy Engine enforces human approval on AI-proposed Risk Level 3/4 and Level 4 operator tasks', () => {
  const state = readStore();
  const level3Module = state.modules.find((m) => m.id === 'mod.printers.provision-driver');
  const level4Module = state.modules.find((m) => m.id === 'mod.system.registry-baseline');
  const device = state.devices.find((d) => d.organizationId === 'org-northstar');

  assert.ok(level3Module);
  assert.ok(level4Module);
  assert.ok(device);

  const aiLevel3 = evaluateExecutionPolicy({
    organizationId: 'org-northstar',
    actorRole: 'admin',
    origin: 'ai_proposal',
    targetScope: 'device',
    targetId: device.id,
    module: level3Module,
    facilities: state.facilities,
    groups: state.groups,
    devices: state.devices,
  });

  assert.equal(aiLevel3.allowed, true);
  assert.equal(aiLevel3.initialStatus, 'pending_approval');

  const operatorLevel4 = evaluateExecutionPolicy({
    organizationId: 'org-northstar',
    actorRole: 'admin',
    origin: 'operator',
    targetScope: 'device',
    targetId: device.id,
    module: level4Module,
    facilities: state.facilities,
    groups: state.groups,
    devices: state.devices,
  });

  assert.equal(operatorLevel4.allowed, true);
  assert.equal(operatorLevel4.initialStatus, 'pending_approval');
});

test('Policy Engine rejects unknown modules and viewer dispatches', () => {
  const state = readStore();
  const device = state.devices[0];
  const level1Module = state.modules.find((m) => m.id === 'mod.inventory.collect');

  const unknownRes = evaluateExecutionPolicy({
    organizationId: device.organizationId,
    actorRole: 'admin',
    origin: 'ai_proposal',
    targetScope: 'device',
    targetId: device.id,
    module: undefined,
    facilities: state.facilities,
    groups: state.groups,
    devices: state.devices,
  });
  assert.equal(unknownRes.allowed, false);

  const viewerRes = evaluateExecutionPolicy({
    organizationId: device.organizationId,
    actorRole: 'viewer',
    origin: 'operator',
    targetScope: 'device',
    targetId: device.id,
    module: level1Module,
    facilities: state.facilities,
    groups: state.groups,
    devices: state.devices,
  });
  assert.equal(viewerRes.allowed, false);
});

test('Single-use enrollment token redeems once and rejects replay', () => {
  const state = structuredClone(readStore());
  const { plaintext, tokenHash, tokenPrefix } = generateOpaqueToken('MTS-TEST');

  state.enrollmentTokens.unshift({
    id: 'tok-unit-01',
    organizationId: 'org-northstar',
    facilityId: 'fac-sea-clinic',
    tokenHash,
    tokenPrefix,
    issuedBy: 'test@mts.local',
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
    consumedAt: null,
    consumedByDeviceId: null,
    createdAt: new Date().toISOString(),
  });

  assert.equal(hashSecret(plaintext), tokenHash);

  const firstAttempt = redeemEnrollmentToken(
    state,
    {
      plaintextToken: plaintext,
      hostname: 'SEA-UNIT-TEST-01',
      hardwareFingerprint: 'TPM2-UNIT-TEST-9991',
      osVersion: 'Windows 11 Enterprise 24H2',
      agentVersion: '1.0.0-sprint1',
      ipAddress: '10.24.12.99',
      cpuModel: 'Intel Core Ultra 7',
      memoryGb: 32,
      diskFreeGb: 256,
    },
    false
  );

  assert.equal(firstAttempt.ok, true);

  const replayAttempt = redeemEnrollmentToken(
    state,
    {
      plaintextToken: plaintext,
      hostname: 'SEA-UNIT-TEST-02',
      hardwareFingerprint: 'TPM2-UNIT-TEST-9992',
      osVersion: 'Windows 11 Enterprise 24H2',
      agentVersion: '1.0.0-sprint1',
      ipAddress: '10.24.12.100',
      cpuModel: 'Intel Core Ultra 7',
      memoryGb: 32,
      diskFreeGb: 256,
    },
    false
  );

  assert.equal(replayAttempt.ok, false);
  if (!replayAttempt.ok) {
    assert.equal(replayAttempt.status, 409);
  }
});

test('Non-admin technician cannot approve pending_approval tasks', () => {
  const state = structuredClone(readStore());
  const pendingTask = state.tasks.find((t) => t.status === 'pending_approval');
  assert.ok(pendingTask);

  const techAttempt = applyTaskDecision(
    state,
    pendingTask.id,
    'approve',
    'l.chen@mts.local',
    'technician',
    undefined,
    false
  );
  assert.equal(techAttempt.ok, false);
  if (!techAttempt.ok) {
    assert.equal(techAttempt.status, 403);
  }

  const adminAttempt = applyTaskDecision(
    state,
    pendingTask.id,
    'approve',
    'j.macaranas@mts.local',
    'admin',
    undefined,
    false
  );
  assert.equal(adminAttempt.ok, true);
  if (adminAttempt.ok) {
    assert.equal(adminAttempt.task.status, 'queued');
  }
});

test('Central Command store includes seeded printers, signed/unsigned packages, and AI settings', () => {
  const state = readStore();
  assert.ok(state.printers.length >= 3);
  assert.ok(state.packages.some((p) => p.signatureStatus === 'signed_trusted'));
  assert.ok(
    state.packages.some(
      (p) => p.signatureStatus === 'unsigned' && p.approvalStatus !== 'approved'
    )
  );
  assert.equal(state.aiSettings.requireHumanApprovalLevel3, true);
  assert.ok(state.modules.some((m) => m.category === 'm365'));
});

