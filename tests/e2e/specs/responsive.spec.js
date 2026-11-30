const { test, expect } = require("@playwright/test");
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
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("wiki.html");
    await expectTreeReady(page);
    await page.evaluate(() => {
        document.documentElement.style.fontSize = "200%";
        document.body.style.zoom = "1";
    });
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
    await expect(page.locator("#tree_search")).toHaveAttribute("aria-label", "Buscar en el índice");
    await expect(page.locator("#facet-trigger")).toHaveAttribute("aria-haspopup", "dialog");
    await expect(page.locator("#facet-menu")).toHaveAttribute("role", "dialog");
});
