const TARGET = "http://2.56.246.81:30028";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const targetUrl = TARGET + url.pathname + url.search;

    // Build clean headers
    const headers = new Headers();
    headers.set("host", "2.56.246.81");
    headers.set("user-agent", request.headers.get("user-agent") || "Mozilla/5.0");
    headers.set("accept", request.headers.get("accept") || "*/*");
    headers.set("accept-language", request.headers.get("accept-language") || "en-US,en;q=0.9");

    if (request.headers.get("content-type")) {
      headers.set("content-type", request.headers.get("content-type"));
    }
    if (request.headers.get("cookie")) {
      headers.set("cookie", request.headers.get("cookie"));
    }
    if (request.headers.get("referer")) {
      const referer = request.headers.get("referer").replace(url.origin, TARGET);
      headers.set("referer", referer);
    }

    // Handle OPTIONS preflight
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "*",
        },
      });
    }

    try {
      const response = await fetch(targetUrl, {
        method: request.method,
        headers: headers,
        body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
        redirect: "follow",
      });

      const contentType = response.headers.get("content-type") || "";

      // Build response headers
      const responseHeaders = new Headers();
      response.headers.forEach((value, key) => {
        const skip = ["content-encoding", "transfer-encoding", "connection", "keep-alive", "strict-transport-security"];
        if (!skip.includes(key.toLowerCase())) {
          responseHeaders.set(key, value);
        }
      });
      responseHeaders.set("Access-Control-Allow-Origin", "*");
      responseHeaders.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
      responseHeaders.set("Access-Control-Allow-Headers", "*");

      // ✅ Rewrite HTML
      if (contentType.includes("text/html")) {
        let html = await response.text();

        // Replace target URLs with proxy URL
        html = html.replaceAll(TARGET, url.origin);
        html = html.replaceAll("http://2.56.246.81:30028", url.origin);

        // Inject <base> tag so relative CSS/JS/images load correctly
        const baseTag = `<base href="${url.origin}/">`;
        if (html.includes("<head>")) {
          html = html.replace("<head>", `<head>\n  ${baseTag}`);
        } else if (html.includes("<Head>")) {
          html = html.replace("<Head>", `<Head>\n  ${baseTag}`);
        } else {
          html = baseTag + html;
        }

        responseHeaders.set("content-type", "text/html; charset=utf-8");
        return new Response(html, { status: response.status, headers: responseHeaders });
      }

      // ✅ Rewrite CSS
      if (contentType.includes("text/css")) {
        let css = await response.text();
        css = css.replaceAll(TARGET, url.origin);
        css = css.replaceAll("http://2.56.246.81:30028", url.origin);
        responseHeaders.set("content-type", "text/css; charset=utf-8");
        return new Response(css, { status: response.status, headers: responseHeaders });
      }

      // ✅ Rewrite JS
      if (contentType.includes("javascript")) {
        let js = await response.text();
        js = js.replaceAll(TARGET, url.origin);
        js = js.replaceAll("http://2.56.246.81:30028", url.origin);
        responseHeaders.set("content-type", contentType);
        return new Response(js, { status: response.status, headers: responseHeaders });
      }

      // ✅ All other assets (images, fonts, etc.)
      return new Response(response.body, { status: response.status, headers: responseHeaders });

    } catch (err) {
      return new Response(JSON.stringify({ error: "Proxy failed", message: err.message }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }
  },
};
