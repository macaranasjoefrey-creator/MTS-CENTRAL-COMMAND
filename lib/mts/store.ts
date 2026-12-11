import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AiRuntimeSettings,
  AuditLogEntry,
  AutomationTask,
  EnrolledDevice,
  EnrollmentTokenRecord,
  MtsStoreState,
  OperatorRole,
} from './types.ts';
import { hashSecret } from './policy-engine.ts';
import { syncTaskVerificationToZendesk } from './integrations/zendesk.ts';

const STORE_DIR = path.join(process.cwd(), '.data');
const STORE_PATH = path.join(STORE_DIR, 'mts-dev-store.json');

function createDefaultAiSettings(): AiRuntimeSettings {
  return {
    diagnosticsEnabled: true,
    preferredProvider: 'auto',
    selectedModel: 'qwen2.5:7b-instruct',
    timeoutSeconds: 30,
    requireHumanApprovalLevel3: true,
    lastSuccessfulInferenceAt: null,
  };
}

function createSeedState(): MtsStoreState {
  const now = Date.now();
  const iso = (minutesAgo: number) => new Date(now - minutesAgo * 60_000).toISOString();

  return {
    organizations: [
      { id: 'org-northstar', slug: 'northstar-health', name: 'Northstar Regional Health' },
      { id: 'org-meridian', slug: 'meridian-logistics', name: 'Meridian Freight & Logistics' },
    ],
    facilities: [
      {
        id: 'fac-sea-clinic',
        organizationId: 'org-northstar',
        code: 'SEA-CLN-01',
        name: 'Seattle Outpatient Clinic',
        timezone: 'America/Los_Angeles',
      },
      {
        id: 'fac-tac-admin',
        organizationId: 'org-northstar',
        code: 'TAC-ADM-02',
        name: 'Tacoma Administrative Hub',
        timezone: 'America/Los_Angeles',
      },
      {
        id: 'fac-pdx-depot',
        organizationId: 'org-meridian',
        code: 'PDX-HUB-01',
        name: 'Portland Dispatch Terminal',
        timezone: 'America/Los_Angeles',
      },
    ],
    groups: [
      {
        id: 'grp-sea-nursing',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        name: 'Nursing Station Workstations',
        description: 'Clinical intake terminals requiring Zebra/HP print queues and strict uptime.',
        deviceIds: ['dev-sea-wks-01', 'dev-sea-wks-02'],
      },
      {
        id: 'grp-tac-finance',
        organizationId: 'org-northstar',
        facilityId: 'fac-tac-admin',
        name: 'Billing & Operations Endpoints',
        description: 'Managed corporate Windows 11 Pro desktops.',
        deviceIds: ['dev-tac-wks-03'],
      },
      {
        id: 'grp-pdx-dock',
        organizationId: 'org-meridian',
        facilityId: 'fac-pdx-depot',
        name: 'Freight Manifest Terminals',
        description: 'Warehouse dispatch kiosks and label print stations.',
        deviceIds: ['dev-pdx-wks-04'],
      },
    ],
    devices: [
      {
        id: 'dev-sea-wks-01',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        hostname: 'SEA-NURSE-01',
        hardwareFingerprint: 'TPM2-88F1-A42C-0019',
        osVersion: 'Windows 11 Enterprise 24H2',
        agentVersion: '1.0.0-sprint1',
        connectionStatus: 'online',
        lastHeartbeatAt: iso(2),
        enrolledAt: iso(4320),
        ipAddress: '10.24.12.41',
        cpuModel: 'Intel Core Ultra 7 165U',
        memoryGb: 32,
        diskFreeGb: 312,
        pendingUpdates: 0,
        printersDetected: 3,
        currentActivity: 'Idle · Policy Compliant',
      },
      {
        id: 'dev-sea-wks-02',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        hostname: 'SEA-NURSE-02',
        hardwareFingerprint: 'TPM2-88F1-B11D-0044',
        osVersion: 'Windows 11 Enterprise 24H2',
        agentVersion: '1.0.0-sprint1',
        connectionStatus: 'degraded',
        lastHeartbeatAt: iso(6),
        enrolledAt: iso(2880),
        ipAddress: '10.24.12.42',
        cpuModel: 'Intel Core Ultra 7 165U',
        memoryGb: 16,
        diskFreeGb: 42,
        pendingUpdates: 3,
        printersDetected: 2,
        currentActivity: 'Spooler queue warning · Awaiting approval',
      },
      {
        id: 'dev-tac-wks-03',
        organizationId: 'org-northstar',
        facilityId: 'fac-tac-admin',
        hostname: 'TAC-FIN-09',
        hardwareFingerprint: 'TPM2-92C0-E811-0102',
        osVersion: 'Windows 11 Pro 24H2',
        agentVersion: '1.0.0-sprint1',
        connectionStatus: 'online',
        lastHeartbeatAt: iso(1),
        enrolledAt: iso(5100),
        ipAddress: '10.28.4.19',
        cpuModel: 'AMD Ryzen 7 PRO 8840U',
        memoryGb: 32,
        diskFreeGb: 418,
        pendingUpdates: 1,
        printersDetected: 1,
        currentActivity: 'Idle · Inventory verified',
      },
      {
        id: 'dev-tac-wks-05',
        organizationId: 'org-northstar',
        facilityId: 'fac-tac-admin',
        hostname: 'TAC-RECEPT-02',
        hardwareFingerprint: 'TPM2-71F8-0029-883B',
        osVersion: 'Windows 11 Pro 23H2',
        agentVersion: '0.9.8-rc2',
        connectionStatus: 'offline',
        lastHeartbeatAt: iso(145),
        enrolledAt: iso(6200),
        ipAddress: '10.28.4.52',
        cpuModel: 'Intel Core i5-13400',
        memoryGb: 16,
        diskFreeGb: 120,
        pendingUpdates: 5,
        printersDetected: 1,
        currentActivity: 'Agent heartbeat overdue (>2h)',
      },
      {
        id: 'dev-pdx-wks-04',
        organizationId: 'org-meridian',
        facilityId: 'fac-pdx-depot',
        hostname: 'PDX-DOCK-04',
        hardwareFingerprint: 'TPM2-41AA-9002-7741',
        osVersion: 'Windows 11 IoT Enterprise LTSC',
        agentVersion: '1.0.0-sprint1',
        connectionStatus: 'online',
        lastHeartbeatAt: iso(3),
        enrolledAt: iso(1440),
        ipAddress: '172.18.8.14',
        cpuModel: 'Intel Core i5-13500T',
        memoryGb: 16,
        diskFreeGb: 185,
        pendingUpdates: 0,
        printersDetected: 4,
        currentActivity: 'Label queue operational',
      },
    ],
    enrollmentTokens: [
      {
        id: 'tok-seed-01',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        tokenHash: hashSecret('MTS-SEED-NORTHSTAR-SEA01'),
        tokenPrefix: 'MTS-SEED-NOR',
        issuedBy: 'j.macaranas@mts.local',
        expiresAt: new Date(now + 180 * 60_000).toISOString(),
        consumedAt: null,
        consumedByDeviceId: null,
        createdAt: iso(15),
      },
    ],
    modules: [
      {
        id: 'mod.inventory.collect',
        version: '1.0.0',
        name: 'Hardware & Software Inventory Snapshot',
        category: 'inventory',
        description: 'Collects WMI hardware telemetry, OS patch level, disk headroom, and installed Win32 packages.',
        riskLevel: 1,
        requiredPrivilege: 'LocalService',
        supportedPlatforms: ['Windows 11 23H2+', 'Windows 10 LTSC'],
        preconditions: ['MTS.Agent.Service running', 'WMI repository healthy'],
        validationProcedure: 'Verify JSON telemetry schema and non-empty BIOS/OS fields.',
        recoveryProcedure: 'Read-only operation; no state mutation.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 45,
        lastExecutedAt: iso(41),
      },
      {
        id: 'mod.diagnostics.spooler',
        version: '1.0.0',
        name: 'Print Spooler & Queue Health Inspection',
        category: 'diagnostics',
        description: 'Inspects Windows Spooler service state, stuck print jobs, and TCP/IP port reachability.',
        riskLevel: 1,
        requiredPrivilege: 'LocalService',
        supportedPlatforms: ['Windows 11', 'Windows 10'],
        preconditions: ['Windows Print Spooler installed'],
        validationProcedure: 'Return queue depth and port socket status.',
        recoveryProcedure: 'Read-only inspection; no state mutation.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 30,
        lastExecutedAt: iso(18),
      },
      {
        id: 'mod.remediate.spooler-reset',
        version: '1.0.0',
        name: 'Controlled Print Spooler Queue Flush',
        category: 'recovery',
        description: 'Stops Spooler, archives stalled SPL/SHD artifacts to rollback directory, and restarts Spooler.',
        riskLevel: 2,
        requiredPrivilege: 'LocalService',
        supportedPlatforms: ['Windows 11', 'Windows 10'],
        preconditions: ['Zero active batch jobs over 10MB', 'Backup directory writable'],
        validationProcedure: 'Confirm Spooler service Running and queue depth == 0.',
        recoveryProcedure: 'Restore archived SPL/SHD files from %ProgramData%\\MTS\\Rollback if required.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 60,
        lastExecutedAt: iso(95),
      },
      {
        id: 'mod.printers.provision-driver',
        version: '0.9.0',
        name: 'Approved Printer Driver & Queue Provisioning',
        category: 'printers',
        description: 'Verifies SHA-256 signed driver package and provisions standard facility TCP/IP printer queue.',
        riskLevel: 3,
        requiredPrivilege: 'SYSTEM',
        supportedPlatforms: ['Windows 11 x64', 'Windows Server 2022'],
        preconditions: ['Signed driver package checksum verified', 'Target printer IP reachable on 9100'],
        validationProcedure: 'Confirm Get-Printer reports Normal status and test spool succeeds.',
        recoveryProcedure: 'Remove provisioned printer port and revert driver store entry via pnputil.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 180,
        lastExecutedAt: iso(210),
      },
      {
        id: 'mod.software.m365-onedrive',
        version: '1.1.0',
        name: 'Microsoft 365 & OneDrive Known Folder Baseline',
        category: 'm365',
        description: 'Validates Microsoft 365 Apps channel health and enforces OneDrive Known Folder Move policies.',
        riskLevel: 3,
        requiredPrivilege: 'SYSTEM',
        supportedPlatforms: ['Windows 11 Enterprise'],
        preconditions: ['Entra ID hybrid/joined state verified', 'Tenant ID matches organization'],
        validationProcedure: 'Verify OneDrive sync daemon active and KFM policy keys intact.',
        recoveryProcedure: 'Restore pre-change HKLM\\SOFTWARE\\Policies\\Microsoft\\OneDrive backup.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 150,
        lastExecutedAt: null,
      },
      {
        id: 'mod.system.registry-baseline',
        version: '1.0.0',
        name: 'Facility Security & Registry Baseline Enforcement',
        category: 'configuration',
        description: 'Applies approved Windows security policy keys and CIS endpoint hardening checks.',
        riskLevel: 4,
        requiredPrivilege: 'SYSTEM',
        supportedPlatforms: ['Windows 11 Enterprise', 'Windows 11 Pro'],
        preconditions: ['Snapshot of HKLM policy hive exported', 'Change ticket referenced'],
        validationProcedure: 'Compare effective registry values against signed baseline manifest.',
        recoveryProcedure: 'Re-import pre-change .reg snapshot exported prior to execution.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 240,
        lastExecutedAt: null,
      },
      {
        id: 'mod.diagnostics.computer',
        version: '1.0.0',
        name: 'Computer Health & Event Log Diagnostics',
        category: 'diagnostics',
        description: 'Inspects Windows OS build, CPU/RAM pressure, critical System Event logs, and disk free capacity.',
        riskLevel: 1,
        requiredPrivilege: 'LocalService',
        supportedPlatforms: ['Windows 11', 'Windows 10'],
        preconditions: ['MTS.Agent.Service running'],
        validationProcedure: 'Return sanitized diagnostic findings with zero personal file exposure.',
        recoveryProcedure: 'Read-only inspection; no state mutation.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 45,
        lastExecutedAt: iso(35),
      },
      {
        id: 'mod.diagnostics.network',
        version: '1.0.0',
        name: 'Network Adapter, DNS & Gateway Diagnostics',
        category: 'network',
        description: 'Checks NIC link state, DHCP lease, DNS resolution, and gateway/firewall reachability.',
        riskLevel: 1,
        requiredPrivilege: 'LocalService',
        supportedPlatforms: ['Windows 11', 'Windows 10'],
        preconditions: ['MTS.Agent.Service running'],
        validationProcedure: 'Confirm structured network diagnostic telemetry returned.',
        recoveryProcedure: 'Read-only inspection; no state mutation.',
        hasRecoveryProcedure: true,
        isApproved: true,
        timeoutSeconds: 45,
        lastExecutedAt: null,
      },
    ],
    tasks: [
      {
        id: 'tsk-1001',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        moduleId: 'mod.inventory.collect',
        moduleName: 'Hardware & Software Inventory Snapshot',
        targetScope: 'device',
        targetId: 'dev-sea-wks-01',
        targetLabel: 'SEA-NURSE-01',
        targetDeviceIds: ['dev-sea-wks-01'],
        riskLevel: 1,
        status: 'completed',
        requestedBy: 'j.macaranas@mts.local',
        approvedBy: 'policy:auto-level-1',
        origin: 'operator',
        policyReason: 'Authorized under Risk Level 1 policy for device scope.',
        parameters: { includeDrivers: 'true' },
        resultSummary: 'Collected 142 Win32 inventory items; 312 GB free disk; TPM 2.0 attested.',
        durationSeconds: 14,
        createdAt: iso(42),
        updatedAt: iso(41),
      },
      {
        id: 'tsk-1002',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        moduleId: 'mod.printers.provision-driver',
        moduleName: 'Approved Printer Driver & Queue Provisioning',
        targetScope: 'group',
        targetId: 'grp-sea-nursing',
        targetLabel: 'Nursing Station Workstations (2 endpoints)',
        targetDeviceIds: ['dev-sea-wks-01', 'dev-sea-wks-02'],
        riskLevel: 3,
        status: 'pending_approval',
        requestedBy: 'l.chen@mts.local',
        approvedBy: null,
        origin: 'operator',
        policyReason: 'Bulk Risk Level 3 operation across multiple endpoints requires administrator approval.',
        parameters: { queueName: 'SEA-CLN-RX-HP02', driverSha256: 'e3b0c442...98fc' },
        resultSummary: null,
        durationSeconds: null,
        createdAt: iso(11),
        updatedAt: iso(11),
      },
      {
        id: 'tsk-1003',
        organizationId: 'org-northstar',
        facilityId: 'fac-tac-admin',
        moduleId: 'mod.diagnostics.spooler',
        moduleName: 'Print Spooler & Queue Health Inspection',
        targetScope: 'device',
        targetId: 'dev-tac-wks-03',
        targetLabel: 'TAC-FIN-09',
        targetDeviceIds: ['dev-tac-wks-03'],
        riskLevel: 1,
        status: 'queued',
        requestedBy: 'j.macaranas@mts.local',
        approvedBy: 'policy:auto-level-1',
        origin: 'scheduled_policy',
        policyReason: 'Authorized under Risk Level 1 policy for device scope.',
        parameters: {},
        resultSummary: null,
        durationSeconds: null,
        createdAt: iso(4),
        updatedAt: iso(4),
      },
    ],
    auditLogs: [
      {
        id: 'aud-9001',
        organizationId: 'org-northstar',
        actor: 'j.macaranas@mts.local',
        actorRole: 'admin',
        action: 'enrollment_token.issued',
        targetType: 'enrollment_token',
        targetId: 'tok-seed-01',
        outcome: 'allowed',
        detail: 'Issued single-use enrollment token for Seattle Outpatient Clinic (TTL 180m).',
        createdAt: iso(15),
      },
      {
        id: 'aud-9002',
        organizationId: 'org-northstar',
        actor: 'l.chen@mts.local',
        actorRole: 'technician',
        action: 'task.dispatched',
        targetType: 'task',
        targetId: 'tsk-1002',
        outcome: 'pending',
        detail: 'Queued bulk Risk Level 3 printer provisioning for Nursing Station Workstations pending admin approval.',
        createdAt: iso(11),
      },
    ],
    zendeskTickets: [
      {
        id: 'zd-seed-01',
        correlationKey: 'org-northstar:dev-sea-wks-01:tsk-1001',
        externalTicketId: 'ZD-41082',
        supportRequestId: 'inv-1001',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        deviceId: 'dev-sea-wks-01',
        taskId: 'tsk-1001',
        subject: '[MTS] Hardware & Software Inventory Snapshot — SEA-NURSE-01',
        issueCategory: 'Configuration Verification',
        severity: 'low',
        assignedTechnician: 'MTS Automation Engine',
        status: 'solved',
        escalatedToHuman: false,
        diagnosticFindings: 'Authorized under Risk Level 1 policy for device scope.',
        attemptedRemediation: 'mod.inventory.collect (completed)',
        verificationResult: 'Collected 142 Win32 inventory items; 312 GB free disk; TPM 2.0 attested.',
        technicianNotes: 'Automated baseline inventory confirmed compliant.',
        syncMode: 'local-dev-ledger',
        createdAt: iso(42),
        updatedAt: iso(41),
      },
      {
        id: 'zd-seed-02',
        correlationKey: 'org-northstar:dev-sea-wks-01:tsk-1002',
        externalTicketId: 'ZD-41095',
        supportRequestId: 'inv-1002',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        deviceId: 'dev-sea-wks-01',
        taskId: 'tsk-1002',
        subject: '[MTS] Approved Printer Driver & Queue Provisioning — Nursing Station Workstations',
        issueCategory: 'Printer Provisioning',
        severity: 'high',
        assignedTechnician: 'j.macaranas@mts.local',
        status: 'pending_human',
        escalatedToHuman: true,
        diagnosticFindings: 'Spooler queue warning on SEA-NURSE-02; bulk Risk Level 3 driver push queued.',
        attemptedRemediation: 'mod.printers.provision-driver (pending_approval)',
        verificationResult: 'Awaiting administrator approval before endpoint execution.',
        technicianNotes: 'Review signed driver checksum prior to bulk deployment.',
        syncMode: 'local-dev-ledger',
        createdAt: iso(11),
        updatedAt: iso(11),
      },
    ],
    printers: [
      {
        id: 'prt-sea-hp02',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        name: 'SEA-CLN-RX-HP02',
        model: 'HP LaserJet Enterprise M507dn',
        driverName: 'HP Universal Printing PCL 6',
        driverVersion: '7.2.0.25641',
        portAddress: '10.24.12.90',
        packageAvailable: true,
        supportedOs: 'Windows 11 x64 / 10 x64',
        deploymentStatus: 'attention_required',
        deployedEndpoints: 1,
        lastDeployedAt: iso(210),
      },
      {
        id: 'prt-sea-zeb01',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        name: 'SEA-NURSE-ZEBRA-01',
        model: 'Zebra ZD621 Thermal Label',
        driverName: 'ZDesigner ZD621-300dpi ZPL',
        driverVersion: '10.4.2.28102',
        portAddress: '10.24.12.94',
        packageAvailable: true,
        supportedOs: 'Windows 11 x64',
        deploymentStatus: 'deployed',
        deployedEndpoints: 2,
        lastDeployedAt: iso(1440),
      },
      {
        id: 'prt-tac-ricoh04',
        organizationId: 'org-northstar',
        facilityId: 'fac-tac-admin',
        name: 'TAC-FIN-RICOH-04',
        model: 'Ricoh IM C4500',
        driverName: 'RICOH PCL6 UniversalDriver V4.39',
        driverVersion: '4.39.0.0',
        portAddress: '10.28.4.80',
        packageAvailable: true,
        supportedOs: 'Windows 11 / Server 2022',
        deploymentStatus: 'ready',
        deployedEndpoints: 1,
        lastDeployedAt: iso(4200),
      },
      {
        id: 'prt-pdx-zeb09',
        organizationId: 'org-meridian',
        facilityId: 'fac-pdx-depot',
        name: 'PDX-DOCK-ZEBRA-09',
        model: 'Zebra ZT411 Industrial',
        driverName: 'ZDesigner ZT411-203dpi ZPL',
        driverVersion: '10.4.2.28102',
        portAddress: '172.18.8.40',
        packageAvailable: true,
        supportedOs: 'Windows 11 IoT LTSC',
        deploymentStatus: 'deployed',
        deployedEndpoints: 4,
        lastDeployedAt: iso(900),
      },
    ],
    packages: [
      {
        id: 'pkg-hp-upd-72',
        name: 'HP Universal Printing PCL 6 Driver',
        category: 'driver',
        version: '7.2.0.25641',
        publisher: 'HP Inc.',
        sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        signatureStatus: 'signed_trusted',
        integrityStatus: 'verified',
        approvalStatus: 'approved',
        compatibility: 'Windows 11 23H2/24H2 x64',
        sizeMb: 48.6,
        updatedAt: iso(720),
      },
      {
        id: 'pkg-zebra-zd621',
        name: 'Zebra ZDesigner Driver Suite',
        category: 'driver',
        version: '10.4.2.28102',
        publisher: 'Zebra Technologies',
        sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
        signatureStatus: 'signed_trusted',
        integrityStatus: 'verified',
        approvalStatus: 'approved',
        compatibility: 'Windows 11 x64 / IoT LTSC',
        sizeMb: 34.2,
        updatedAt: iso(1800),
      },
      {
        id: 'pkg-m365-apps',
        name: 'Microsoft 365 Apps for Enterprise (Semi-Annual)',
        category: 'software',
        version: '2408.17928.20216',
        publisher: 'Microsoft Corporation',
        sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
        signatureStatus: 'signed_trusted',
        integrityStatus: 'verified',
        approvalStatus: 'approved',
        compatibility: 'Windows 11 Enterprise / Pro',
        sizeMb: 2840,
        updatedAt: iso(2400),
      },
      {
        id: 'pkg-connectwise-rmm-rc',
        name: 'ConnectWise Integration Helper (Candidate)',
        category: 'software',
        version: '2.4.1-rc1',
        publisher: 'MTS Packaging Pipeline',
        sha256: '7902699be42c8a8e46fbbb4501726517e86b22c56a189f7625a6da49081b2451',
        signatureStatus: 'unsigned',
        integrityStatus: 'verified',
        approvalStatus: 'pending_review',
        compatibility: 'Windows 11 x64',
        sizeMb: 18.4,
        updatedAt: iso(55),
      },
    ],
    aiSettings: createDefaultAiSettings(),
    investigations: [
      {
        id: 'inv-1001',
        correlationId: 'corr-seed-1001',
        zendeskTicketId: 'ZD-41082',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        customerId: 'cust-m.reyes',
        customerName: 'Maya Reyes (Charge Nurse)',
        customerEmail: 'm.reyes@northstarhealth.org',
        subject: 'Intake workstation slowness and missing software baseline check',
        description: 'Workstation SEA-NURSE-01 felt sluggish after morning shift change; requested automated health check.',
        reportedCategory: 'Computer Problems',
        attachments: [],
        classification: {
          category: 'Computer Problems',
          technicalService: 'Windows Endpoint Health & Inventory',
          severity: 'low',
          priority: 'normal',
          automationAvailable: true,
          requiresHumanIntervention: false,
          recommendedDiagnosticSuite: 'computer',
          recommendedModuleId: 'mod.inventory.collect',
          rationale: 'Workstation performance/health inquiry matched deterministic computer diagnostic rules.',
        },
        selectedDeviceId: 'dev-sea-wks-01',
        identifiedDeviceId: 'dev-sea-wks-01',
        deviceIdentificationStatus: 'identified',
        investigationStatus: 'resolved',
        aiAnalysisStatus: 'completed',
        policyDecision: 'APPROVED',
        policyReason: 'Authorized under Risk Level 1 policy for device scope.',
        aiProposal: null,
        linkedTaskId: 'tsk-1001',
        assignedTechnician: 'MTS Automation Engine',
        diagnosticSessionIds: ['diag-seed-01'],
        verificationId: 'ver-seed-01',
        escalationId: null,
        timeline: [
          {
            id: 'evt-1',
            stage: 'customer_portal',
            title: 'Support Request Submitted',
            detail: 'Customer reported workstation sluggishness via MTS Customer Portal.',
            status: 'completed',
            actor: 'm.reyes@northstarhealth.org',
            timestamp: iso(44),
          },
          {
            id: 'evt-2',
            stage: 'zendesk_intake',
            title: 'Zendesk Ticket Associated (ZD-41082)',
            detail: 'Idempotent ticket link created in local dev ledger.',
            status: 'completed',
            actor: 'zendesk-sync',
            timestamp: iso(43),
          },
          {
            id: 'evt-3',
            stage: 'agent_diagnostics',
            title: 'Computer Diagnostics Completed',
            detail: 'Collected 142 Win32 inventory items; 312 GB free disk; TPM 2.0 attested.',
            status: 'completed',
            actor: 'SEA-NURSE-01',
            timestamp: iso(42),
          },
          {
            id: 'evt-4',
            stage: 'verification',
            title: 'Verification Engine: VERIFIED SUCCESS',
            detail: 'All post-execution baseline checks passed; Zendesk ZD-41082 marked solved.',
            status: 'completed',
            actor: 'verification-engine',
            timestamp: iso(41),
          },
        ],
        createdAt: iso(44),
        updatedAt: iso(41),
      },
      {
        id: 'inv-1002',
        correlationId: 'corr-seed-1002',
        zendeskTicketId: 'ZD-41095',
        organizationId: 'org-northstar',
        facilityId: 'fac-sea-clinic',
        customerId: 'cust-a.patel',
        customerName: 'Dr. Arun Patel',
        customerEmail: 'a.patel@northstarhealth.org',
        subject: 'Office printer at Nursing Station 2 is not printing prescriptions',
        description: 'My office printer SEA-CLN-RX-HP02 is not printing; jobs stay stuck in the queue on SEA-NURSE-02.',
        reportedCategory: 'Printer Problems',
        attachments: ['spooler-error-screenshot.png'],
        classification: {
          category: 'Printer Problems',
          technicalService: 'Printer Management & Spooler Provisioning',
          severity: 'high',
          priority: 'high',
          automationAvailable: true,
          requiresHumanIntervention: true,
          recommendedDiagnosticSuite: 'printer',
          recommendedModuleId: 'mod.printers.provision-driver',
          rationale: 'Printer queue failure matched deterministic Printer Management rules; Risk Level 3 driver push gated.',
        },
        selectedDeviceId: 'dev-sea-wks-02',
        identifiedDeviceId: 'dev-sea-wks-02',
        deviceIdentificationStatus: 'identified',
        investigationStatus: 'awaiting_approval',
        aiAnalysisStatus: 'proposal_ready',
        policyDecision: 'AWAITING_APPROVAL',
        policyReason: 'Bulk Risk Level 3 operation across multiple endpoints requires administrator approval.',
        aiProposal: null,
        linkedTaskId: 'tsk-1002',
        assignedTechnician: 'j.macaranas@mts.local',
        diagnosticSessionIds: ['diag-seed-02'],
        verificationId: null,
        escalationId: null,
        timeline: [
          {
            id: 'evt-201',
            stage: 'customer_portal',
            title: 'Support Request Submitted',
            detail: 'Dr. Arun Patel reported printing failure on Nursing Station terminal.',
            status: 'completed',
            actor: 'a.patel@northstarhealth.org',
            timestamp: iso(13),
          },
          {
            id: 'evt-202',
            stage: 'agent_diagnostics',
            title: 'Printer Diagnostics Completed',
            detail: 'EventID 372 detected on IP_10.24.12.90; 14 stalled SPL jobs in Spooler.',
            status: 'warning',
            actor: 'SEA-NURSE-02',
            timestamp: iso(12),
          },
          {
            id: 'evt-203',
            stage: 'policy_validation',
            title: 'Policy Validation: AWAITING APPROVAL',
            detail: 'Risk Level 3 driver provisioning queued for administrator authorization.',
            status: 'pending',
            actor: 'mts-policy-engine',
            timestamp: iso(11),
          },
        ],
        createdAt: iso(13),
        updatedAt: iso(11),
      },
    ],
    diagnosticSessions: [
      {
        id: 'diag-seed-01',
        supportRequestId: 'inv-1001',
        correlationId: 'corr-seed-1001',
        deviceId: 'dev-sea-wks-01',
        issueCategory: 'Computer Problems',
        moduleSuite: 'computer',
        status: 'completed',
        findings: [
          {
            id: 'fnd-01',
            problemCode: 'COMPUTER_BASELINE_OK',
            summary: 'CPU, Memory (32 GB), and Free Disk (312 GB) within healthy operating thresholds.',
            severity: 'info',
            evidence: ['TPM 2.0 attested', '0 pending critical Windows updates'],
            errorCodes: [],
            relevantConfig: { os: 'Windows 11 Enterprise 24H2', diskFreeGb: '312' },
          },
        ],
        durationMs: 420,
        executedAt: iso(42),
      },
      {
        id: 'diag-seed-02',
        supportRequestId: 'inv-1002',
        correlationId: 'corr-seed-1002',
        deviceId: 'dev-sea-wks-02',
        issueCategory: 'Printer Problems',
        moduleSuite: 'printer',
        status: 'completed',
        findings: [
          {
            id: 'fnd-02',
            problemCode: 'SPOOLER_STALLED_QUEUE',
            summary: 'Windows Print Spooler queue stalled with 14 pending documents targeting 10.24.12.90.',
            severity: 'error',
            evidence: ['EventID 372 (PrintService)', 'QueueDepth: 14', 'Stalled SPL bytes: 204800'],
            errorCodes: ['EVENT_372', 'SPOOLER_QUEUE_STALLED'],
            relevantConfig: { printer: 'SEA-CLN-RX-HP02', port: '10.24.12.90', driver: 'HP Universal Printing PCL 6' },
          },
        ],
        durationMs: 680,
        executedAt: iso(12),
      },
    ],
    verificationRecords: [
      {
        id: 'ver-seed-01',
        supportRequestId: 'inv-1001',
        taskId: 'tsk-1001',
        deviceId: 'dev-sea-wks-01',
        outcome: 'VERIFIED_SUCCESS',
        checks: [
          { name: 'WMI Telemetry Integrity', passed: true, detail: '142 Win32 inventory records verified' },
          { name: 'Disk Capacity Threshold', passed: true, detail: '312 GB free exceeds 20 GB minimum' },
        ],
        summary: 'VERIFIED SUCCESS — Endpoint baseline verified healthy; Zendesk ZD-41082 resolved.',
        verifiedAt: iso(41),
      },
    ],
    escalations: [],
    customerNotifications: [
      {
        id: 'notif-seed-01',
        supportRequestId: 'inv-1001',
        idempotencyKey: 'inv-1001:issue_resolved',
        eventType: 'issue_resolved',
        recipientEmail: 'm.reyes@northstarhealth.org',
        message: 'Your support request (ZD-41082) for SEA-NURSE-01 has been verified and resolved.',
        deliveryStatus: 'sent_local_ledger',
        sentAt: iso(41),
      },
    ],
    zendeskSyncQueue: [
      {
        id: 'zsync-seed-01',
        idempotencyKey: 'inv-1001:update_status:solved',
        supportRequestId: 'inv-1001',
        operation: 'update_status',
        status: 'synced',
        retryCount: 0,
        lastError: null,
        summary: 'Synced ZD-41082 status -> solved after verification.',
        createdAt: iso(41),
        updatedAt: iso(41),
      },
    ],
    processedWebhookIds: [],
  };
}

