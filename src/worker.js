// 只处理 /audio/*：在静态资源前面加上 HTTP Range（206 分段）支持，方便 iPhone Safari 拖动进度。
// 其他路径直接交给静态资源（env.ASSETS）。
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/audio/") || !["GET", "HEAD"].includes(request.method)) {
      return env.ASSETS.fetch(request);
    }
    const res = await env.ASSETS.fetch(new Request(url.toString(), { method: "GET" }));
    if (res.status !== 200) return res;
    const buf = await res.arrayBuffer();
    const size = buf.byteLength;
    const headers = new Headers(res.headers);
    headers.set("Accept-Ranges", "bytes");
    headers.set("Content-Type", "audio/mpeg");
    headers.set("Cache-Control", "public, max-age=3600");
    headers.delete("Content-Encoding");
    const range = request.headers.get("Range");
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!m || (m[1] === "" && m[2] === "")) {
      headers.set("Content-Length", String(size));
      return new Response(request.method === "HEAD" ? null : buf, { status: 200, headers });
    }
    let start, end;
    if (m[1] === "") { start = Math.max(0, size - Number(m[2])); end = size - 1; }
    else { start = Number(m[1]); end = m[2] === "" ? size - 1 : Math.min(Number(m[2]), size - 1); }
    if (start >= size || start > end) {
      headers.set("Content-Range", `bytes */${size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    headers.set("Content-Length", String(end - start + 1));
    return new Response(request.method === "HEAD" ? null : buf.slice(start, end + 1), { status: 206, headers });
  },
};
