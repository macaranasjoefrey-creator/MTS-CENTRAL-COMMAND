-- MTS Intelligent Support Automation — Phase 2–10 Schema Extension (PostgreSQL 16+)
-- Extends 0001_sprint1_foundation.sql with correlated end-to-end support investigation entities.

CREATE TABLE support_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id TEXT NOT NULL UNIQUE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  reported_category TEXT NOT NULL,
  classified_category TEXT NOT NULL,
  technical_service TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  priority TEXT NOT NULL CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  selected_device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  identified_device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  automation_available BOOLEAN NOT NULL DEFAULT FALSE,
  requires_human_intervention BOOLEAN NOT NULL DEFAULT FALSE,
  investigation_status TEXT NOT NULL,
  ai_analysis_status TEXT NOT NULL,
  assigned_technician TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE zendesk_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_key TEXT NOT NULL UNIQUE,
  external_ticket_id TEXT NOT NULL,
  support_request_id UUID REFERENCES support_requests(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
  device_id UUID REFERENCES devices(id) ON DELETE SET NULL,
  task_id UUID REFERENCES automation_tasks(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('new', 'open', 'pending_human', 'in_progress', 'solved', 'escalated')),
  escalated_to_human BOOLEAN NOT NULL DEFAULT FALSE,
  sync_mode TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diagnostic_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  correlation_id TEXT NOT NULL,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  issue_category TEXT NOT NULL,
  module_suite TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'unavailable', 'failed')),
  duration_ms INTEGER NOT NULL DEFAULT 0,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE diagnostic_findings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES diagnostic_sessions(id) ON DELETE CASCADE,
  problem_code TEXT NOT NULL,
  summary TEXT NOT NULL,
  severity TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  error_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  relevant_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE ai_analysis_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  correlation_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  model_id TEXT NOT NULL,
  probable_root_cause TEXT NOT NULL,
  evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence NUMERIC(4, 3) NOT NULL DEFAULT 0.750,
  status TEXT NOT NULL,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE remediation_proposals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id UUID NOT NULL REFERENCES ai_analysis_records(id) ON DELETE CASCADE,
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  recommended_action TEXT NOT NULL,
  automation_module_id TEXT REFERENCES automation_modules(id),
  parameters JSONB NOT NULL DEFAULT '{}'::jsonb,
  risk_level SMALLINT NOT NULL CHECK (risk_level BETWEEN 1 AND 4),
  required_permissions TEXT NOT NULL,
  expected_outcome TEXT NOT NULL,
  verification_requirements TEXT NOT NULL,
  recovery_procedure TEXT NOT NULL,
  policy_decision TEXT NOT NULL CHECK (policy_decision IN ('APPROVED', 'REJECTED', 'AWAITING_APPROVAL', 'HUMAN_REVIEW_REQUIRED')),
  policy_reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE approval_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES automation_tasks(id) ON DELETE CASCADE,
  requested_by TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('pending', 'approved', 'rejected')),
  decided_by TEXT,
  note TEXT,
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE execution_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES automation_tasks(id) ON DELETE CASCADE,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  exit_code INTEGER NOT NULL,
  observed_output TEXT NOT NULL,
  recovery_invoked BOOLEAN NOT NULL DEFAULT FALSE,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE verification_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES automation_tasks(id) ON DELETE CASCADE,
  device_id UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL CHECK (outcome IN ('VERIFIED_SUCCESS', 'VERIFICATION_FAILED', 'PARTIALLY_RESOLVED', 'VERIFICATION_UNAVAILABLE')),
  checks JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE escalation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  zendesk_ticket_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  assigned_technician TEXT,
  handoff_summary TEXT NOT NULL,
  remaining_issues TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE customer_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  idempotency_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  message TEXT NOT NULL,
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('sent_local_ledger', 'queued_retry', 'delivered')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE zendesk_sync_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  support_request_id UUID NOT NULL REFERENCES support_requests(id) ON DELETE CASCADE,
  operation TEXT NOT NULL,
  payload JSONB NOT NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('synced', 'queued_retry', 'failed')),
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_requests_org_status ON support_requests(organization_id, investigation_status, created_at DESC);
CREATE INDEX idx_diag_sessions_req ON diagnostic_sessions(support_request_id);
CREATE INDEX idx_verification_req ON verification_results(support_request_id);
CREATE INDEX idx_notifications_req ON customer_notifications(support_request_id, sent_at DESC);