let memoryFallbackState: MtsStoreState | null = null;

export function readStore(): MtsStoreState {
  if (memoryFallbackState) {
    return structuredClone(memoryFallbackState);
  }
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as MtsStoreState;
      const seed = createSeedState();
      if (!Array.isArray(parsed.zendeskTickets)) parsed.zendeskTickets = seed.zendeskTickets;
      if (!Array.isArray(parsed.printers)) parsed.printers = seed.printers;
      if (!Array.isArray(parsed.packages)) parsed.packages = seed.packages;
      if (!parsed.aiSettings) parsed.aiSettings = seed.aiSettings;
      if (!Array.isArray(parsed.investigations)) parsed.investigations = seed.investigations;
      if (!Array.isArray(parsed.diagnosticSessions)) parsed.diagnosticSessions = seed.diagnosticSessions;
      if (!Array.isArray(parsed.verificationRecords)) parsed.verificationRecords = seed.verificationRecords;
      if (!Array.isArray(parsed.escalations)) parsed.escalations = seed.escalations;
      if (!Array.isArray(parsed.customerNotifications)) parsed.customerNotifications = seed.customerNotifications;
      if (!Array.isArray(parsed.zendeskSyncQueue)) parsed.zendeskSyncQueue = seed.zendeskSyncQueue;
      if (!Array.isArray(parsed.processedWebhookIds)) parsed.processedWebhookIds = [];
      for (const mod of seed.modules) {
        if (!parsed.modules.some((m) => m.id === mod.id)) {
          parsed.modules.push(mod);
        }
      }
      for (const dev of seed.devices) {
        if (!parsed.devices.some((d) => d.id === dev.id)) {
          parsed.devices.push(dev);
        }
      }
      return parsed;
    }
    const seed = createSeedState();
    writeStore(seed);
    return seed;
  } catch {
    if (!memoryFallbackState) {
      memoryFallbackState = createSeedState();
    }
    return structuredClone(memoryFallbackState);
  }
}

