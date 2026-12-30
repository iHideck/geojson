import { expect, type Locator, type Page, test } from "@playwright/test";

// 演出を省いて開く位置（共有の URL と同じ形）
const JAPAN = "#map=4.85/36.4/138.2";

type MapHandle = {
  loaded(): boolean;
  isMoving(): boolean;
  getZoom(): number;
  jumpTo(options: { center: [number, number]; zoom: number }): void;
  querySourceFeatures(source: string, options: { sourceLayer: string }): { id?: number; properties: Record<string, unknown> }[];
  queryRenderedFeatures(options: { layers: string[] }): { id?: number; properties: Record<string, unknown>; geometry: { coordinates: [number, number] } }[];
  project(lngLat: [number, number]): { x: number; y: number };
};

declare global {
  interface Window {
    __map: MapHandle;
    __state: () => { revealed: number; selected: { layer: string; index: number } | null };
  }
}

async function ready(page: Page): Promise<void> {
  await page.waitForFunction(() => document.documentElement.dataset.ready === "1");
}

/** 検索欄を返す。スマートフォンの幅では、メニューを開いて出す。 */
async function openSearch(page: Page): Promise<Locator> {
  const search = page.locator("#search");
  if (!(await search.isVisible())) await page.locator(".menu-button").click();
  return search;
}

/** 日本語の変換を CDP でまねる。変換中のキーは、isComposing が true・keyCode が 229 の keydown になる。 */
async function startIme(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return {
    compose: (text: string) => cdp.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length }),
    commit: (text: string) => cdp.send("Input.insertText", { text }),
    key: async (key: "Enter" | "ArrowDown" | "ArrowUp" | "Escape") => {
      const listener = await page.evaluateHandle(() => ({
        event: new Promise<{ key: string; isComposing: boolean; keyCode: number }>((resolve) => {
          addEventListener("keydown", (e) => resolve({ key: e.key, isComposing: e.isComposing, keyCode: e.keyCode }), { capture: true, once: true });
        }),
      }));
      await cdp.send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code: key, windowsVirtualKeyCode: 229 });
      expect(await listener.evaluate(({ event }) => event)).toEqual({ key, isComposing: true, keyCode: 229 });
    },
  };
}

/** 検索の途中のまま（候補の一覧が開き、検索欄にフォーカスがあり、地図も詳細カードも変わらない）か確かめる。 */
async function expectSearching(page: Page): Promise<void> {
  const now = await page.evaluate(() => ({ moving: window.__map.isMoving(), selected: window.__state().selected }));
  expect(now).toEqual({ moving: false, selected: null });
  await expect(page.locator("#search-results")).toBeVisible();
  await expect(page.locator("#search")).toBeFocused();
  await expect(page.locator("#card")).toBeHidden();
}

test("PMTiles を Range 要求で読み、国境と島を描く", async ({ page }) => {
  const ranges: number[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith(".pmtiles")) ranges.push(response.status());
  });
  await page.goto(JAPAN);
  await ready(page);
  const counts = await page.evaluate(() => ({
    countries: window.__map.querySourceFeatures("world/countries@50m", { sourceLayer: "countries" }).length,
    islands: window.__map.querySourceFeatures("japan/islands@medium", { sourceLayer: "islands" }).length,
  }));
  expect(counts.countries).toBeGreaterThan(0);
  expect(counts.islands).toBeGreaterThan(0);
  expect(ranges.length).toBeGreaterThan(0);
  expect(ranges.every((status) => status === 206)).toBe(true);
});

test("外部のサーバーには何も要求しない（背景地図・字形・アクセス解析を読まない）", async ({ page, baseURL }) => {
  const origin = new URL(baseURL as string).origin;
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.origin !== origin) outside.push(request.url());
  });
  await page.goto(JAPAN);
  await ready(page);
  await page.waitForTimeout(1000);
  expect(outside).toEqual([]);
});

test("地図の上の島を押すと、同じ島の詳細が出る", async ({ page }) => {
  await page.goto("#map=8/26.5/127.9");
  await ready(page);
  // 凡例や上の帯に隠れていない、地図の上に見えている島を選ぶ
  const island = await page.evaluate(() => {
    const canvas = document.querySelector("#map canvas");
    for (const feature of window.__map.queryRenderedFeatures({ layers: ["japan/islands@medium:point"] })) {
      const point = window.__map.project(feature.geometry.coordinates);
      if (document.elementFromPoint(point.x, point.y) === canvas) {
        return { name: String(feature.properties.name_ja), x: point.x, y: point.y };
      }
    }
    return null;
  });
  expect(island).not.toBeNull();
  if (!island) return;
  await page.mouse.click(island.x, island.y);
  await expect(page.locator("#card-name")).toHaveText(island.name);
  expect(page.url()).toContain("sel=japan/islands:");
});

