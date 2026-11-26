# Aegis staging sample: Northstar

A deliberately small, non-production sample for deploying one website separately on Render and Vercel, then routing through a **separate** Cloudflare staging Worker. It does not change your existing Aegis demo unless you deliberately point your live resources at it.

## What is included

- An Express website (`/`) and unauthenticated `GET /health` returning the origin label and timestamp.
- Vercel serverless entry (`api/index.js`) and configuration.
- A Render-compatible Node start script.
- `staging-router/`: an isolated adaptation of the current Aegis Worker routing and health-cache logic. It has no production fallback target, no cron, and no Supabase reads or writes. If no targets are configured, ordinary requests return 503. It does **not** update the existing portal's monitoring history.

## Deploy sample website

Create a **new empty GitHub repository**, e.g. `aegis-staging-sample`, then upload the files in this folder or push this folder with Git. Do not initialize it with a README if pushing this README as a first commit.

### Render

1. Render dashboard → New → Web Service → connect the new repository.
2. Use Node runtime, main branch, repository root. Set build command to `npm ci` and start command to `npm start`. Choose an available plan, check terms/limits, and deploy.
3. In the new service's Environment, set `CLOUD_NAME=render` and deploy when prompted. This is just a public label, not a secret.
4. Open the service URL `/` and `/health`. The latter should show `status: ok`, `app: aegis-sample`, `cloud: render`.

### Vercel

1. Vercel dashboard → Add New → Project → import the same new repository. Keep the root directory at the repository root; let the included `vercel.json` handle routes. Do not override build settings unless troubleshooting.
2. Set `CLOUD_NAME=vercel` as an environment variable for Production. Deploy. If added after deploying, redeploy for it to take effect.
3. Open the production URL `/` and `/health`; health should show `cloud: vercel`.

Do not share API keys or secret values. Test both origin URLs before proceeding.

## Deploy the separate staging Worker

This Worker is independent from your existing live Worker. It will not write to your existing monitoring database. Before deploying, check Cloudflare Workers & Pages for the name `aegis-staging-router`; if it already exists, change `name` in `staging-router/wrangler.toml` to a unique name so you don't overwrite another Worker. From the sample project directory on a machine with Node 20+ and npm:

```sh
npx wrangler login
npx wrangler deploy --config staging-router/wrangler.toml
```

Make sure Wrangler logs in to the intended Cloudflare account. At first, requests return 503 until targets are configured. In the **new staging Worker's** Settings → Variables and Secrets, add a text variable `TARGETS` with a JSON array using your two verified origin URLs, with no trailing slash. Example format (replace both URLs):

```json
[{"name":"render","url":"https://YOUR-RENDER-ORIGIN"},{"name":"vercel","url":"https://YOUR-VERCEL-ORIGIN"}]
```

Save and deploy the variable change if Cloudflare prompts you. Check the staging Worker's `/router/health`, `/`, and `/health`. The sample's returned `cloud` label helps identify the selected origin. URL `/router/health` is reserved by the Worker.

## Safe failover drill

Never stop the existing production origins to run this test. Use only isolated staging services and a staging Worker. After verifying both staging origins are healthy, stop/suspend the **staging** preferred service only if your provider UI supports a reversible action and you accept interruption, or use a controlled staging-only endpoint that simulates a failed health check. After the Worker's per-isolate cache refresh (nominally 10 seconds; actual observations can vary), verify staging `/router/health` shows it unhealthy and a request to staging `/health` reports the other origin. Restore it and verify recovery. Record time and results. Health-based selection and exceptions are handled, but the current Worker returns an origin's HTTP 5xx response rather than automatically trying another origin. This is not a production-grade failover guarantee.

## Full Aegis monitoring

This staging Worker deliberately does not write to Supabase or appear in your existing portal. To test the full monitor → history/incidents → portal path without altering the current demo, set up a separate staging Supabase project, monitor configuration, and portal configured against that staging database. The existing Worker target list and the monitor target table/config are independent. Do not copy production service keys into an untrusted sample. Staging failover and alerts must be verified with real provider resources; local tests alone do not prove them.

## Local tests

Run `npm ci` then `npm test`. These only verify the sample home and health endpoints locally. A separate simulated Worker test was run during preparation, but provider builds, provider health checks, database monitoring and real failover have not been verified yet. Free tiers can change, may sleep, and have usage limits; verify provider terms and possible charges.
