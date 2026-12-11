<#
.SYNOPSIS
Installs and configures Ollama + OpenCode on an authorized Windows MTS development workstation.
Do NOT run on production client endpoints. Requires explicit operator authorization.
#>

$ErrorActionPreference = "Stop"

Write-Host "=== MTS OpenCode Workstation Deployment (Authorized Dev Host Only) ==="

if (-not (Get-Command ollama -ErrorAction SilentlyContinue)) {
    Write-Host "Installing Ollama via winget..."
    winget install --id Ollama.Ollama --exact --accept-package-agreements --accept-source-agreements
} else {
    Write-Host "Ollama already installed: $(ollama --version)"
}

Write-Host "Binding Ollama to localhost (127.0.0.1:11434) and pulling qwen2.5:7b-instruct..."
$env:OLLAMA_HOST = "127.0.0.1:11434"
Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
Start-Sleep -Seconds 3
ollama pull qwen2.5:7b-instruct

if (-not (Get-Command opencode -ErrorAction SilentlyContinue)) {
    Write-Host "Installing OpenCode CLI via npm..."
    npm install -g @opencode/cli
} else {
    Write-Host "OpenCode already installed: $(opencode --version)"
}

Write-Host "Validating opencode.json schema and security permissions..."
node scripts/opencode/validate-config.mjs

Write-Host "Ready. Start OpenCode Server bound to localhost with:"
Write-Host "  opencode serve --hostname 127.0.0.1 --port 4096"
