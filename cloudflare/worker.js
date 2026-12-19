const BACKEND_ORIGIN = "https://lirunex-xauusd-pro.vercel.app";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/") || url.pathname === "/healthz") {
      const targetUrl = `${BACKEND_ORIGIN}${url.pathname}${url.search}`;
      const fwdHeaders = new Headers(request.headers);
      fwdHeaders.set("X-Forwarded-Host", url.host);
      fwdHeaders.set("X-Forwarded-Proto", "https");
      fwdHeaders.delete("host");

      const init = {
        method: request.method,
        headers: fwdHeaders,
        redirect: "manual",
      };
      if (request.method !== "GET" && request.method !== "HEAD") {
        init.body = request.body;
      }
      const resp = await fetch(targetUrl, init);
      const outHeaders = new Headers(resp.headers);
      outHeaders.set("X-Served-By", "Cloudflare-Worker-Edge");
      return new Response(resp.body, {
        status: resp.status,
        statusText: resp.statusText,
        headers: outHeaders,
      });
    }
    return env.ASSETS.fetch(request);
  },
};
