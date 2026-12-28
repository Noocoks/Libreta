const { test, expect } = require("@playwright/test");
const { applicationAudit, applicationCategories } = require("../helpers/application-catalog-data");
const { breadcrumbNodes } = require("../helpers/navigation-data");

const applicationCount = applicationAudit.applications.length;
const catalogHref = path => "./apps/" + path.split("/").pop();

async function expectBreadcrumb(page, path) {
    const expected = breadcrumbNodes(path);
    expect(expected).not.toBeNull();
    const breadcrumb = page.locator("#auto-breadcrumb");
    await expect(breadcrumb).toHaveCount(1);
    const actual = await breadcrumb.locator("a, .current").allTextContents();
    expect(actual.map(value => value.trim())).toEqual(expected.map(node => node.name));
}

test.describe("Biblioteca de aplicaciones", () => {
    test("el catálogo conserva la correspondencia completa entre categorías, fichas e inventario", async ({ page, browserName }) => {
        await page.goto("subpags/software/index.html");
        const body = page.locator("body");
        const sections = body.locator(".library-category");

        await expect(sections).toHaveCount(applicationCategories.length);
        await expect(body.locator("[data-app-card]")).toHaveCount(applicationCount);
        await expect(body.locator(".library-card-link")).toHaveCount(applicationCount);

        const catalogPaths = [];
        // Este recorrido valida correspondencias, no animaciones de scroll.
        // Evita que el desplazamiento suave deje a WebKit esperando al abrir
        // categorías lejanas mediante el scrollIntoView automático de Playwright.
        await page.emulateMedia({ reducedMotion: "reduce" });
        for (let index = 0; index < applicationCategories.length; index += 1) {
            const category = applicationCategories[index];
            const section = sections.nth(index);
            await expect(section.locator(".library-category-title")).toHaveText(category.name);
            await section.locator("summary").click();

            const expected = (category.children || []).map(item => catalogHref(item.path)).sort();
            let actual;
            let renderedNames;
            if (browserName === "webkit") {
                // Una sola lectura del DOM obtiene ambos datos sin cambiar las comprobaciones.
                const cards = await section.locator(".library-card").evaluateAll(items =>
                    items.map(card => ({
                        href: card.querySelector(".library-card-link")?.getAttribute("href") || "",
                        title: card.querySelector(".library-card-title")?.textContent?.trim() || ""
                    }))
                );
                actual = cards.map(card => card.href).sort();
                renderedNames = cards.map(card => card.title);
            } else {
                actual = await section.locator(".library-card-link").evaluateAll(links =>
                    links.map(link => link.getAttribute("href")).sort()
                );
                renderedNames = (await section.locator(".library-card-title").allTextContents())
                    .map(value => value.trim());
            }
            expect(actual, "Las fichas de cada categoría deben corresponder a sus nodos del árbol")
                .toEqual(expected);

            expect(renderedNames)
                .toEqual((category.children || []).map(item => item.name));

            catalogPaths.push(...actual);
        }

        expect(catalogPaths.sort()).toEqual(
            applicationAudit.applications.map(record => catalogHref(record.path)).sort()
        );

        const sample = applicationAudit.applications[0];
        const sampleCard = body.locator('.library-card-link[href="' + catalogHref(sample.path) + '"]')
            .locator("xpath=ancestor::article[1]");
        const normalizedQuery = sample.name.toLocaleLowerCase("es")
            .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const expectedMatches = await body.locator("[data-app-card]").evaluateAll((cards, query) =>
            cards.filter(card => {
                const haystack = (card.getAttribute("data-search") || card.textContent || "")
                    .toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return haystack.includes(query);
            }).length,
            normalizedQuery
        );
        await body.locator("#application-search").fill(sample.name);
        await expect(sampleCard).toBeVisible();
        await expect(body.locator("[data-app-card]:visible")).toHaveCount(expectedMatches);
        await expect(body.locator("#application-results")).toHaveText(
            expectedMatches + (expectedMatches === 1 ? " resultado" : " resultados")
        );

        await body.locator("#application-search").fill("");
        await expect(body.locator("#application-results")).toHaveText(applicationCount + " aplicaciones disponibles");
    });

    test("una ficha se abre desde la categoría que la declara y conserva su ruta", async ({ page }) => {
        const application = applicationAudit.applications[0];
        const categoryIndex = applicationCategories.findIndex(category =>
            (category.children || []).some(item => item.path === application.path)
        );
        expect(categoryIndex).toBeGreaterThanOrEqual(0);

        await page.goto("subpags/software/index.html");
        const section = page.locator(".library-category").nth(categoryIndex);
        await section.locator("summary").click();
        const link = section.locator('.library-card-link[href="' + catalogHref(application.path) + '"]');
        await expect(link).toBeVisible();
        await link.click();

        await expect(page).toHaveURL(url => url.pathname.endsWith("/" + application.path));
        await expect(page.locator("h1").first()).toHaveText(application.name);
        await expectBreadcrumb(page, application.path);
    });
});
