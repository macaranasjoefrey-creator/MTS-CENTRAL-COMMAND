# OpenCode Installation Guide

## Official Sources

- Documentation: `https://opencode.ai/docs/`
- Configuration Schema: `https://opencode.ai/config.json`
- Latest Verified Registry Release: `opencode-ai@1.19.6` / `@opencode-ai/sdk@1.19.6`

## 1. Windows Development Workstation Installation (Authorized Execution Required)

Run the prepared script `scripts/opencode/install-workstation.ps1` or execute the official commands in an elevated/operator PowerShell session on the designated MTS development workstation:

```powershell
# 1. Install Ollama (Primary Local Inference Runtime)
winget install Ollama.Ollama

# 2. Pull vetted diagnostic model (requires ~4.7 GB disk, 8 GB RAM)
ollama pull qwen2.5:7b-instruct

# 3. Install OpenCode CLI via official npm package
npm install -g @opencode/cli
```

## 2. Linux / Container Installation (When Authorized)

```bash
curl -fsSL https://opencode.ai/v2/install | bash
opencode --version
```

## 3. Post-Install Verification

```powershell
opencode --version
ollama list
node scripts/opencode/validate-config.mjs
```

Confirm that `opencode.json` passes schema validation and `opencode serve --hostname 127.0.0.1 --port 4096` responds at `http://127.0.0.1:4096/global/health`.
