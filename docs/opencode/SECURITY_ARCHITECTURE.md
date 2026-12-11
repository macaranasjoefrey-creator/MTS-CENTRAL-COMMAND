# OpenCode Security & Permission Architecture

## Principle: OpenCode Analyzes. MTS Executes.

OpenCode operates strictly as a reasoning and proposal engine. It never receives direct administrative execution privileges on managed Windows endpoints.

## Defense-in-Depth Boundaries

1. **Workspace & Directory Isolation:** `external_directory` is set to `deny` globally inside `opencode.json`, preventing access outside the scoped workspace.
2. **Tool Restrictions:** `edit` and `webfetch` are set to `deny` globally; `bash` defaults to `ask` globally and `deny` inside the `mts-diagnostic` agent profile.
3. **Network Binding:** `opencode serve` and `ollama serve` bind exclusively to `127.0.0.1` (`4096` and `11434`) and are never exposed directly to client endpoints or public interfaces.
4. **No Arbitrary Command Execution:** `lib/mts/ai/contract.ts` rejects any AI output that attempts to inject raw PowerShell/shell payloads or reference unapproved module identifiers.
5. **Independent Policy Gate:** Every proposal passes through `evaluateExecutionPolicy()` (`lib/mts/policy-engine.ts`), enforcing organization isolation, facility bounds, module approval, recovery availability, and Risk Level 1–4 human approval gates.
6. **Log Separation:** AI reasoning traces (`/.data/mts-ai-reasoning.log.jsonl`) are stored separately from administrative execution audit logs (`audit_logs`) and strip secret values before logging.
