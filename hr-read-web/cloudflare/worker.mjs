import workspace from '../dist/server/index.js';

export default {
 async fetch(request, env, ctx) {
  const identity = await ctx.access?.getIdentity();
  const email = identity?.email?.trim().toLowerCase();
  if (!email) return new Response('Cloudflare Access sign-in is required.', {
   status: 403,
   headers: {'Cache-Control':'no-store'},
  });

  // Only forward identity verified by Cloudflare Access.
  const headers = new Headers(request.headers);
  headers.set('oai-authenticated-user-id', 'cloudflare-email:' + email);
  headers.set('oai-authenticated-user-email', email);
  return workspace.fetch(new Request(request, {headers}), env, ctx);
 },
};
