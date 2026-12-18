import { waitFor } from "@testing-library/react";

import { Back, Front } from "@/common/constants";
import {
  computeSearchQueryHashKey,
  convertLinesIntoSlotProjectMembers,
  processStringAsMultipleLines,
} from "@/common/processing";
import { Slots } from "@/common/types";
import { clientSearchService } from "@/features/clientSearch/clientSearchService";
import {
  addMembers,
  setQueries,
  setSelectedCardback,
  setSelectedImages,
} from "@/store/slices/projectSlice";
import { AppStore, setupStore } from "@/store/store";

const waitForSearch = (store: AppStore) =>
  waitFor(() =>
    expect(store.getState().cardDocuments.status).toBe("succeeded")
  );

async function importCards(
  text: string,
  results = ["first", "second", "third"]
) {
  jest
    .spyOn(clientSearchService, "editorSearch")
    .mockImplementation(async (_, queries) =>
      Object.fromEntries(
        queries.map((query) => [computeSearchQueryHashKey(query), results])
      )
    );
  const store = setupStore({
    favorites: { favoriteRenders: { opt: ["second"] } },
  });
  const lines = processStringAsMultipleLines(text, {}, false);
  const members = convertLinesIntoSlotProjectMembers(lines, 0);
  store.dispatch(addMembers({ members }));
  await waitForSearch(store);
  return store;
}

describe("remembered image selections", () => {
  beforeEach(() => {
    jest.spyOn(clientSearchService, "getCardDocuments").mockResolvedValue({});
    jest
      .spyOn(clientSearchService, "searchCardbacks")
      .mockResolvedValue(["a", "b"]);
  });

  afterEach(() => localStorage.clear());

  test("the last manual choice wins across projects without overriding explicit images", async () => {
    const store = await importCards("Opt");
    const slots: Slots = [[Front, 0]];
    store.dispatch(setSelectedImages({ slots, selectedImage: "first" }));
    store.dispatch(setSelectedImages({ slots, selectedImage: "third" }));

    const next = await importCards("opt@first\nopt");
    expect(
      next.getState().project.members.map((m) => m.front?.selectedImage)
    ).toEqual(["first", "third"]);

    const later = await importCards("opt");
    expect(later.getState().project.members[0].front?.selectedImage).toBe(
      "third"
    );
  });

  test("a missing image falls back to a favorite without forgetting the choice", async () => {
    const store = await importCards("opt");
    store.dispatch(
      setSelectedImages({ slots: [[Front, 0]], selectedImage: "third" })
    );

    const filtered = await importCards("opt", ["first", "second"]);
    expect(filtered.getState().project.members[0].front?.selectedImage).toBe(
      "second"
    );
    expect(filtered.getState().invalidIdentifiers.invalidIdentifiers).toEqual(
      []
    );

    const restored = await importCards("opt");
    expect(restored.getState().project.members[0].front?.selectedImage).toBe(
      "third"
    );
  });

  test("bulk choices respect the card type and printing, including cached query changes", async () => {
    const store = await importCards("2 opt");
    store.dispatch(
      setSelectedImages({
        slots: [
          [Front, 0],
          [Front, 1],
        ],
        selectedImage: "third",
      })
    );
    const next = await importCards("opt (XLN) 65\nt:opt\nopt");
    expect(
      next.getState().project.members.map((m) => m.front?.selectedImage)
    ).toEqual(["second", "second", "third"]);

    next.dispatch(setQueries({ slots: [[Front, 0]], query: "Opt" }));
    await waitForSearch(next);
    expect(next.getState().project.members[0].front?.selectedImage).toBe(
      "third"
    );
  });

  test("the editor still selects images when storage is unavailable", async () => {
    jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage blocked", "SecurityError");
    });
    jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage full", "QuotaExceededError");
    });
    const store = await importCards("opt", ["first", "third"]);
    expect(store.getState().project.members[0].front?.selectedImage).toBe(
      "first"
    );
    store.dispatch(
      setSelectedImages({ slots: [[Front, 0]], selectedImage: "third" })
    );
    expect(store.getState().project.members[0].front?.selectedImage).toBe(
      "third"
    );
  });

  test("a named back and the common cardback are remembered separately", async () => {
    const store = await importCards("front // back");
    store.dispatch(
      setSelectedImages({ slots: [[Back, 0]], selectedImage: "third" })
    );
    store.dispatch(setSelectedCardback({ selectedImage: "b" }));

    const next = await importCards("front // back\nfront");
    expect(
      next.getState().project.members.map((m) => m.back?.selectedImage)
    ).toEqual(["third", "b"]);
  });
});
