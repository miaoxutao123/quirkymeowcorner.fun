/**
 * Cloudflare Worker for HTTP 206 Partial Content Range support on /yr2026/*.mp4 and /yr2026/*.mp3.
 * Only invoked on media routes via wrangler.jsonc `run_worker_first`.
 * Uses Cloudflare Edge Cache (`caches.default`) + exact byte-range slicing so video/audio
 * progress-bar seeking works reliably on first load and repeat seeks in every browser.
 */
export default {
  async fetch(request, env, ctx) {
    const cache = caches.default;
    const cleanUrl = new URL(request.url).toString();
    const cacheKey = new Request(cleanUrl, { method: "GET" });
    const range = request.headers.get("Range");

    // Fast path: Cloudflare Edge Cache natively returns 206 for Range requests once cached
    if (request.method === "GET") {
      const cached = await cache.match(request);
      if (cached && (cached.status === 206 || !range)) {
        return cached;
      }
    }

    // Fetch static asset (strip Range header so ASSETS binding returns clean 200 body)
    const assetRes = await env.ASSETS.fetch(cacheKey);
    if (assetRes.status !== 200) return assetRes;

    const buf = await assetRes.arrayBuffer();
    const total = buf.byteLength;
    const baseHeaders = new Headers(assetRes.headers);
    baseHeaders.set("Accept-Ranges", "bytes");
    baseHeaders.set("Cache-Control", "public, max-age=604800");
    baseHeaders.set("Content-Length", String(total));

    if (request.method === "HEAD") {
      ctx.waitUntil(cache.put(cacheKey, new Response(buf, { status: 200, headers: baseHeaders })));
      return new Response(null, { status: 200, headers: baseHeaders });
    }

    if (!range) {
      ctx.waitUntil(cache.put(cacheKey, new Response(buf.slice(0), { status: 200, headers: baseHeaders })));
      return new Response(buf, { status: 200, headers: baseHeaders });
    }

    const m = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    if (!m) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }

    let start = m[1] ? parseInt(m[1], 10) : 0;
    let end = m[2] ? parseInt(m[2], 10) : total - 1;
    if (!m[1] && m[2]) {
      const suffix = parseInt(m[2], 10);
      start = Math.max(0, total - suffix);
      end = total - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= total || start > end) {
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    end = Math.min(end, total - 1);

    const slice = buf.slice(start, end + 1);
    ctx.waitUntil(cache.put(cacheKey, new Response(buf, { status: 200, headers: baseHeaders })));

    const h206 = new Headers(baseHeaders);
    h206.set("Content-Range", `bytes ${start}-${end}/${total}`);
    h206.set("Content-Length", String(slice.byteLength));
    return new Response(slice, { status: 206, headers: h206 });
  }
};
