---
name: opgang-deploy
description: >-
  Deployment runbook for Opgang (GitHub main/test sync, Cloudflare D1 migrations, and Cloudflare Pages Test + Prod deployments).
  Use ONLY when the user explicitly asks to deploy (to test, prod, or both). NEVER run automatically after normal edits.
---

# Opgang Deployment Runbook

Only run this skill when the user explicitly requests a deployment (e.g., "deploy", "deploy to test", "deploy to prod", or "push and deploy").

## Environment Mapping (`wrangler.toml`)

| Target | Branch | Live URL | D1 Database | D1 ID | `APP_ENV` |
| --- | --- | --- | --- | --- | --- |
| **Test** | `test` | `https://test.opgang.pages.dev` | `opgang-db-test` | `c444e925-3ca0-4847-938f-fb19705c421c` | `"test"` |
| **Prod** | `main` | `https://opgang.pages.dev` | `opgang-db-prod` | `1dc13cc4-b7a5-469c-994e-06fac036bbb1` | `"prod"` |

- GitHub remote: `https://github.com/syvfireshop-cyber/opgang.git`
- Cloudflare Pages project: `opgang`
- On Windows PowerShell 5.1 inside Antigravity, `.git/index.lock` and Cloudflare API network calls require `BypassSandbox: true` with semicolon (`;`) separators (never `&&` or `||`).

## Staged Test-First Policy
- **Always deploy to `test` first — NEVER automatically deploy to `main` (Prod).**
- Keep daily development & test commits on the **`test`** branch (`--branch test` -> `https://test.opgang.pages.dev`).
- Only promote `test` -> `main` (`https://opgang.pages.dev`) when the user has verified Test and explicitly asks to **deploy to prod** (or **promote to prod**).
- Never push to `main` during a normal or Test-only deploy, so Prod never auto-updates prematurely (even if Cloudflare Git integration watches `main`).

## Steps

### 1. Pre-Flight Verification (Run Sandboxed First)
1. Check working tree cleanliness so stray edits aren't deployed accidentally:
   `git status --short`
2. Validate JS syntax on all backend endpoints/helpers and JSON syntax on `public/manifest.json`:
   ```powershell
   Get-ChildItem "functions\api\*.js","functions\lib\*.js" | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
   Get-Content public\manifest.json -Raw | ConvertFrom-Json | Out-Null
   ```
3. Run all relevant Node verification tests (check `DEFINITIONS.md` rules match current behavior).

### 2. Commit & Push Target Branch Only (BypassSandbox: true)
- **Stage 1 — Deploy to Test (`test` branch only):**
  1. Ensure you are on `test` (creating/fast-forwarding from `main` if needed without moving `main`) and write detailed, structured commit comments explaining both *what* changed and *why*:
     ```powershell
     git checkout -B test
     git add <files>
     git commit -m "<clear subject line (<= 72 chars)>" -m "- <key change and why>`n- <another change and why>"
     git push origin test
     ```
- **Stage 2 — Promote to Prod (`main` branch, ONLY when explicitly requested):**
  1. Fast-forward/merge verified `test` into `main` and push `main`:
     ```powershell
     git checkout main
     git merge --ff-only test
     git push origin main
     ```

### 3. Remote D1 Schema Migration (Only If `schema.sql` Changed)
Note: `CREATE TABLE IF NOT EXISTS` does **not** add new columns to existing tables—run `ALTER TABLE ... ADD COLUMN ...` first for any new columns on existing tables before applying `schema.sql`.

Run ONLY for the target environment(s) with `BypassSandbox: true`:
- **Test D1:**
  `npx --yes wrangler d1 execute opgang-db-test --remote --file=schema.sql`
- **Prod D1 (only during explicit Prod promotion):**
  `npx --yes wrangler d1 execute opgang-db-prod --remote --file=schema.sql`

### 4. Deploy to Cloudflare Pages (`public/` output dir)
Run ONLY for the target environment(s) with `BypassSandbox: true`:
- **Test (`https://test.opgang.pages.dev`):**
  `npx --yes wrangler pages deploy public --project-name opgang --branch test`
- **Prod (`https://opgang.pages.dev` — only during explicit Prod promotion):**
  `npx --yes wrangler pages deploy public --project-name opgang --branch main`

Wait for the deployment command to complete before verifying or starting the next branch deploy.

### 5. Post-Deploy Verification
Verify the deployed target URL(s) with cache-bypass headers (`BypassSandbox: true`):
```powershell
curl.exe -s https://test.opgang.pages.dev/api/config
curl.exe -s https://test.opgang.pages.dev/api/test-seed | Select-Object -First 3
$null = (Invoke-WebRequest -UseBasicParsing -Headers @{"Cache-Control"="no-cache"} https://test.opgang.pages.dev/).Content
```
(When promoting Prod, also verify `https://opgang.pages.dev/api/config`, `https://opgang.pages.dev/api/test-seed`, and `https://opgang.pages.dev/`.)
Confirm:
- Test `/api/config` returns `{"appEnv":"test","isTest":true,"isAppAdmin":false}`.
- Prod `/api/config` returns `{"appEnv":"prod","isTest":false,"isAppAdmin":false}`.
- Prod `/api/test-seed` returns an empty stub (`/* prod */`) with 0 bytes of demo data.
- Repo root files (`/wrangler.toml`, `/schema.sql`, `/logic.md`) are NOT publicly served as raw files because `pages_build_output_dir = "public"`.
- Deployed HTML & `public/manifest.json` match expected latest features cleanly.
