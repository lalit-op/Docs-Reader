# Card-free Cloudflare deployment

Use the Workers Free plan and the existing D1 binding. The private workspace uses its own randomly generated owner access key. The committed configuration contains its SHA-256 verifier. Keep the original key private. To rotate it, generate a new random 32-byte base64url key, replace its SHA-256 verifier, and deploy. Existing sessions are invalidated after rotation.

Run `npx wrangler deploy` from `hr-read-web`. The configured D1 database already has the project schema. Optional `HR_READ_OWNER_EMAIL` sets the display email. Sign in at the Worker URL, then create and reopen a project to verify storage. New projects belong to the owner principal `hr-read-owner`. This deployment is for one owner. A separate identity provider is needed to let additional editors sign in with their own identities.

Existing projects from the previous host require a private database import. Source code and the anonymous credential verifier can be tracked in Git. Project exports and the original access key stay outside Git.
