const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");

test.describe("Sistema de movimiento", () => {
    test("la portada mantiene su contenido visible y accesible", async ({ page }) => {
        await page.goto("index.html");
        await expect(page.locator(".home-title")).toBeVisible();
        await expect(page.getByRole("link", { name: /Explorar Libreta/ })).toBeVisible();
    });

    test("el hero visual compone sus capas de movimiento sin ocultar el contenido", async ({ page }) => {
        await page.goto("index.html");
        const motion = await page.evaluate(() => {
            const card = document.querySelector(".home-visual-card");
            const core = document.querySelector(".home-visual-core");
            return {
                cardAnimation: getComputedStyle(card).animationName,
                cardSweep: getComputedStyle(card, "::after").animationName,
                cardSweepLayer: getComputedStyle(card, "::after").zIndex,
                corePulse: getComputedStyle(core, "::after").animationName,
                outerOrbit: getComputedStyle(document.querySelector(".home-visual-orbit--outer")).animationName,
                titleAnimation: getComputedStyle(document.querySelector(".home-title span")).animationName,
                compactViewport: window.matchMedia("(max-width: 600px)").matches
            };
        });

        // Las tarjetas usan fade + desplazamiento individual para conservar su transform 3D.
        expect(motion.cardAnimation).toContain("libreta-fade");
        expect(motion.cardAnimation).toContain("libreta-card-drift");
        // En móvil se desactiva deliberadamente el barrido para reducir
        // movimiento decorativo y trabajo de composición en pantallas pequeñas.
        expect(motion.cardSweep).toBe(motion.compactViewport ? "none" : "libreta-scan");
        expect(motion.cardSweepLayer).toBe("0");
        // El anillo exterior animado está en ::after; ::before es el marco interior estático.
        expect(motion.corePulse).toBe("libreta-ring-pulse");
        expect(motion.outerOrbit).toBe("home-orbit");
        expect(motion.titleAnimation).toBe("libreta-title-sheen");
    });

    test("la navegación de documentos usa estados CSS y no estilos inline", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await expect.poll(() => page.evaluate(() => window.libretaVisualEngineReady)).toBe(true);
        const indexToggle = page.locator("#tree_panel_toggle_btn");
        if (await indexToggle.getAttribute("aria-expanded") !== "true") {
            await indexToggle.click();
            await expect(indexToggle).toHaveAttribute("aria-expanded", "true");
        }
        const iframe = page.locator("#page_frame");
        await page.locator('#tree_root > li[data-cat="ciberseguridad"]').locator(":scope > a").click();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toBeVisible();
        await expect.poll(() => page.frameLocator("#page_frame").locator("body").evaluate(() => window.libretaVisualEngineReady)).toBe(true);
        await expect(iframe).not.toHaveAttribute("style", /opacity/);
        await expect(page.locator(".page-panel")).not.toHaveClass(/is-loading/);
    });

    test("page.js carga el motor visual en las distintas áreas y fichas", async ({ page }) => {
        const documents = [
            "subpags/ciberseguridad/index.html",
            "subpags/diccionario/api/index.html",
            "subpags/modding/linux/kali-linux/index.html",
            "subpags/software/apps/firefox.html",
            "subpags/android/herramientas_adb/index.html"
        ];

        for (const path of documents) {
            await page.goto(path);
            await expect.poll(() => page.evaluate(() => window.libretaVisualEngineReady)).toBe(true);
            await expect(page.locator('script[data-libreta-visual-engine]')).toHaveCount(1);
        }
    });

    test("respeta prefers-reduced-motion en portada y wiki", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("index.html");
        const homeDurations = await page.evaluate(() => {
            return [".home-title", ".home-visual-core", ".home-visual-card"].map((selector) => {
                const style = getComputedStyle(document.querySelector(selector));
                return { animation: style.animationDuration, transition: style.transitionDuration };
            });
        });
        for (const duration of homeDurations) {
            expect(duration.animation.split(",").every((value) => parseFloat(value) === 0)).toBeTruthy();
            expect(duration.transition.split(",").every((value) => parseFloat(value) === 0)).toBeTruthy();
        }

        await page.goto("wiki.html");
        // El árbol debe conservar sus áreas esenciales, pero puede incorporar nuevas secciones.
        await expectTreeReady(page);
        const wikiDurations = await page.evaluate(() => {
            return ['.tree.ready #tree_root > li[data-cat="ciberseguridad"]', ".page-panel iframe"].map((selector) => {
                const style = getComputedStyle(document.querySelector(selector));
                return { animation: style.animationDuration, transition: style.transitionDuration };
            });
        });
        for (const duration of wikiDurations) {
            expect(duration.animation.split(",").every((value) => parseFloat(value) === 0)).toBeTruthy();
            expect(duration.transition.split(",").every((value) => parseFloat(value) === 0)).toBeTruthy();
        }
    });

    test("los elementos bajo el cursor reciben un realce tonal coherente", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const item = page.locator('#tree_root > li[data-cat="ciberseguridad"]').first();
        await expect(item).toBeVisible();
        const before = await item.evaluate((element) => getComputedStyle(element).backgroundColor);
        await item.hover();
        await expect(item).toHaveClass(/visual-hover/);
        await expect.poll(() => item.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe("rgba(162, 29, 59, 0.09)");
        expect(await item.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(before);
    });
});