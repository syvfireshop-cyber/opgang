# Opgang Workspace Rules

- **Manual Deployments Only:** Do **NOT** deploy to Cloudflare Pages, run remote D1 migrations, or push commits between code changes. Wait until the user explicitly asks to deploy (e.g., *"deploy"*, *"deploy to test"*, *"deploy to prod"*).
- When the user asks to deploy, read and follow the [opgang-deploy](./.agents/skills/opgang-deploy/SKILL.md) skill.
- Keep [DEFINITIONS.md](./DEFINITIONS.md) and [logic.md](./logic.md) updated when product logic changes.
