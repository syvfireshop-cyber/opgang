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

## Steps

### 1. Pre-Flight Verification (Run Sandboxed First)
1. Check working tree cleanliness so stray edits aren't deployed accidentally:
   `git status --short`
2. Validate JS syntax on all backend endpoints and JSON syntax on `manifest.json`:
   ```powershell
   Get-ChildItem "functions\api\*.js" | ForEach-Object { node --check $_.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
   Get-Content manifest.json -Raw | ConvertFrom-Json | Out-Null
   ```
3. Run all relevant Node verification tests (check `DEFINITIONS.md` rules match current behavior).

### 2. Commit & Sync GitHub (Only When Deploying)
Run with `BypassSandbox: true`:
1. Stage & commit intended files:
   ```powershell
   git add <files>
   git commit -m "<concise summary>"
   ```
2. If deploying to both or syncing `test` with `main`:
   ```powershell
   git branch -f test main
   git push origin main test
   ```
   (Or push only the target branch if deploying Test only.)

### 3. Remote D1 Schema Migration (Only If `schema.sql` Changed)
Note: `CREATE TABLE IF NOT EXISTS` does **not** add new columns to existing tables—run `ALTER TABLE ... ADD COLUMN ...` first for any new columns on existing tables before applying `schema.sql`.

Run for the target environment(s) with `BypassSandbox: true`:
- **Test D1:**
  `npx --yes wrangler d1 execute opgang-db-test --remote --file=schema.sql`
- **Prod D1:**
  `npx --yes wrangler d1 execute opgang-db-prod --remote --file=schema.sql`

### 4. Deploy to Cloudflare Pages
Run for the requested target(s) with `BypassSandbox: true`:
- **Test (`https://test.opgang.pages.dev`):**
  `npx --yes wrangler pages deploy . --project-name opgang --branch test`
- **Prod (`https://opgang.pages.dev`):**
  `npx --yes wrangler pages deploy . --project-name opgang --branch main`

Wait for the deployment command to complete before verifying or starting the next branch deploy.

### 5. Post-Deploy Verification
Verify live responses with cache-bypass headers (`BypassSandbox: true`):
```powershell
curl.exe -s https://test.opgang.pages.dev/api/config
curl.exe -s https://opgang.pages.dev/api/config
$null = (Invoke-WebRequest -UseBasicParsing -Headers @{"Cache-Control"="no-cache"} https://opgang.pages.dev/).Content
```
Confirm:
- Prod `/api/config` returns `{"appEnv":"prod","isTest":false}`.
- Test `/api/config` returns `{"appEnv":"test","isTest":true}`.
- Deployed HTML & `manifest.json` match expected latest features cleanly.
