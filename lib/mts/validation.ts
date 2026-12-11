import { z } from 'zod';

export const createEnrollmentTokenSchema = z.object({
  organizationId: z.string().min(1),
  facilityId: z.string().min(1),
  ttlMinutes: z.number().int().min(5).max(1440).default(60),
  issuedBy: z.string().min(2).max(120).default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
});

export const enrollDeviceSchema = z.object({
  enrollmentToken: z.string().min(12),
  hostname: z.string().min(2).max(64).regex(/^[a-zA-Z0-9._-]+$/),
  hardwareFingerprint: z.string().min(8).max(128),
  osVersion: z.string().min(3).max(80),
  agentVersion: z.string().min(3).max(32),
  ipAddress: z.string().min(3).max(45).default('10.24.0.100'),
  cpuModel: z.string().min(2).max(80).default('Intel Core Ultra 7 165U'),
  memoryGb: z.number().int().min(4).max(1024).default(32),
  diskFreeGb: z.number().int().min(1).max(16384).default(240),
});

export const heartbeatSchema = z.object({
  connectionStatus: z.enum(['online', 'offline', 'degraded']).default('online'),
  agentVersion: z.string().min(3).max(32).optional(),
  diskFreeGb: z.number().int().min(0).max(16384).optional(),
  pendingUpdates: z.number().int().min(0).max(500).optional(),
  printersDetected: z.number().int().min(0).max(100).optional(),
});

export const dispatchTaskSchema = z.object({
  organizationId: z.string().min(1),
  moduleId: z.string().min(1),
  targetScope: z.enum(['device', 'group', 'facility']),
  targetId: z.string().min(1),
  requestedBy: z.string().min(2).max(120).default('operator@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
  origin: z.enum(['operator', 'ai_proposal', 'scheduled_policy']).default('operator'),
  parameters: z.record(z.string(), z.string()).default({}),
});

export const taskDecisionSchema = z.object({
  decision: z.enum(['approve', 'reject', 'cancel', 'complete', 'fail']),
  actor: z.string().min(2).max(120).default('admin@mts.local'),
  actorRole: z.enum(['admin', 'technician', 'viewer']).default('admin'),
  note: z.string().max(500).optional(),
});

export const diagnosticAnalyzeSchema = z.object({
  organizationId: z.string().min(1),
  deviceId: z.string().min(1),
  symptom: z.string().min(5).max(1200),
  diagnosticLog: z.string().min(5).max(6000),
  providerPreference: z.enum(['auto', 'opencode', 'ollama', 'gemini']).default('auto'),
});
