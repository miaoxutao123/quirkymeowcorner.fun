/**
 * Minimal Cloudflare Worker for streaming HTTP 206 Partial Content Range requests
 * on /yr2026/*.mp4 and /yr2026/*.mp3 static assets (only invoked on media paths via run_worker_first).
 * Keeps peak memory < 64 KB by slicing the ReadableStream without buffering full MP4s in RAM.
 */
function sliceStream(readable, start, end) {
  let pos = 0;
  const reader = readable.getReader();
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        const chunkStart = pos;
        const chunkEnd = pos + value.byteLength - 1;
        pos += value.byteLength;
        if (chunkEnd < start) continue;
        const from = Math.max(0, start - chunkStart);
        const to = Math.min(value.byteLength, end - chunkStart + 1);
        if (to > from) controller.enqueue(value.subarray(from, to));
        if (chunkEnd >= end) {
          try { await reader.cancel(); } catch (_) {}
          controller.close();
          return;
        }
        return;
      }
    },
    cancel() {
      return reader.cancel();
    }
  });
}

export default {
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request);
    if (res.status === 206) {
      const h = new Headers(res.headers);
      h.set("Accept-Ranges", "bytes");
      if (!h.has("Cache-Control")) h.set("Cache-Control", "public, max-age=604800");
      return new Response(res.body, { status: 206, headers: h });
    }
    if (res.status !== 200) return res;

    const headers = new Headers(res.headers);
    headers.set("Accept-Ranges", "bytes");
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "public, max-age=604800");

    const range = request.headers.get("Range");
    const total = parseInt(res.headers.get("Content-Length") || "0", 10);
    if (!range || !total || request.method === "HEAD") {
      return new Response(request.method === "HEAD" ? null : res.body, { status: 200, headers });
    }

    const m = /^bytes=(\d*)-(\d*)$/i.exec(range.trim());
    if (!m) {
      try { await res.body?.cancel(); } catch (_) {}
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
      try { await res.body?.cancel(); } catch (_) {}
      return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    }
    end = Math.min(end, total - 1);

    headers.set("Content-Range", `bytes ${start}-${end}/${total}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(sliceStream(res.body, start, end), { status: 206, headers });
  }
};
