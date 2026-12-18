const endpoints = new Map([
  ["sources", "GET"],
  ["searchEngineHealth", "GET"],
  ["info", "GET"],
  ["DFCPairs", "GET"],
  ["languages", "GET"],
  ["tags", "GET"],
  ["sampleCards", "GET"],
  ["importSites", "GET"],
  ["contributions", "GET"],
  ["patreon", "GET"],
  ["newCardsFirstPages", "GET"],
  ["newCardsPage", "GET"],
  ["cards", "POST"],
  ["cardbacks", "POST"],
  ["editorSearch", "POST"],
  ["exploreSearch", "POST"],
  ["importSiteDecklist", "POST"],
]);

const library = {
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const endpoint = url.pathname.split("/").filter(Boolean).at(-1) ?? "";
    const method = endpoints.get(endpoint);
    if (!method) {
      return new Response(null, { status: 404 });
    }
    if (method !== request.method) {
      return new Response(null, { status: 405, headers: { Allow: method } });
    }

    const upstream = new URL(`https://mpcfill.com/2/${endpoint}/`);
    if (endpoint === "newCardsPage") {
      for (const key of ["source", "page"]) {
        const value = url.searchParams.get(key);
        if (value != null) upstream.searchParams.set(key, value);
      }
    }

    const response = await fetch(upstream, {
      method,
      body: method === "POST" ? await request.text() : undefined,
      redirect: "error",
    });
    if (!response.headers.get("content-type")?.includes("application/json")) {
      return Response.json(
        { name: "MPCFill", message: "The card library is unavailable." },
        { status: response.ok ? 502 : response.status }
      );
    }
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    });
  },
};

export default library;
