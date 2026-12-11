# OpenCode Runtime Configuration

## Configuration File

The authoritative workspace configuration is `/opencode.json`, validated against the official schema `https://opencode.ai/config.json`.

## Conservative Runtime Controls

- **`share: "disabled"`**: Prevents accidental upload or sharing of diagnostic transcripts containing internal hostnames or logs.
- **`update: "disable"`**: Prevents unvetted automatic binary updates in controlled enterprise environments.
- **`automations: false`**: Disables background timers/cron triggers inside OpenCode; scheduling remains owned by MTS Central Command.
- **`default_agent: "mts-diagnostic"`**: Routes diagnostic sessions to a dedicated read-only agent whose `bash` and `edit` permissions are explicitly set to `deny`.
- **`logLevel: "INFO"`**: Enables structured operational diagnostics without verbose debug dumps.

## Schema Validation

Run `node scripts/opencode/validate-config.mjs` to verify `opencode.json` structure, permission rules, and absence of hardcoded credentials before starting `opencode serve`.
