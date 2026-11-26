// Isolated staging copy of Aegis routing logic. No monitoring writes or scheduler.

function targets(env) {
  if (env && env.TARGETS) {
    try {
      const configured = JSON.parse(env.TARGETS);
      if (Array.isArray(configured)) return configured.filter(t => t && t.enabled !== false && typeof t.url === 'string' && t.url);
      throw new Error('TARGETS must be an array');
    } catch {
      /* fall through */
    }
  }
  return [];
}

const CACHE_TTL_MS = 10000;
let healthCache = { ts: 0, healthy: new Set() };

async function check(target) {
  const start = Date.now();
  try {
    const res = await fetch(target.url + '/health', {
      method: 'GET',
      signal: AbortSignal.timeout(2000),
    });
    const ok = res.ok && res.status < 500;
    return { target, ok, latency: ok ? Date.now() - start : null, status: res.status };
  } catch {
    return { target, ok: false, latency: null, status: 0 };
  }
}

async function refreshHealth(env) {
  const results = await Promise.all(targets(env).map(check));
  healthCache = {
    ts: Date.now(),
    healthy: new Set(results.filter((r) => r.ok).map((r) => r.target.url)),
  };
  return results;
}

export default {
  async fetch(request, env) {
    if (Date.now() - healthCache.ts > CACHE_TTL_MS) await refreshHealth(env);

    const url = new URL(request.url);

    // Small metadata endpoint for the router itself.
    if (url.pathname === '/router/health') {
      const list = targets(env).map((t) => ({
        name: t.name,
        healthy: healthCache.healthy.has(t.url),
      }));
      return Response.json({ service: 'aegis-router', cachedTs: healthCache.ts, targets: list });
    }

    // Try healthy clouds first; fall through if a proxy fails.
    const ordered = [...targets(env)].sort(
      (a, b) => (healthCache.healthy.has(a.url) ? 0 : 1) - (healthCache.healthy.has(b.url) ? 0 : 1)
    );

    for (const target of ordered) {
      if (!healthCache.healthy.has(target.url)) continue;
      try {
        const res = await fetch(target.url + url.pathname + url.search, request);
        const headers = new Headers(res.headers);
        headers.set('Access-Control-Allow-Origin', '*');
        return new Response(res.body, { status: res.status, headers });
      } catch {
        continue;
      }
    }

    return new Response('All clouds are down', {
      status: 503,
      headers: { 'content-type': 'text/plain', 'access-control-allow-origin': '*' },
    });
  }
};
