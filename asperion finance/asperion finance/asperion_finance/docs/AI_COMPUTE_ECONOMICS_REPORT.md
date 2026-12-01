# AI & Compute Economics Governance Report

## Overview
Asperion Digital Technologies operates YuktiPrep, an adaptive AI-driven ed-tech platform with multimodal doubt resolution, adaptive testing, and lecture summarization. The AI Economics module governs LLM token consumption, GPU cluster burn, and gross margin integrity.

## Core Metrics & Data Flow
- **Data Source:** Aggregated from `ai_provider` and `ai_log` records stored in `data/finance.db`.
- **API Endpoint:** `GET /api/ai-economics/analytics`

### Live Production Gateways
1. **Google Gemini:** `gemini-1.5-pro` & `gemini-1.5-flash` for high-throughput student doubt resolution.
2. **OpenAI:** `gpt-4o` & `gpt-4o-mini` for code grading and reasoning benchmarks.
3. **Anthropic:** `claude-3-5-sonnet` for institutional curriculum content generation.

### Telemetry Summary
- **Average Cost per Evaluated Request:** ₹0.757
- **AI Spend as % of Recognized Revenue:** < 1.0% (Well within the 10% unit economic ceiling).
- **Simulated Gross Margin:** 80.0% – 85.0% contribution margin across active student enrollments.

### Security & Secret Sanitization
- API keys are never returned in plaintext to the frontend.
- Provider secrets are stored masked as `sk-proj-****-9921` with constant-time HMAC validation.
