import type { SupportClassification, SupportIssueCategory } from '../types.ts';

export const SUPPORT_ISSUE_CATEGORIES: SupportIssueCategory[] = [
  'Computer Problems',
  'Printer Problems',
  'Internet and Network Issues',
  'Microsoft 365',
  'Email Problems',
  'Software Installation',
  'Hardware Issues',
  'Account and Access Problems',
  'Configuration Requests',
  'Other Technical Issues',
];

export function classifySupportRequest(input: {
  reportedCategory: SupportIssueCategory;
  subject: string;
  description: string;
}): SupportClassification {
  const text = `${input.subject} ${input.description}`.toLowerCase();

  const isUrgent = /\b(down|outage|urgent|cannot work|blocked|all users|clinic stopped|critical)\b/.test(
    text
  );

  // Physical hardware / password reset / access always requires human verification
  if (
    input.reportedCategory === 'Hardware Issues' ||
    /\b(broken screen|cracked|won\'t power on|battery swollen|hardware failure|usb port broken|damaged)\b/.test(
      text
    )
  ) {
    return {
      category: 'Hardware Issues',
      technicalService: 'Endpoint Hardware & Physical Support',
      severity: isUrgent ? 'critical' : 'high',
      priority: isUrgent ? 'urgent' : 'high',
      automationAvailable: false,
      requiresHumanIntervention: true,
      recommendedDiagnosticSuite: 'computer',
      recommendedModuleId: 'mod.diagnostics.computer',
      rationale:
        'Physical hardware defect suspected; automated hardware inventory check permitted, physical repair escalated to technician.',
    };
  }

  if (
    input.reportedCategory === 'Account and Access Problems' ||
    /\b(password|mfa|locked out|entra|account access|permission denied|login failed)\b/.test(text)
  ) {
    return {
      category: 'Account and Access Problems',
      technicalService: 'Identity & Entra ID Access Management',
      severity: isUrgent ? 'high' : 'medium',
      priority: isUrgent ? 'urgent' : 'normal',
      automationAvailable: false,
      requiresHumanIntervention: true,
      recommendedDiagnosticSuite: 'manual',
      recommendedModuleId: null,
      rationale:
        'Identity and account access requests require identity verification and human technician review.',
    };
  }

  if (
    input.reportedCategory === 'Printer Problems' ||
    /\b(print|printer|spooler|toner|paper jam|zebra|hp laserjet|ricoh|queue stuck)\b/.test(text)
  ) {
    const needsDriver = /\b(driver|install printer|new printer|add printer|missing printer)\b/.test(
      text
    );
    return {
      category: 'Printer Problems',
      technicalService: 'Printer Management & Spooler Provisioning',
      severity: isUrgent ? 'high' : 'medium',
      priority: isUrgent ? 'high' : 'normal',
      automationAvailable: true,
      requiresHumanIntervention: needsDriver,
      recommendedDiagnosticSuite: 'printer',
      recommendedModuleId: needsDriver
        ? 'mod.printers.provision-driver'
        : 'mod.remediate.spooler-reset',
      rationale: needsDriver
        ? 'Printer driver provisioning classified; Level 3 automation requires policy approval.'
        : 'Printing failure classified for Printer Diagnostics and Spooler queue inspection.',
    };
  }

  if (
    input.reportedCategory === 'Internet and Network Issues' ||
    /\b(wifi|wi-fi|internet|network|dns|vpn|ethernet|cannot connect|ip address|dhcp)\b/.test(text)
  ) {
    return {
      category: 'Internet and Network Issues',
      technicalService: 'Network Connectivity & DNS Diagnostics',
      severity: isUrgent ? 'critical' : 'high',
      priority: isUrgent ? 'urgent' : 'high',
      automationAvailable: true,
      requiresHumanIntervention: false,
      recommendedDiagnosticSuite: 'network',
      recommendedModuleId: 'mod.diagnostics.network',
      rationale:
        'Connectivity issue classified for read-only Network Adapter, DNS, and Gateway Diagnostics.',
    };
  }

  if (
    input.reportedCategory === 'Microsoft 365' ||
    input.reportedCategory === 'Email Problems' ||
    /\b(onedrive|sharepoint|teams|outlook|microsoft 365|m365|office|email|sync)\b/.test(text)
  ) {
    return {
      category:
        input.reportedCategory === 'Email Problems' ? 'Email Problems' : 'Microsoft 365',
      technicalService: 'Microsoft 365, OneDrive & SharePoint Baseline',
      severity: isUrgent ? 'high' : 'medium',
      priority: isUrgent ? 'high' : 'normal',
      automationAvailable: true,
      requiresHumanIntervention: true,
      recommendedDiagnosticSuite: 'm365',
      recommendedModuleId: 'mod.software.m365-onedrive',
      rationale:
        'Microsoft 365 / Email / OneDrive issue classified; remediation uses Risk Level 3 M365 baseline module.',
    };
  }

  if (
    input.reportedCategory === 'Software Installation' ||
    /\b(install|software|application|upgrade|missing app|update app)\b/.test(text)
  ) {
    return {
      category: 'Software Installation',
      technicalService: 'Signed Software Deployment',
      severity: 'medium',
      priority: 'normal',
      automationAvailable: true,
      requiresHumanIntervention: true,
      recommendedDiagnosticSuite: 'software',
      recommendedModuleId: 'mod.inventory.collect',
      rationale:
        'Software installation classified; verify installed inventory and route signed package deployment through approval.',
    };
  }

  if (
    input.reportedCategory === 'Configuration Requests' ||
    /\b(policy|registry|baseline|setting|hardening|configure)\b/.test(text)
  ) {
    return {
      category: 'Configuration Requests',
      technicalService: 'Configuration Verification & Baseline Enforcement',
      severity: 'medium',
      priority: 'normal',
      automationAvailable: true,
      requiresHumanIntervention: true,
      recommendedDiagnosticSuite: 'computer',
      recommendedModuleId: 'mod.system.registry-baseline',
      rationale:
        'Configuration request classified; Risk Level 4 baseline changes require explicit administrator approval.',
    };
  }

  if (
    input.reportedCategory === 'Computer Problems' ||
    /\b(slow|crash|freeze|disk|storage|memory|cpu|windows|reboot|blue screen)\b/.test(text)
  ) {
    return {
      category: 'Computer Problems',
      technicalService: 'Windows Endpoint Health & Diagnostics',
      severity: isUrgent ? 'high' : 'medium',
      priority: isUrgent ? 'high' : 'normal',
      automationAvailable: true,
      requiresHumanIntervention: false,
      recommendedDiagnosticSuite: 'computer',
      recommendedModuleId: 'mod.diagnostics.computer',
      rationale:
        'Computer health symptom matched deterministic Windows Computer Diagnostics workflow.',
    };
  }

  return {
    category: input.reportedCategory || 'Other Technical Issues',
    technicalService: 'General Service Desk Triage',
    severity: isUrgent ? 'high' : 'low',
    priority: isUrgent ? 'high' : 'normal',
    automationAvailable: false,
    requiresHumanIntervention: true,
    recommendedDiagnosticSuite: 'manual',
    recommendedModuleId: null,
    rationale:
      'General or ambiguous request routed to technician triage without fabricating endpoint actions.',
  };
}
