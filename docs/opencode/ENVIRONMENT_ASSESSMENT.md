# OpenCode Environment Assessment

**Inspection Date:** 2026-12-11  
**Target Workspace:** `/app/applet`

## 1. Host Hardware & OS Findings (Measured)

| Metric | Observed Value |
| --- | --- |
| Operating System | Linux `4.19.0-gvisor` (`x86_64`) |
| CPU Cores | 2 vCPU |
| System Memory | 4.0 GiB total (`~2.0 GiB` available, `0 B` swap) |
| Disk Space | 1.2 TB total (`1.1 GiB` used, `1.2 TB` available) |
| GPU Hardware | None detected (`nvidia-smi` unavailable) |
| Node.js / npm | `v22.23.5` / `npm 10.9.9` |
| Network Tools | `curl`, `git` available; outbound HTTPS to `opencode.ai` verified |

## 2. AI Runtime & Daemon Availability (Measured)

| Component | Status | Finding |
| --- | --- | --- |
| `opencode` CLI / Server | **Not Installed** | `which opencode` returned empty; `http://127.0.0.1:4096/global/health` connection refused |
| `ollama` Service | **Not Installed** | `which ollama` returned empty; `http://127.0.0.1:11434/api/tags` connection refused |
| Hosted Gemini API | **Available** | `GEMINI_API_KEY` present in server environment; `@google/genai@2.32.0` installed |

## 3. Deployment Topology Decision

Because the current sandbox container has **2.0 GiB available RAM, no GPU, and runs Linux gVisor**, it cannot host local 7B/8B Ollama GGUF weights (which require 6–8 GiB RAM/VRAM) and cannot execute Windows-native WinUI 3 / PowerShell diagnostics.

**Recommended Proof-of-Concept Placement:**
1. **MTS Development Workstation (Windows 11, >=16 GB RAM):** Host `ollama serve` (`127.0.0.1:11434`) and `opencode serve` (`127.0.0.1:4096`) bound strictly to localhost for local AI inference.
2. **MTS Central Command Control Plane (Next.js / ASP.NET Core):** Hosts `MtsAiAdapter`, policy validation, structured contract verification, and automatic failover to approved hosted Gemini when local OpenCode/Ollama is offline.

## 4. Authorization Blockers

Per engineering governance, installing system-wide binaries (`opencode`, `ollama`), configuring Windows services, or pulling multi-gigabyte model weights onto a workstation requires explicit operator authorization (`scripts/opencode/install-workstation.ps1` prepared for execution once approved).
