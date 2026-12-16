
## Scaling

Full detail, capacity reasoning and the go-live checklist are in [PERFORMANCE.md](./PERFORMANCE.md). Short version for deploys:

1. **Database URL.** Vercel: the Supabase *transaction pooler* string (port 6543). VPS: a direct connection. Run `npm run db:setup` on every release (it is idempotent and creates the performance indexes), then set `DB_SKIP_RUNTIME_MIGRATIONS=1`.
2. **Pool size.** Leave `PG_POOL_MAX` at the default (3 on Vercel, 10 elsewhere) unless the database connection limit says otherwise: `PG_POOL_MAX x instances` must stay below it.
3. **More than one instance** (Vercel, PM2 cluster, several VPS): set `RATE_LIMIT_STORE=postgres` so login throttling holds across instances, and make sure the client-IP header for your host is trusted (`TRUST_CF=1` behind Cloudflare, `TRUST_X_REAL_IP=1` behind your own Nginx).
4. **Caches.** Catalogue, categories and settings are cached in each process for 15 to 30 s and are cleared immediately by any admin save on that instance (other instances catch up within the TTL). `CACHE_TTL_SECONDS=0` turns this off when debugging.
5. **Before going live**: `npm run build && npm start`, then `BASE_URL=... DURATION=20 CONNECTIONS=50 npm run load` from another machine; fix anything over 1% errors or p95 over 500 ms.
