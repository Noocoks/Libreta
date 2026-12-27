const { test, expect } = require("../helpers/webkit-test");
const { expectTreeReady } = require("../helpers/tree");

const viewports = [
    { name: "320 px", width: 320, height: 640 },
    { name: "390 px", width: 390, height: 844 },
    { name: "768 px", width: 768, height: 1024 },
    { name: "1024 px", width: 1024, height: 768 },
    { name: "1366 px", width: 1366, height: 768 }
];

for (const viewport of viewports) {
    test(`el índice y el contenido no desbordan a ${viewport.name}`, async ({ page }) => {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto("wiki.html");
        await expectTreeReady(page);

        const toggle = page.locator("#tree_panel_toggle_btn");
        await expect(toggle).toBeVisible();
        const mobileLayout = viewport.width <= 900;
        await expect(toggle).toHaveAttribute("aria-expanded", mobileLayout ? "false" : "true");

        const bounds = await toggle.boundingBox();
        expect(bounds).not.toBeNull();
        expect(bounds.x).toBeGreaterThanOrEqual(0);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);

        if (mobileLayout) {
            await expect(page.locator(".tree-panel")).toHaveClass(/hidden/);
            await toggle.click();
            await expect(toggle).toHaveAttribute("aria-expanded", "true");
            await expect.poll(async () => (await page.locator(".tree-panel").boundingBox())?.x).toBe(0);
            const drawer = await page.locator(".tree-panel").boundingBox();
            expect(drawer.x).toBe(0);
            expect(drawer.width).toBeLessThanOrEqual(Math.min(viewport.width * 0.82, 320) + 1);
            await toggle.click();
        }

        const dimensions = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            document: document.documentElement.scrollWidth,
            panel: document.querySelector(".page-panel").getBoundingClientRect().width,
            frame: document.querySelector("#page_frame").getBoundingClientRect().width
        }));
        expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
        if (mobileLayout) {
            expect(dimensions.panel).toBeLessThanOrEqual(viewport.width + 1);
            expect(dimensions.frame).toBeLessThanOrEqual(viewport.width + 1);
        }
    });
}

test("el diseño mantiene legibilidad y no genera scroll horizontal en orientación horizontal", async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto("wiki.html");
    await expectTreeReady(page);
    const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.height).toBeGreaterThan(0);
});

test("el contenido tolera ampliación de texto al 200 % sin desbordamiento horizontal", async ({ page }) => {
    // 1366 px físicos a 200 % de zoom equivalen aproximadamente a 683 px CSS.
    await page.setViewportSize({ width: 683, height: 768 });
    await page.goto("wiki.html");
    await expectTreeReady(page);
    const dimensions = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        document: document.documentElement.scrollWidth
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
});

test("los controles principales tienen nombres accesibles y se alcanzan con teclado", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto("wiki.html");
    await expectTreeReady(page);
    const toggle = page.getByRole("button", { name: /Ocultar índice|Mostrar índice/ });
    await expect(toggle).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(page.locator(":focus")).toBeVisible();
    await expect(page.locator("#tree_search")).toHaveAttribute("aria-label", "Buscar en toda Libreta");
    await expect(page.locator("#facet-trigger")).toHaveAttribute("aria-haspopup", "dialog");
    await expect(page.locator("#facet-menu")).toHaveAttribute("role", "dialog");
});


test("la portada mantiene titular y tarjetas dentro del viewport en todos los tamaños", async ({ page }) => {
    const widths = [320, 360, 375, 380, 390, 600, 768, 1024, 1366];
    await page.setViewportSize({ width: widths[0], height: 844 });
    await page.goto("index.html");
    await expect(page.locator(".home-visual")).toBeVisible();
    for (const [index, width] of widths.entries()) {
        if (index > 0) await page.setViewportSize({ width, height: 844 });

        const layout = await page.evaluate(() => {
            const visual = document.querySelector(".home-visual").getBoundingClientRect();
            const cards = Array.from(document.querySelectorAll(".home-visual-card")).map(element => {
                const rect = element.getBoundingClientRect();
                return {
                    left: rect.left,
                    right: rect.right,
                    top: rect.top,
                    bottom: rect.bottom
                };
            });
            const title = document.querySelector(".home-title");
            return {
                viewport: document.documentElement.clientWidth,
                document: document.documentElement.scrollWidth,
                title: { clientWidth: title.clientWidth, scrollWidth: title.scrollWidth },
                visual: { left: visual.left, right: visual.right },
                cards
            };
        });

        expect(layout.document).toBeLessThanOrEqual(layout.viewport);
        expect(layout.title.scrollWidth).toBeLessThanOrEqual(layout.title.clientWidth);
        for (const card of layout.cards) {
            expect(card.left).toBeGreaterThanOrEqual(0);
            expect(card.right).toBeLessThanOrEqual(layout.viewport);
        }

        for (const [leftIndex, rightIndex] of [[0, 1], [2, 3]]) {
            const left = layout.cards[leftIndex];
            const right = layout.cards[rightIndex];
            expect(left.right).toBeLessThanOrEqual(right.left + 1);
        }
    }
});


test("la portada respeta la preferencia de movimiento reducido", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("index.html");
    await page.locator(".home-cta").hover();

    const motion = await page.evaluate(() => ({
        animations: [
            ".home-visual-orbit--outer",
            ".home-visual-orbit--inner",
            ".home-visual-core",
            ".home-visual-card",
            ".home-title span"
        ].map(selector => getComputedStyle(document.querySelector(selector)).animationName),
        ctaTransform: getComputedStyle(document.querySelector(".home-cta")).transform,
        ctaSweepTransform: getComputedStyle(document.querySelector(".home-cta"), "::before").transform
    }));

    expect(motion.animations.every(animation => animation === "none")).toBe(true);
    expect(motion.ctaTransform).toBe("none");
    expect(motion.ctaSweepTransform).toBe("none");
});