export function writeStore(state: MtsStoreState): void {
  memoryFallbackState = structuredClone(state);
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Fallback to in-memory store if container filesystem is read-only
  }
}

export function appendAuditLog(
  state: MtsStoreState,
  entry: Omit<AuditLogEntry, 'id' | 'createdAt'>
): AuditLogEntry {
  const fullEntry: AuditLogEntry = {
    ...entry,
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
  };
  state.auditLogs.unshift(fullEntry);
  if (state.auditLogs.length > 250) {
    state.auditLogs = state.auditLogs.slice(0, 250);
  }
  return fullEntry;
}

export function redeemEnrollmentToken(
  state: MtsStoreState,
  params: {
    plaintextToken: string;
    hostname: string;
    hardwareFingerprint: string;
    osVersion: string;
    agentVersion: string;
    ipAddress: string;
    cpuModel: string;
    memoryGb: number;
    diskFreeGb: number;
  },
  persist = true
):
  | { ok: true; device: EnrolledDevice; deviceCredential: string; tokenRecord: EnrollmentTokenRecord }
  | { ok: false; status: number; error: string } {
  const tokenHash = hashSecret(params.plaintextToken);
  const tokenRecord = state.enrollmentTokens.find((t) => t.tokenHash === tokenHash);

  if (!tokenRecord) {
    return { ok: false, status: 401, error: 'Invalid enrollment token.' };
  }
  if (tokenRecord.consumedAt) {
    return { ok: false, status: 409, error: 'Enrollment token has already been consumed.' };
  }
  if (new Date(tokenRecord.expiresAt).getTime() <= Date.now()) {
    return { ok: false, status: 410, error: 'Enrollment token has expired.' };
  }

  const existingByFingerprint = state.devices.find(
    (d) => d.hardwareFingerprint === params.hardwareFingerprint
  );
  if (existingByFingerprint) {
    return {
      ok: false,
      status: 409,
      error: `Hardware fingerprint already enrolled as ${existingByFingerprint.hostname}.`,
    };
  }

  const nowIso = new Date().toISOString();
  const deviceId = `dev-${crypto.randomUUID().slice(0, 8)}`;
  const deviceCredential = `mtsdev_${crypto.randomBytes(24).toString('base64url')}`;

  const device: EnrolledDevice = {
    id: deviceId,
    organizationId: tokenRecord.organizationId,
    facilityId: tokenRecord.facilityId,
    hostname: params.hostname,
    hardwareFingerprint: params.hardwareFingerprint,
    osVersion: params.osVersion,
    agentVersion: params.agentVersion,
    connectionStatus: 'online',
    lastHeartbeatAt: nowIso,
    enrolledAt: nowIso,
    ipAddress: params.ipAddress,
    cpuModel: params.cpuModel,
    memoryGb: params.memoryGb,
    diskFreeGb: params.diskFreeGb,
    pendingUpdates: 0,
    printersDetected: 0,
    currentActivity: 'Newly enrolled · Ready',
  };

  tokenRecord.consumedAt = nowIso;
  tokenRecord.consumedByDeviceId = deviceId;
  state.devices.unshift(device);

  appendAuditLog(state, {
    organizationId: device.organizationId,
    actor: device.hostname,
    actorRole: 'endpoint_agent',
    action: 'device.enrolled',
    targetType: 'device',
    targetId: device.id,
    outcome: 'completed',
    detail: `Enrolled ${device.hostname} (${device.osVersion}) via token ${tokenRecord.tokenPrefix}…`,
  });

  if (persist) {
    writeStore(state);
  }
  return { ok: true, device, deviceCredential, tokenRecord };
}

