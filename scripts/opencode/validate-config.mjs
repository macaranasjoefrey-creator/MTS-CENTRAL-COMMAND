import fs from 'node:fs';
import path from 'node:path';

const configPath = path.join(process.cwd(), 'opencode.json');
const raw = fs.readFileSync(configPath, 'utf8');
const config = JSON.parse(raw);

const allowedTopKeys = new Set([
  '$schema',
  'model',
  'default_agent',
  'update',
  'share',
  'automations',
  'logLevel',
  'permissions',
  'agents',
  'providers',
]);

for (const key of Object.keys(config)) {
  if (!allowedTopKeys.has(key)) {
    throw new Error(`Unsupported or unexpected top-level property in opencode.json: ${key}`);
  }
}

if (config.$schema !== 'https://opencode.ai/config.json') {
  throw new Error('opencode.json must reference https://opencode.ai/config.json');
}

if (config.share !== 'disabled') {
  throw new Error('Security check failed: share must be disabled.');
}

if (!Array.isArray(config.permissions)) {
  throw new Error('permissions must be an array of Permission.Rule objects.');
}

const hasExternalDeny = config.permissions.some(
  (r) => r.action === 'external_directory' && r.effect === 'deny'
);
const hasEditDeny = config.permissions.some(
  (r) => r.action === 'edit' && r.effect === 'deny'
);
if (!hasExternalDeny || !hasEditDeny) {
  throw new Error('Security check failed: edit and external_directory must be denied.');
}

const diagAgent = config.agents?.['mts-diagnostic'];
if (!diagAgent) {
  throw new Error('Missing mts-diagnostic agent definition.');
}
const hasBashDeny = diagAgent.permissions?.some(
  (r) => r.action === 'bash' && r.effect === 'deny'
);
if (!hasBashDeny) {
  throw new Error('Security check failed: mts-diagnostic agent must deny bash execution.');
}

if (/AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{16,}/.test(raw)) {
  throw new Error('Security check failed: hardcoded credential detected in opencode.json.');
}

console.log('opencode.json validated successfully against MTS security policy and OpenCode v2 schema.');