test("検索で島を選ぶと、その島へ移って詳細を出す", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  const search = page.locator("#search");
  if (!(await search.isVisible())) await page.locator(".menu-button").click();
  await search.fill("さど");
  await expect(page.locator("#search-results li").first()).toContainText("佐渡島");
  await search.press("Enter");
  await expect(page.locator("#card-name")).toHaveText("佐渡島");
});

test("変換を確定する Enter では候補を選ばず、確定した後の Enter で選ぶ", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  const search = await openSearch(page);
  const ime = await startIme(page);
  await search.focus();
  await ime.compose("ふらんす");
  await ime.compose("フランス");
  // 変換中も、打った文字で候補を絞り込む
  await expect(page.locator("#search-results li").nth(1)).toContainText("フランス");
  await ime.key("Enter");
  await expectSearching(page);
  await ime.commit("フランス");
  await expectSearching(page);
  const second = page.locator("#search-results li").nth(1);
  await search.press("ArrowDown");
  await expect(second).toHaveAttribute("aria-selected", "true");
  const name = await second.evaluate((item) => item.firstChild?.textContent ?? "");
  await search.press("Enter");
  await expect(page.locator("#card-name")).toHaveText(name);
  await expect(page.locator("#search-results")).toBeHidden();
});

test("Safari が変換の確定の後に送る Enter（isComposing が false・keyCode が 229）では、候補を選ばない", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  const search = await openSearch(page);
  await search.fill("フランス");
  await expect(page.locator("#search-results li").first()).toContainText("フランス");
  const sent = await search.evaluate((input) => {
    const event = new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 229, bubbles: true, cancelable: true });
    input.dispatchEvent(event);
    return { isComposing: event.isComposing, keyCode: event.keyCode };
  });
  expect(sent).toEqual({ isComposing: false, keyCode: 229 });
  await expectSearching(page);
});

test("変換中の矢印では、検索の候補の選択が動かない", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  const search = await openSearch(page);
  const ime = await startIme(page);
  await search.focus();
  await ime.compose("フランス");
  const items = page.locator("#search-results li");
  await expect(items.nth(1)).toContainText("フランス");
  await ime.key("ArrowDown");
  await expect(items.first()).toHaveAttribute("aria-selected", "true");
  await ime.key("ArrowUp");
  await expect(items.first()).toHaveAttribute("aria-selected", "true");
});

test("変換中の Escape では詳細カードを閉じず、変換していないときの Escape で閉じる", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  await (await openSearch(page)).fill("さど");
  await expect(page.locator("#search-results li").first()).toContainText("佐渡島");
  await page.locator("#search").press("Enter");
  await expect(page.locator("#card-name")).toHaveText("佐渡島");
  const search = await openSearch(page);
  const ime = await startIme(page);
  await search.fill("");
  await ime.compose("フランス");
  await expect(page.locator("#search-results li").first()).toContainText("フランス");
  // CDP の Escape は、本物の IME と違って検索欄を空にするので、欄の中身は見ない
  await ime.key("Escape");
  expect(await page.evaluate(() => window.__state().selected)).not.toBeNull();
  await expect(page.locator("#card")).toBeVisible();
  await ime.commit("");
  await search.press("Escape");
  await expect(page.locator("#card")).toBeHidden();
});

test("演出は Esc で飛ばせ、すべてのレイヤーを見せる", async ({ page }) => {
  await page.goto("");
  await expect(page.locator("#skip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => page.evaluate(() => window.__state().revealed)).toBe(4);
  await expect(page.locator("#skip")).toBeHidden();
});

test("英語に切り替えると、画面と地図のラベルが英語になる", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  if (!(await page.locator('[data-lang="en"]').isVisible())) await page.locator(".menu-button").click();
  await page.locator('[data-lang="en"]').click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".disclaimer")).toContainText(/legal/);
  expect(page.url()).toContain("lang=en");
});

test("見た目が変わっていない", async ({ page }) => {
  await page.goto(JAPAN);
  await ready(page);
  await page.waitForTimeout(1500);
  await expect(page).toHaveScreenshot("japan.png", { animations: "disabled" });
});
