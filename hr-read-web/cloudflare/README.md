# Cloudflare Workers deployment

From the `hr-read-web` directory with Node.js 24:

1. Create a D1 database called `hr-read-studio` in the hosting account.
2. Copy `wrangler.example.jsonc` to `wrangler.local.jsonc` and fill in the D1 database ID.
3. Run `npx wrangler d1 migrations apply hr-read-studio --remote --config wrangler.local.jsonc` and then `npx wrangler deploy --config wrangler.local.jsonc`.
4. Enable Cloudflare Access on this Worker's production URL and allow the exact owner and teammate accounts. The Worker rejects requests until Access verifies a user's email.
5. Test signed-out denial, signed-in project creation and reload, and sharing with a second approved account.

This provisions fresh storage. To move existing projects, import project and membership rows privately with verified owner-email mappings. This deployment uses owner IDs such as `cloudflare-email:owner@example.com`. Browser drafts are scoped to their original address. Keep project contents and database exports outside Git.