export function applyTaskDecision(
  state: MtsStoreState,
  taskId: string,
  decision: 'approve' | 'reject' | 'cancel' | 'complete' | 'fail',
  actor: string,
  actorRole: OperatorRole,
  note?: string,
  persist = true
):
  | { ok: true; task: AutomationTask; zendeskTicket?: import('./types.ts').ZendeskTicketRecord }
  | { ok: false; status: number; error: string } {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) {
    return { ok: false, status: 404, error: 'Task not found.' };
  }

  if ((decision === 'approve' || decision === 'reject') && actorRole !== 'admin') {
    return {
      ok: false,
      status: 403,
      error: 'Only administrators may approve or reject policy-gated tasks.',
    };
  }

  if (actorRole === 'viewer') {
    return { ok: false, status: 403, error: 'Viewer role cannot modify task state.' };
  }

  const nowIso = new Date().toISOString();

  if (decision === 'approve') {
    if (task.status !== 'pending_approval') {
      return { ok: false, status: 409, error: 'Only pending_approval tasks can be approved.' };
    }
    task.status = 'queued';
    task.approvedBy = actor;
    task.updatedAt = nowIso;
    if (note) task.resultSummary = note;
  } else if (decision === 'reject') {
    if (task.status !== 'pending_approval') {
      return { ok: false, status: 409, error: 'Only pending_approval tasks can be rejected.' };
    }
    task.status = 'rejected';
    task.approvedBy = actor;
    task.updatedAt = nowIso;
    task.resultSummary = note || 'Rejected by administrator during policy review.';
  } else if (decision === 'cancel') {
    if (task.status === 'completed' || task.status === 'cancelled') {
      return { ok: false, status: 409, error: `Cannot cancel task in ${task.status} state.` };
    }
    task.status = 'cancelled';
    task.updatedAt = nowIso;
    task.resultSummary = note || 'Halted via Central Command emergency stop.';
  } else if (decision === 'complete') {
    if (task.status !== 'queued' && task.status !== 'running') {
      return { ok: false, status: 409, error: 'Only queued or running tasks can complete.' };
    }
    task.status = 'completed';
    task.updatedAt = nowIso;
    task.durationSeconds = task.durationSeconds ?? 12;
    task.resultSummary = note || 'Post-execution validation passed on target endpoints.';
  } else if (decision === 'fail') {
    task.status = 'failed';
    task.updatedAt = nowIso;
    task.resultSummary = note || 'Execution failed; recovery procedure invoked.';
  }

  appendAuditLog(state, {
    organizationId: task.organizationId,
    actor,
    actorRole,
    action: `task.${decision}`,
    targetType: 'task',
    targetId: task.id,
    outcome: decision === 'reject' || decision === 'fail' ? 'denied' : 'completed',
    detail: `Task ${task.moduleId} (${task.targetLabel}) transitioned to ${task.status}.`,
  });

  let zendeskTicket: import('./types.ts').ZendeskTicketRecord | undefined;
  if (
    decision === 'complete' ||
    decision === 'fail' ||
    decision === 'reject' ||
    decision === 'cancel'
  ) {
    const verificationPassed = decision === 'complete';
    zendeskTicket = syncTaskVerificationToZendesk(state, {
      task,
      verificationPassed,
      verificationSummary: task.resultSummary ?? `Verification status: ${task.status}`,
      escalateToHuman: !verificationPassed,
    });

    appendAuditLog(state, {
      organizationId: task.organizationId,
      actor: 'verification-engine',
      actorRole: 'policy_engine',
      action: verificationPassed ? 'zendesk.ticket_solved' : 'zendesk.ticket_escalated',
      targetType: 'task',
      targetId: zendeskTicket.externalTicketId,
      outcome: verificationPassed ? 'completed' : 'pending',
      detail: `Synced ${zendeskTicket.externalTicketId} (${zendeskTicket.status}) via ${zendeskTicket.syncMode}.`,
    });
  }

  if (persist) {
    writeStore(state);
  }
  return { ok: true, task, zendeskTicket };
}
