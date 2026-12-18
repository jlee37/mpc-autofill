import {
  computeSearchQueryHashKey,
  processSearchQuery,
} from "@/common/processing";
import { APIEditorSearch } from "@/store/api";
import { getDefaultSearchSettings } from "@/store/slices/searchSettingsSlice";

import library from "../../api/2/[endpoint]";

const base = "https://example.com/api/";

test("MPCFill search uses the same origin and keeps the original query keys", async () => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    NEXT_PUBLIC_EDITOR_SEARCH_VERSION: "2",
  });
  const fetch = jest
    .spyOn(global, "fetch")
    .mockResolvedValue(
      Response.json({ results: { opt: { CARD: ["a"], TOKEN: ["b"] } } })
    );
  const queries = ["opt", "opt (XLN) 65", "t:opt"].map(processSearchQuery);
  const results = await APIEditorSearch(
    base,
    getDefaultSearchSettings({}),
    queries
  );
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    base + "2/editorSearch/",
    expect.objectContaining({ method: "POST" })
  );
  expect(queries.map((q) => results[computeSearchQueryHashKey(q)])).toEqual([
    ["a"],
    ["a"],
    ["b"],
  ]);
});

test("the library only forwards card requests, without browser credentials", async () => {
  const body = JSON.stringify({ cardIdentifiers: ["a"] });
  const fetch = jest
    .spyOn(global, "fetch")
    .mockResolvedValue(Response.json({ results: {} }));
  const response = await library.fetch(
    new Request(base + "2/cards/?extra=value", {
      method: "POST",
      headers: { Cookie: "example=private" },
      body,
    })
  );
  expect(fetch).toHaveBeenCalledWith(new URL("https://mpcfill.com/2/cards/"), {
    method: "POST",
    body,
    redirect: "error",
  });
  expect(await response.json()).toEqual({ results: {} });
});

test("unknown endpoints and unsupported methods stay local", async () => {
  const fetch = jest.spyOn(global, "fetch");
  expect((await library.fetch(new Request(base + "2/unknown/"))).status).toBe(
    404
  );
  expect(
    (await library.fetch(new Request(base + "2/editorSearch/"))).status
  ).toBe(405);
  expect(fetch).not.toHaveBeenCalled();
});
