const { test, expect } = require("@playwright/test");
const { applicationAudit, applicationCategories } = require("../helpers/application-catalog-data");

const applicationRecords = applicationAudit.applications;
const metadataCount = (field, value) => applicationRecords.filter(record => record[field] === value).length;
const unknownLicenseCount = applicationRecords.filter(record => record.licenseStatus === "verified" && record.licenseType === "unknown").length;
const licenseStatusCount = value => applicationRecords.filter(record => record.licenseStatus === value).length;
const resultLabel = count => count + (count === 1 ? " resultado" : " resultados");

test.describe("Biblioteca de aplicaciones", () => {
    test("el catálogo refleja el total, no incluye apps solo de pago y carga logotipos SVG locales", async ({ page }) => {
        await page.goto("/Libreta/subpags/software/apps/index.html");
        const cards = page.locator("[data-app-card]");
        const total = await cards.count();
        expect(total).toBeGreaterThan(0);
        await expect(page.locator("#application-results")).toHaveText(total + " aplicaciones disponibles");
        for (const slug of ["mydockfinder", "wallpaper-engine", "lossless-scaling", "anima-engine", "file-pilot"]) {
            await expect(page.locator('[data-app-card] a[href="./' + slug + '.html"]')).toHaveCount(0);
        }
        const category = page.locator("#library-category-8 details");
        await category.locator("summary").click();
        const blenderLink = page.locator('a.library-card-link[href="./blender.html"]');
        const blenderCard = blenderLink.locator("xpath=ancestor::article[@data-app-card]");
        await expect(blenderCard).toHaveCount(1);
        const logo = blenderCard.locator("img.library-card-logo");
        await expect(logo).toHaveCount(1);
        await expect(logo).toBeVisible();
        await logo.scrollIntoViewIfNeeded();
        await expect(logo).toHaveAttribute("src", "/Libreta/images/apps/blender.svg");
        await expect.poll(() => logo.evaluate((image) => image.complete && image.naturalWidth > 0)).toBe(true);
    });

    test("las nuevas aplicaciones aparecen en sus fichas técnicas y categorías", async ({ page }) => {
        await page.goto("/Libreta/subpags/software/apps/index.html");
        await page.locator("[data-library-category] details").evaluateAll(details => details.forEach(detail => { detail.open = true; }));
        for (const slug of ["mixxx", "inkscape", "freecad", "kdenlive", "dbeaver-community", "joplin", "vscodium", "kde-connect", "syncthing"]) {
            await expect(page.locator("[data-app-card]").filter({ has: page.locator('a[href="./' + slug + '.html"]') })).toBeVisible();
        }
    });

    test("los filtros separan naturaleza de licencia y modelo económico mediante metadatos explícitos", async ({ page }) => {
        await page.goto("/Libreta/subpags/software/apps/index.html");
        await page.locator("[data-library-category] details").evaluateAll(details => details.forEach(detail => { detail.open = true; }));

        const licenseType = page.locator("#application-filter-license-type");
        const pricing = page.locator("#application-filter-pricing");
        const licenseStatus = page.locator("#application-filter-license-status");
        const deeplCard = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./deepl.html"]') });
        const portmasterCard = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./portmaster.html"]') });

        await licenseType.selectOption("open-source");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(metadataCount("licenseType", "open-source")));
        for (const slug of ["brave", "blender", "vlc", "portmaster"]) {
            const card = page.locator("[data-app-card]").filter({ has: page.locator('a[href="./' + slug + '.html"]') });
            await expect(card).toBeVisible();
        }
        await expect(deeplCard).toBeHidden();

        await licenseType.selectOption("unknown");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(unknownLicenseCount));
        await licenseType.selectOption("");
        await licenseStatus.selectOption("unverified");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(licenseStatusCount("unverified")));
        await expect(deeplCard).toBeHidden();
        await licenseStatus.selectOption("verified");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(licenseStatusCount("verified")));
        await expect(deeplCard).toBeVisible();
        await licenseStatus.selectOption("");
        await expect(page.locator("#application-filter-status")).toContainText("pendiente de revisión");

        await licenseType.selectOption("");
        await pricing.selectOption("free");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(metadataCount("pricingModel", "free")));
        await expect(portmasterCard).toBeHidden();

        await pricing.selectOption("freemium");
        await expect(page.locator("#application-results")).toHaveText(resultLabel(metadataCount("pricingModel", "freemium")));
        await expect(portmasterCard).toBeVisible();
    });

    test("los totales del catálogo y de cada categoría se calculan desde las fichas reales", async ({ page }) => {
        await page.goto("/Libreta/subpags/software/apps/index.html");
        const cards = page.locator("[data-app-card]");
        const total = await cards.count();
        const categories = page.locator("[data-library-category]");
        const categoryTotal = await categories.count();

        await expect(page.locator('[data-library-stat="applications"]')).toHaveText(String(total));
        await expect(page.locator('[data-library-stat="categories"]')).toHaveText(String(categoryTotal));

        for (let index = 0; index < categoryTotal; index++) {
            const section = categories.nth(index);
            const count = await section.locator("[data-app-card]").count();
            await expect(section.locator(".library-category-count")).toHaveText(
                count + (count === 1 ? " aplicación" : " aplicaciones")
            );
        }

        const categoryDocuments = await page.evaluate(async paths => {
            const responses = await Promise.all(paths.map(async path => {
                const response = await fetch("/Libreta/" + path, { credentials: "same-origin" });
                if (!response.ok) return { path, status: response.status };
                const html = await response.text();
                const document = new DOMParser().parseFromString(html, "text/html");
                return {
                    path,
                    status: response.status,
                    count: document.querySelectorAll(".category-app-card").length,
                    hasCount: Boolean(document.querySelector(".category-meta strong")),
                    hasSummary: Boolean(document.querySelector(".category-apps-heading p")),
                    hasNumbering: document.querySelectorAll(".category-app-number").length
                };
            }));
            return responses;
        }, applicationCategories.map(category => category.path));

        categoryDocuments.forEach((document, index) => {
            const category = applicationCategories[index];
            expect(document.status, category.name + " debe responder correctamente").toBe(200);
            expect(document.count, category.name + " debe reflejar las fichas declaradas en el árbol")
                .toBe(category.children.length);
            expect(document.hasCount, category.name + " debe tener contador de categoría").toBe(true);
            expect(document.hasSummary, category.name + " debe tener resumen de fichas").toBe(true);
            expect(document.hasNumbering, category.name + " debe numerar todas sus fichas")
                .toBe(document.count);
        });

        const sampleCategory = applicationCategories[0];
        await page.goto("/Libreta/" + sampleCategory.path);
        const sampleCount = sampleCategory.children.length;
        await expect(page.locator(".category-meta strong")).toHaveText(String(sampleCount));
        await expect(page.locator(".category-apps-heading p")).toContainText(
            sampleCount + (sampleCount === 1 ? " ficha disponible" : " fichas disponibles")
        );
        const sampleLabels = await page.locator(".category-app-number").allTextContents();
        expect(sampleLabels).toEqual(Array.from(
            { length: sampleCount },
            (_, index) => "APLICACIÓN " + String(index + 1).padStart(2, "0")
        ));

        await page.goto("/Libreta/subpags/software/extensions/index.html");
        const extensionCount = await page.locator(".category-app-card").count();
        await expect(page.locator(".category-meta strong")).toHaveText(String(extensionCount));
        await expect(page.locator(".category-meta")).toContainText(
            extensionCount + " extensiones catalogadas"
        );
        await expect(page.locator(".category-apps-heading p")).toHaveText(
            extensionCount + " fichas disponibles · selecciona una para consultar sus detalles"
        );
        const extensionLabels = await page.locator(".category-app-number").allTextContents();
        expect(extensionLabels).toEqual(["EXTENSIÓN 01", "EXTENSIÓN 02"]);
    });

});
