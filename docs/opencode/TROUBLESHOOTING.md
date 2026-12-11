# OpenCode & AI Runtime Troubleshooting

| Symptom | Root Cause | Resolution |
| --- | --- | --- |
| `opencode-server` shows `unreachable` in Central Command | `opencode serve` is not running on `127.0.0.1:4096` | Start `opencode serve --hostname 127.0.0.1 --port 4096` on the AI workstation, or use Auto Failover to Ollama / Gemini |
| `ollama-local` shows `unreachable` | Ollama daemon is stopped or port `11434` blocked | Run `ollama serve` and verify `curl http://127.0.0.1:11434/api/tags` |
| `ollama-local` reports `0 models installed` | Model weights not yet pulled | Run `ollama pull qwen2.5:7b-instruct` on the workstation |
| `gemini-hosted` returns `503` | `GEMINI_API_KEY` missing from server environment | Configure `GEMINI_API_KEY` in the server secret manager (Settings > Secrets) |
| Proposal status is `blocked_unknown_module` | AI suggested an unregistered module or `null` escalation | Review diagnostic evidence manually; only approved MTS modules may execute |
| `validate-config.mjs` fails | `opencode.json` modified with unsupported schema key | Validate against `https://opencode.ai/config.json` and restore compliant structure |
