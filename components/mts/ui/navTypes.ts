import type { LucideIcon } from 'lucide-react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bell,
  Bot,
  Boxes,
  Building2,
  CheckCircle2,
  CheckSquare,
  Cpu,
  FileCheck2,
  FileSearch,
  FolderGit2,
  HardDrive,
  History,
  KeyRound,
  Layers,
  LayoutDashboard,
  Link2,
  ListChecks,
  MapPin,
  Monitor,
  Package,
  Printer,
  ScrollText,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Stethoscope,
  Ticket,
  Users,
  Wrench,
} from 'lucide-react';

export type NavSectionId =
  | 'dashboard'
  | 'support-overview'
  | 'support-queue'
  | 'support-details'
  | 'support-diagnostics'
  | 'support-ai'
  | 'support-approvals'
  | 'support-monitor'
  | 'support-escalations'
  | 'support-history'
  | 'mts-agent'
  | 'automation'
  | 'diagnostics'
  | 'tasks'
  | 'approvals'
  | 'notifications'
  | 'devices'
  | 'device-groups'
  | 'organizations'
  | 'facilities'
  | 'device-inventory'
  | 'printers'
  | 'software'
  | 'drivers'
  | 'policies'
  | 'automation-library'
  | 'incidents'
  | 'zendesk'
  | 'connectwise'
  | 'execution-history'
  | 'administrators'
  | 'roles'
  | 'ai-config'
  | 'system-settings'
  | 'audit-logs';

export interface NavItemConfig {
  id: NavSectionId;
  label: string;
  icon: LucideIcon;
  badgeKey?:
    | 'approvals'
    | 'notifications'
    | 'incidents'
    | 'offline'
    | 'support'
    | 'supportApprovals'
    | 'supportEscalations';
}

export interface NavGroupConfig {
  id: string;
  title: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'workspace',
    title: 'WORKSPACE',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'mts-agent', label: 'MTS Agent', icon: KeyRound },
      { id: 'automation', label: 'Automation', icon: Wrench },
      { id: 'diagnostics', label: 'Diagnostics', icon: Activity },
      { id: 'tasks', label: 'Tasks', icon: Layers },
      { id: 'approvals', label: 'Approvals', icon: CheckSquare, badgeKey: 'approvals' },
      { id: 'notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' },
    ],
  },
  {
    id: 'intelligent-support',
    title: 'INTELLIGENT SUPPORT',
    items: [
      { id: 'support-overview', label: 'Support Overview', icon: Sparkles },
      { id: 'support-queue', label: 'Investigation Queue', icon: ListChecks, badgeKey: 'support' },
      { id: 'support-details', label: 'Investigation Details', icon: FileSearch },
      { id: 'support-diagnostics', label: 'Diagnostic Results', icon: Stethoscope },
      { id: 'support-ai', label: 'AI Analysis', icon: Bot },
      {
        id: 'support-approvals',
        label: 'Remediation Approvals',
        icon: ShieldCheck,
        badgeKey: 'supportApprovals',
      },
      { id: 'support-monitor', label: 'Automation Monitor', icon: Activity },
      {
        id: 'support-escalations',
        label: 'Escalated Incidents',
        icon: AlertTriangle,
        badgeKey: 'supportEscalations',
      },
      { id: 'support-history', label: 'Resolution History', icon: CheckCircle2 },
    ],
  },
  {
    id: 'device-management',
    title: 'DEVICE MANAGEMENT',
    items: [
      { id: 'devices', label: 'Devices', icon: Monitor, badgeKey: 'offline' },
      { id: 'device-groups', label: 'Device Groups', icon: Boxes },
      { id: 'organizations', label: 'Organizations', icon: Building2 },
      { id: 'facilities', label: 'Facilities', icon: MapPin },
      { id: 'device-inventory', label: 'Device Inventory', icon: HardDrive },
    ],
  },
  {
    id: 'automation-management',
    title: 'AUTOMATION MANAGEMENT',
    items: [
      { id: 'printers', label: 'Printer Management', icon: Printer },
      { id: 'software', label: 'Software Deployment', icon: Package },
      { id: 'drivers', label: 'Driver Repository', icon: Cpu },
      { id: 'policies', label: 'Configuration Policies', icon: ShieldCheck },
      { id: 'automation-library', label: 'Automation Library', icon: FolderGit2 },
    ],
  },
  {
    id: 'service-management',
    title: 'SERVICE MANAGEMENT',
    items: [
      { id: 'incidents', label: 'Incidents', icon: AlertCircle, badgeKey: 'incidents' },
      { id: 'zendesk', label: 'Zendesk', icon: Ticket },
      { id: 'connectwise', label: 'ConnectWise', icon: Link2 },
      { id: 'execution-history', label: 'Execution History', icon: History },
    ],
  },
  {
    id: 'administration',
    title: 'ADMINISTRATION',
    items: [
      { id: 'administrators', label: 'Administrators', icon: Users },
      { id: 'roles', label: 'Roles and Permissions', icon: FileCheck2 },
      { id: 'ai-config', label: 'AI Configuration', icon: Bot },
      { id: 'system-settings', label: 'System Settings', icon: Settings },
      { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText },
    ],
  },
];

