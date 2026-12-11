# OpenCode Local Server Deployment Guide

## Network & Isolation Posture

- **Bind Address:** `127.0.0.1` only (never `0.0.0.0` on client-accessible networks).
- **Port Assignments:** OpenCode Server on `4096`, Ollama API on `11434`.
- **Endpoint Separation:** Managed Windows endpoints communicate only with MTS Central Command (`/api/v1/*`), never directly with OpenCode or Ollama.

## Starting Services on the Designated MTS Dev Workstation

1. Start Ollama daemon bound to localhost:
   ```powershell
   $env:OLLAMA_HOST = "127.0.0.1:11434"
   ollama serve
   ```
2. Validate `opencode.json`:
   ```powershell
   node scripts/opencode/validate-config.mjs
   ```
3. Start OpenCode Server bound to localhost:
   ```powershell
   opencode serve --hostname 127.0.0.1 --port 4096
   ```
4. Verify live readiness from Central Command (`GET /api/v1/diagnostics/providers`) or the Diagnostics tab.

## Environment Variables

Declare in `.env.example` (never hardcode secrets):
- `OPENCODE_SERVER_URL` (default `http://127.0.0.1:4096`)
- `OLLAMA_BASE_URL` (default `http://127.0.0.1:11434`)
- `OLLAMA_DEFAULT_MODEL` (default `qwen2.5:7b-instruct`)
- `GEMINI_API_KEY` (server-side fallback secret)