export const NAV_TITLES: Record<NavSectionId, { title: string; group: string }> = {
  dashboard: { title: 'Operational Overview', group: 'Workspace' },
  'support-overview': { title: 'Support Overview', group: 'Intelligent Support' },
  'support-queue': { title: 'Investigation Queue', group: 'Intelligent Support' },
  'support-details': { title: 'Investigation Details', group: 'Intelligent Support' },
  'support-diagnostics': { title: 'Diagnostic Results', group: 'Intelligent Support' },
  'support-ai': { title: 'AI Analysis (OpenCode)', group: 'Intelligent Support' },
  'support-approvals': { title: 'Remediation Approvals', group: 'Intelligent Support' },
  'support-monitor': { title: 'Automation Monitor', group: 'Intelligent Support' },
  'support-escalations': { title: 'Escalated Incidents', group: 'Intelligent Support' },
  'support-history': { title: 'Resolution History', group: 'Intelligent Support' },
  'mts-agent': { title: 'MTS Agent & Enrollment', group: 'Workspace' },
  automation: { title: 'Centralized Task Dispatch', group: 'Workspace' },
  diagnostics: { title: 'Diagnostics & Remediation', group: 'Workspace' },
  tasks: { title: 'Task Execution Queue', group: 'Workspace' },
  approvals: { title: 'Human Approval Queue', group: 'Workspace' },
  notifications: { title: 'Alert & Notification Center', group: 'Workspace' },
  devices: { title: 'Managed Devices', group: 'Device Management' },
  'device-groups': { title: 'Device Groups', group: 'Device Management' },
  organizations: { title: 'Organizations', group: 'Device Management' },
  facilities: { title: 'Facilities', group: 'Device Management' },
  'device-inventory': { title: 'Device Hardware Inventory', group: 'Device Management' },
  printers: { title: 'Printer Management', group: 'Automation Management' },
  software: { title: 'Software Deployment', group: 'Automation Management' },
  drivers: { title: 'Driver Repository', group: 'Automation Management' },
  policies: { title: 'Configuration Policies', group: 'Automation Management' },
  'automation-library': { title: 'Automation Library', group: 'Automation Management' },
  incidents: { title: 'Incidents & Escalations', group: 'Service Management' },
  zendesk: { title: 'Zendesk Integration', group: 'Service Management' },
  connectwise: { title: 'ConnectWise Integration', group: 'Service Management' },
  'execution-history': { title: 'Execution History', group: 'Service Management' },
  administrators: { title: 'Administrators', group: 'Administration' },
  roles: { title: 'Roles & Permissions', group: 'Administration' },
  'ai-config': { title: 'AI Configuration (OpenCode)', group: 'Administration' },
  'system-settings': { title: 'System Settings', group: 'Administration' },
  'audit-logs': { title: 'Audit Logs', group: 'Administration' },
};

export const EXTRA_ICONS = { Sliders };
