const { test, expect } = require("../helpers/webkit-test");
const fs = require("node:fs");
const path = require("node:path");
const { expectTreeReady } = require("../helpers/tree");
const { applicationAudit, applicationCategories } = require("../helpers/application-catalog-data");
const { trees, glossary, flatten, cleanRoute } = require("../helpers/navigation-data");
const licenseStatusCount = value => applicationAudit.applications.filter(record => record.licenseStatus === value).length;
const projectRoot = path.resolve(__dirname, "../../..");
const detailHref = record => "./" + record.path.split("/").pop();

async function expectDisplayedCount(locator, expected) {
    await expect.poll(async () => {
        const match = (await locator.textContent() || "").match(/\d+/);
        return match ? Number(match[0]) : null;
    }).toBe(expected);
}

function findApplicationGlossaryOccurrence() {
    for (const application of applicationAudit.applications) {
        const html = fs.readFileSync(path.join(projectRoot, application.path), "utf8");
        const visibleText = html
            .replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, " ")
            .replace(/<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>/gi, " ")
            .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
            .replace(/<[^>]*>/g, " ")
            .toLocaleLowerCase("es");
        for (const concept of glossary.concepts) {
            const term = concept.term.toLocaleLowerCase("es");
            let offset = visibleText.indexOf(term);
            while (offset !== -1) {
                const before = visibleText[offset - 1] || "";
                const after = visibleText[offset + term.length] || "";
                const isWord = character => /[\p{L}\p{N}_]/u.test(character);
                if (!isWord(before) && !isWord(after)) return { application, concept };
                offset = visibleText.indexOf(term, offset + 1);
            }
        }
    }
    throw new Error("El inventario no contiene ninguna ficha cuyo texto permita probar la mejora contextual del glosario.");
}

async function expectActiveFacet(page, facetId) {
    await expect(page.locator('[data-facet="' + facetId + '"]')).toHaveAttribute("aria-pressed", "true");
    const label = (await page.locator("#facet-current-label").textContent()).trim();
    expect(label.length).toBeGreaterThan(0);
    await expect(page.locator("#facet-heading")).toHaveText(label.toLocaleUpperCase("es"));
}

async function openNavigation(page) {
    const toggle = page.locator("#tree_panel_toggle_btn");
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
}

async function chooseFacet(page, facetId) {
    const mobile = await page.evaluate(() => window.matchMedia("(max-width: 900px)").matches);
    if (mobile) await openNavigation(page);

    const trigger = page.locator("#facet-trigger");
    const menu = page.locator("#facet-menu");
    await expect(trigger).toBeVisible();
    await expect(trigger).toBeEnabled();
    await trigger.click();
    await expect(menu).toBeVisible();

    const option = menu.locator('[data-facet="' + facetId + '"]');
    await expect(option).toBeVisible();
    await option.click();
    await expect(option).toHaveAttribute("aria-pressed", "true");
    await expect(menu).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    if (!mobile) await expect(page.locator("body")).not.toHaveClass(/facet-menu-open/);

    if (facetId === "library" || facetId === "modding") {
        const destination = trees[facetId].sections[0];
        await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(destination.path));
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(destination.name);
        // El H1 aparece antes de que termine el handshake de navegación del iframe.
        // Espera al estado real de página lista antes de volver a interactuar con el panel:
        // WebKit puede seguir recalculando el layout mientras el overlay de carga está activo.
        await expect(page.locator("#page-load-overlay")).toHaveAttribute("aria-hidden", "true");
    } else if (facetId === "dictionary") {
        await expect(page.locator("#facet-secondary-view")).toBeVisible();
        await expect(page.locator(".facet-dictionary-status")).toHaveText(/^\d+ conceptos?$/);
    } else {
        await expect(page.locator("#tree_root")).toBeVisible();
    }

    if (mobile) await openNavigation(page);
}

async function openApplicationCatalog(page) {
    const libraryRoot = trees.library.sections[0];
    const catalogNode = flatten([libraryRoot]).map(chain => chain[chain.length - 1])
        .find(node => node.cat === "apps");
    if (!catalogNode) throw new Error("El árbol de Biblioteca no declara el nodo de catálogo.");

    await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(libraryRoot.path));
    const root = page.locator("#library_tree_root");
    const rootNode = root.locator(":scope > li").first();
    const toggle = rootNode.locator(":scope > button[aria-expanded]");
    if (await toggle.getAttribute("aria-expanded") !== "true") await toggle.click();

    const catalogLink = rootNode.locator(":scope > ul.subtree > li[data-cat='" + catalogNode.cat + "'] > a");
    await expect(catalogLink).toBeVisible();
    await catalogLink.click();

    await expect(page).toHaveURL(url => url.hash === "#" + cleanRoute(catalogNode.path));
    const library = page.frameLocator("#page_frame");
    await expect(library.locator(".library-filter-grid")).toHaveCount(1);
}

test.describe("Selector de facetas", () => {
    test("escritorio: abre un panel superpuesto y cambia de faceta", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const trigger = page.locator("#facet-trigger");
        const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
        await expect(trigger).toBeVisible();
        await trigger.click();
        const menu = page.locator("#facet-menu");
        await expect(menu).toBeVisible();
        await expect(page.locator("body")).not.toHaveClass(/facet-menu-open/);
        await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(viewportWidth);
        await expect(menu).toHaveAttribute("role", "dialog");
        const menuBounds = await menu.boundingBox();
        const menuIsPainted = await page.evaluate(({ x, y }) => {
            const element = document.elementFromPoint(x, y);
            return Boolean(element && element.closest("#facet-menu"));
        }, { x: menuBounds.x + menuBounds.width - 12, y: menuBounds.y + 12 });
        expect(menuIsPainted).toBe(true);
        await menu.locator('[data-facet="library"]').click();
        await expectActiveFacet(page, "library");
        await expect(page.locator("#tree_root")).toBeHidden();
        await expect(page.locator("#library_tree_root")).toBeVisible();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(trees.library.sections[0].name);
        await expect.poll(() => page.evaluate(() => document.documentElement.clientWidth)).toBe(viewportWidth);
    });

    test("móvil: el menú ocupa todo el viewport y permanece oculto al cerrarse", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await openNavigation(page);
        const trigger = page.locator("#facet-trigger");
        await expect(trigger).toBeVisible();
        await trigger.click();
        const menu = page.locator("#facet-menu");
        await expect(menu).toBeVisible();
        await expect(page.locator("body")).toHaveClass(/facet-menu-open/);
        await expect(menu).toHaveAttribute("aria-modal", "true");
        expect(await menu.evaluate(element => element.parentElement === document.body)).toBe(true);
        const triggerBounds = await trigger.boundingBox();
        expect(triggerBounds).not.toBeNull();
        expect(triggerBounds.height).toBeLessThan(56);
        const bounds = await menu.boundingBox();
        expect(bounds).not.toBeNull();
        expect(bounds.x).toBe(0);
        expect(bounds.y).toBe(0);
        expect(bounds.width).toBe(390);
        expect(bounds.height).toBe(844);
        await menu.locator('[data-facet="dictionary"]').click();
        await expect(menu).toBeHidden();
        await expect(trigger).toBeFocused();
        await openNavigation(page);
        await expect(menu).toHaveAttribute("aria-modal", "false");
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
        await expect(trigger).toBeVisible();
        await expectActiveFacet(page, "dictionary");
        await expect(page.locator("#facet-secondary-view")).toBeVisible();
        await expect(page.locator(".facet-dictionary-entry").first()).toBeVisible();
        const concept = glossary.concepts.find(item =>
            item.level >= 2 && item.relationTypes &&
            Array.isArray(item.relationTypes.complementary) &&
            item.relationTypes.complementary.length > 0
        );
        expect(concept, "El glosario debe contener conceptos con relaciones tipadas").toBeDefined();
        const related = glossary.concepts.find(item => item.id === concept.relationTypes.complementary[0]);
        expect(related, "Las relaciones deben apuntar a conceptos existentes").toBeDefined();

        const search = page.locator("#tree_search");
        await search.fill(concept.term.toLocaleUpperCase("es"));
        const term = page.locator('.facet-dictionary-term[data-concept-id="' + concept.id + '"]');
        await expect(term).toHaveCount(1);
        await expect(term).toHaveAttribute("aria-expanded", "false");
        await term.click();
        await expect(term).toHaveAttribute("aria-expanded", "true");
        const entry = term.locator("xpath=ancestor::article[1]");
        await expect(entry.locator(".facet-dictionary-definition")).toHaveText(concept.definition);

        const relatedConcepts = entry.locator(".facet-dictionary-related");
        await expect(relatedConcepts).toBeVisible();
        await relatedConcepts.locator('button[data-concept-id="' + related.id + '"]').click();
        const relatedTerm = page.locator('.facet-dictionary-term[data-concept-id="' + related.id + '"]');
        await expect(relatedTerm).toHaveCount(1);

        await search.fill(concept.category);
        expect(await page.locator(".facet-dictionary-term").count()).toBeGreaterThan(0);
    });

    test("Biblioteca y Modding son facetas independientes y no aparecen en el índice", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);

        const tree = page.locator("#tree_root");
        for (const excluded of [trees.library.sections[0], trees.modding.sections[0]]) {
            await expect(tree.locator(':scope > li[data-cat="' + excluded.cat + '"]')).toHaveCount(0);
        }
        await expectActiveFacet(page, "index");

        await chooseFacet(page, "modding");
        await expectActiveFacet(page, "modding");
        await expect(tree).toBeHidden();
        await expect(page.locator("#modding_tree_root")).toBeVisible();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(trees.modding.sections[0].name);

        await chooseFacet(page, "index");
        await expect(tree).toBeVisible();
        for (const excluded of [trees.library.sections[0], trees.modding.sections[0]]) {
            await expect(tree.locator(':scope > li[data-cat="' + excluded.cat + '"]')).toHaveCount(0);
        }
    });

    test("cada faceta conserva su árbol y su expansión de forma independiente", async ({ page }) => {
        // Esta prueba realiza varios cambios reales de documento en WebKit.
        // Mantiene las esperas funcionales estrictas, pero necesita más margen que el timeout global.
        test.setTimeout(45_000);
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "library");
        const library = page.locator("#library_tree_root");
        await expect(library).toBeVisible();
        await expect(library.locator(":scope > li").first().locator(":scope > a")).toHaveText(trees.library.sections[0].name);
        await library.locator(":scope > li").first().locator(":scope > button[aria-expanded]").click();
        await expect(library.locator(":scope > li").first().locator(":scope > ul.subtree")).not.toHaveClass(/hide/);

        await chooseFacet(page, "modding");
        const modding = page.locator("#modding_tree_root");
        await expect(modding).toBeVisible();
        await expect(modding.locator(":scope > li")).toHaveCount(1);
        const moddingRoot = modding.locator(":scope > li").first();
        await moddingRoot.locator(":scope > button[aria-expanded]").click();
        const platform = trees.modding.sections[0].children[0];
        const windows = moddingRoot.locator(':scope > ul.subtree > li[data-cat="' + platform.cat + '"]');
        await expect(windows.locator(":scope > a")).toHaveText(platform.name);
        await windows.locator(":scope > button[aria-expanded]").click();
        await expect(windows.locator(":scope > ul.subtree")).not.toHaveClass(/hide/);

        await chooseFacet(page, "library");
        await expect(library.locator(":scope > li").first().locator(":scope > ul.subtree")).not.toHaveClass(/hide/);
        await chooseFacet(page, "modding");
        await expect(windows.locator(":scope > ul.subtree")).not.toHaveClass(/hide/);
    });

    test("el diccionario recuerda la última faceta y los artículos no aparecen en el árbol", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");
        await expectActiveFacet(page, "dictionary");
        await page.reload();
        await expectTreeReady(page);
        await expectActiveFacet(page, "dictionary");
        await expect(page.locator("#tree_root")).toBeHidden();
        await expect(page.locator("#facet-secondary-view")).toBeVisible();
    });

    test("los artículos técnicos de nivel 2 se navegan desde rutas derivadas del glosario", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");
        const search = page.locator("#tree_search");
        const concept = glossary.concepts.find(item => item.level >= 2 && item.path);
        expect(concept).toBeDefined();
        await search.fill(concept.term);
        const term = page.locator('.facet-dictionary-term[data-concept-id="' + concept.id + '"]');
        const entry = term.locator("xpath=ancestor::article[1]");
        await expect(entry).toHaveCount(1);
        const technicalLink = page.locator('.facet-dictionary-more[href="' + concept.path + '"]');
        await expect(technicalLink).toBeVisible();
        await technicalLink.click();
        await expect(page.frameLocator("#page_frame").locator("h1").first()).toHaveText(concept.term);
    });

    test("el buscador compartido consulta solo el contenido de la faceta activa", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");

        const search = page.locator("#tree_search");
        await expect(search).toHaveAttribute("aria-label", /buscar/i);
        const indexNode = flatten(trees.index.sections).map(chain => chain[chain.length - 1])
            .find(node => node.name && node.path);
        expect(indexNode).toBeDefined();
        await search.fill(indexNode.name);
        await expectDisplayedCount(page.locator(".facet-dictionary-status"), 0);
        await expect(page.locator(".facet-dictionary-empty")).toBeVisible();

        await chooseFacet(page, "index");
        // La consulta es compartida: cambiar de faceta conserva el texto,
        // pero cada faceta aplica sus propios resultados.
        await expect(search).toHaveValue(indexNode.name);
        await expect(page.locator('#tree_root li[data-path="' + indexNode.path + '"] > a')).toBeVisible();

        await chooseFacet(page, "dictionary");
        await expect(search).toHaveValue(indexNode.name);
        await expectDisplayedCount(page.locator(".facet-dictionary-status"), 0);
        await expect(page.locator("#tree_root")).toBeHidden();
    });
    test("resalta coincidencias y admite búsquedas por varios términos", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");
        const search = page.locator("#tree_search");
        const concept = glossary.concepts.find(item => item.level >= 2 && item.definition);
        expect(concept).toBeDefined();
        const definitionToken = concept.definition.split(/\s+/)[0].replace(/[.,;:]/g, "");
        await search.fill(concept.term + " " + definitionToken);
        const entry = page.locator(".facet-dictionary-entry")
            .filter({ has: page.locator('.facet-dictionary-term[data-concept-id="' + concept.id + '"]') });
        await expect(entry).toHaveCount(1);
        await expect(entry.locator(".facet-dictionary-term mark")).toContainText(concept.term);
        await entry.locator(".facet-dictionary-term").click();
        await expect(entry.locator(".facet-dictionary-definition mark")).toContainText(definitionToken);
        await expect(entry.locator(".facet-dictionary-definition mark")).toHaveCount(1);
    });

    test("muestra relaciones técnicas agrupadas por tipo", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");
        const concept = glossary.concepts.find(item =>
            item.relationTypes &&
            Object.values(item.relationTypes).filter(ids => Array.isArray(ids) && ids.length).length > 1
        );
        expect(concept, "Debe existir un concepto con varios grupos de relaciones").toBeDefined();
        const expectedGroups = Object.values(concept.relationTypes).filter(ids => Array.isArray(ids) && ids.length);
        const expectedIds = expectedGroups.flat();
        await page.locator("#tree_search").fill(concept.term);
        const entry = page.locator(".facet-dictionary-entry")
            .filter({ has: page.locator('.facet-dictionary-term[data-concept-id="' + concept.id + '"]') });
        await entry.locator(".facet-dictionary-term").click();
        const relations = entry.locator(".facet-dictionary-related");
        await expect(relations.locator(":scope > span")).toHaveCount(expectedGroups.length);
        const renderedIds = await relations.locator("button[data-concept-id]").evaluateAll(buttons =>
            buttons.map(button => button.dataset.conceptId).sort()
        );
        expect(renderedIds).toEqual(expectedIds.sort());
    });

    test("Escape cierra el selector y devuelve el foco al activador", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await openNavigation(page);
        await page.locator("#facet-trigger").click();
        await expect(page.locator("#facet-menu")).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.locator("#facet-menu")).toBeHidden();
        await expect(page.locator("#facet-trigger")).toBeFocused();
    });
    test("cada ficha mantiene definiciones interactivas únicas y accesibles", async ({ page }) => {
        const { application, concept } = findApplicationGlossaryOccurrence();
        await page.goto("wiki.html#" + application.path);
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText(application.name);

        const term = content.locator('.glossary-term[data-concept-id="' + concept.id + '"]');
        await expect(term).toHaveCount(1);
        await term.focus();
        await expect(term).toBeFocused();
        await expect(term).toHaveAttribute("aria-expanded", "false");
        await term.press("Enter");
        await expect(term).toHaveAttribute("aria-expanded", "true");
        await term.press("Space");
        await expect(term).toHaveAttribute("aria-expanded", "false");
        await term.press("Space");
        await expect(term).toHaveAttribute("aria-expanded", "true");
        await term.click();
        await expect(term).toHaveAttribute("aria-expanded", "false");
        expect(await term.getAttribute("aria-label")).toContain(concept.definition);
    });


    test("la Biblioteca conserva filtros, metadatos y diseño adaptable", async ({ page }) => {
        // Una sola carga del catálogo cubre todos los filtros, metadatos y breakpoints.
        // Se mantienen todas las comprobaciones; solo se evita repetir la navegación.
        test.setTimeout(60_000);
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "library");
        await openApplicationCatalog(page);
        const library = page.frameLocator("#page_frame");

        {
            await expect(library.locator("#application-filter-category")).toHaveCount(1);
                    const category = applicationCategories.find(item => item.children && item.children.length);
                    const otherCategory = applicationCategories.find(item => item !== category && item.children && item.children.length);
                    expect(category).toBeDefined();
                    expect(otherCategory).toBeDefined();
                    const categoryApplication = category.children[0];
                    const otherApplication = otherCategory.children[0];
                    const cardFor = record => library.locator('.library-card-link[href="' + detailHref(record) + '"]')
                        .locator("xpath=ancestor::article[1]");
            
                    await library.locator("#application-filter-category").selectOption({ label: category.name });
                    await expect(cardFor(categoryApplication)).toBeVisible();
                    await expect(cardFor(otherApplication)).toBeHidden();
                    await library.locator("#application-filter-category").selectOption("");
            
                    // Steam y 7-Zip son dos casos deliberados para verificar plataformas distintas.
                    const steam = library.locator('.library-card-link[href="./steam.html"]').locator("xpath=ancestor::article[1]");
                    const sevenZip = library.locator('.library-card-link[href="./7-zip.html"]').locator("xpath=ancestor::article[1]");
                    await library.locator("#application-filter-platform").selectOption("linux");
                    await expect(steam).toBeVisible();
                    await expect(sevenZip).toBeHidden();
                    await library.locator("#application-filter-platform").selectOption("");
            
                    const openSource = applicationAudit.applications.find(record =>
                        record.licenseStatus === "verified" && record.licenseType === "open-source"
                    );
                    const proprietary = applicationAudit.applications.find(record =>
                        record.licenseStatus === "verified" && record.licenseType === "proprietary"
                    );
                    expect(openSource).toBeDefined();
                    expect(proprietary).toBeDefined();
                    await library.locator("#application-filter-license-type").selectOption("open-source");
                    await expect(cardFor(openSource)).toBeVisible();
                    await expect(cardFor(proprietary)).toBeHidden();
                    await library.locator("#application-filter-license-type").selectOption("");
            
                    await library.locator("#application-filter-license-status").selectOption("unverified");
                    await expectDisplayedCount(library.locator("#application-results"), licenseStatusCount("unverified"));
                    await library.locator("#application-filter-license-status").selectOption("verified");
                    await expectDisplayedCount(library.locator("#application-results"), licenseStatusCount("verified"));
        }
        {
            await library.locator("#application-filter-license-status").selectOption("verified");
                    const openSource = applicationAudit.applications.find(record =>
                        record.licenseStatus === "verified" && record.licenseType === "open-source" && record.licenseSpdx
                    );
                    const proprietary = applicationAudit.applications.find(record =>
                        record.licenseStatus === "verified" && record.licenseType === "proprietary"
                    );
                    expect(openSource).toBeDefined();
                    expect(proprietary).toBeDefined();
            
                    const cardFor = record => library.locator('.library-card-link[href="' + detailHref(record) + '"]')
                        .locator("xpath=ancestor::article[1]");
                    const openSourceMeta = cardFor(openSource).locator("[data-license-summary]");
                    const proprietaryMeta = cardFor(proprietary).locator("[data-license-summary]");
            
                    await expect(openSourceMeta).toBeVisible();
                    await expect(openSourceMeta).toHaveAttribute("data-license-type", openSource.licenseType);
                    await expect(openSourceMeta).toHaveAttribute("data-pricing-model", openSource.pricingModel);
                    await expect(openSourceMeta).toHaveAttribute("data-license-status", openSource.licenseStatus);
                    await expect(openSourceMeta.locator(".library-card-spdx")).toHaveText("SPDX: " + openSource.licenseSpdx);
            
                    await expect(proprietaryMeta).toBeVisible();
                    await expect(proprietaryMeta).toHaveAttribute("data-license-type", proprietary.licenseType);
                    await expect(proprietaryMeta).toHaveAttribute("data-pricing-model", proprietary.pricingModel);
                    await expect(proprietaryMeta).toHaveAttribute("data-license-status", proprietary.licenseStatus);
                    if (proprietary.licenseSpdx) {
                        await expect(proprietaryMeta.locator(".library-card-spdx")).toHaveText("SPDX: " + proprietary.licenseSpdx);
                    } else {
                        await expect(proprietaryMeta.locator(".library-card-spdx")).toHaveCount(0);
                    }
            
                    // Medimos solo las dos fichas ya validadas, manteniendo las
                    // coordenadas y el ancho de referencia dentro del mismo iframe.
                    const representativeHrefs = [detailHref(openSource), detailHref(proprietary)];
                    for (const width of [320, 390, 768, 1024, 1366]) {
                        await page.setViewportSize({ width, height: 900 });
                        const metrics = await library.locator(".library-card-meta").evaluateAll((elements, hrefs) => {
                            const boxes = elements
                                .filter(element => {
                                    const link = element.closest("article")?.querySelector(".library-card-link");
                                    return link && hrefs.includes(link.getAttribute("href"));
                                })
                                .map(element => {
                                    const rect = element.getBoundingClientRect();
                                    return { left: rect.left, right: rect.right };
                                });
                            return {
                                viewport: document.documentElement.clientWidth,
                                document: document.documentElement.scrollWidth,
                                boxes
                            };
                        }, representativeHrefs);
                        expect(metrics.document).toBeLessThanOrEqual(metrics.viewport);
                        expect(metrics.boxes).toHaveLength(2);
                        expect(metrics.boxes.every(box => box.left >= 0 && box.right <= metrics.viewport)).toBe(true);
                    }
        }
        {
            await expect(library.locator("#application-filter-category")).toHaveCount(1);
            
                    for (const viewport of [
                        { width: 320, height: 740 },
                        { width: 390, height: 844 },
                        { width: 768, height: 1024 },
                        { width: 1024, height: 768 },
                        { width: 1366, height: 900 }
                    ]) {
                        await page.setViewportSize(viewport);
                        await expect(library.locator("#application-filter-category")).toHaveCount(1);
                        const metrics = await library.locator(".library-filter-grid").evaluate(element => {
                            const rect = element.getBoundingClientRect();
                            return {
                                viewport: document.documentElement.clientWidth,
                                document: document.documentElement.scrollWidth,
                                left: rect.left,
                                right: rect.right
                            };
                        });
                        expect(metrics.document).toBeLessThanOrEqual(metrics.viewport);
                        expect(metrics.left).toBeGreaterThanOrEqual(0);
                        expect(metrics.right).toBeLessThanOrEqual(metrics.viewport);
                    }
        }
    });
    test("el diccionario conserva búsqueda y conceptos desplegados al cambiar de faceta", async ({ page }) => {
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await chooseFacet(page, "dictionary");

        const concept = glossary.concepts.find(item => item.related && item.related.length);
        expect(concept).toBeDefined();
        const search = page.locator("#tree_search");
        await search.fill(concept.term);
        const term = page.locator('.facet-dictionary-term[data-concept-id="' + concept.id + '"]');
        await expect(term).toHaveAttribute("aria-expanded", "false");
        await term.click();
        await expect(term).toHaveAttribute("aria-expanded", "true");

        await chooseFacet(page, "index");
        await expect(page.locator("#tree_root")).toBeVisible();

        await chooseFacet(page, "dictionary");
        await expect(search).toHaveValue(concept.term);
        await expect(term).toHaveAttribute("aria-expanded", "true");
    });

    test("el diccionario explica claramente cuando una búsqueda no devuelve resultados", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await openNavigation(page);
        await chooseFacet(page, "dictionary");
        await page.locator("#tree_search").fill("termino-que-no-existe-92831");
        await expectDisplayedCount(page.locator(".facet-dictionary-status"), 0);
        await expect(page.locator(".facet-dictionary-empty")).toBeVisible();
    });

    test("el diccionario conserva diseño y legibilidad en todos los tamaños", async ({ page }) => {
        test.setTimeout(90_000);
        await page.setViewportSize({ width: 1366, height: 900 });
        await page.goto("wiki.html");
        await expectTreeReady(page);
        await openNavigation(page);
        await chooseFacet(page, "dictionary");
        await openNavigation(page);
        const search = page.locator("#tree_search");

        for (const viewport of [
            { name: "320 × 740", width: 320, height: 740 },
            { name: "390 × 844", width: 390, height: 844 },
            { name: "768 × 1024", width: 768, height: 1024 },
            { name: "1024 × 768", width: 1024, height: 768 },
            { name: "1366 × 900", width: 1366, height: 900 },
            { name: "horizontal 844 × 390", width: 844, height: 390 }
        ]) {
            await test.step("sin desbordamiento a " + viewport.name, async () => {
                await page.setViewportSize({ width: viewport.width, height: viewport.height });
                await openNavigation(page);
                await search.fill("API");
                await expect(page.locator(".facet-dictionary-entry").first()).toBeVisible();
                const metrics = await page.evaluate(() => ({
                    viewport: document.documentElement.clientWidth,
                    document: document.documentElement.scrollWidth,
                    cards: Array.from(document.querySelectorAll(".facet-dictionary-entry")).map(card => {
                        const rect = card.getBoundingClientRect();
                        return { left: rect.left, right: rect.right };
                    })
                }));
                expect(metrics.document).toBeLessThanOrEqual(metrics.viewport);
                expect(metrics.cards.every(card => card.left >= 0 && card.right <= metrics.viewport)).toBe(true);
            });
        }

        await test.step("conserva el contenido al ampliar el texto al 200 %", async () => {
            await page.setViewportSize({ width: 768, height: 1024 });
            await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
                    await page.locator("#tree_search").fill("API");
                    await expect(page.locator(".facet-dictionary-entry").first()).toBeVisible();
                    const width = await page.evaluate(() => ({
                        viewport: document.documentElement.clientWidth,
                        document: document.documentElement.scrollWidth
                    }));
                    expect(width.document).toBeLessThanOrEqual(width.viewport);
        });
    });

    test("la portada mantiene las cuatro facetas dentro del ancho en móviles estrechos", async ({ page }) => {
        const widths = [320, 360, 390, 768];
        await page.setViewportSize({ width: widths[0], height: 844 });
        await page.goto("index.html");
        for (const [index, width] of widths.entries()) {
            if (index > 0) await page.setViewportSize({ width, height: 844 });
            const cards = page.locator(".home-visual-card");
            await expect(cards).toHaveCount(4);
            const bounds = await cards.evaluateAll(elements => elements.map(element => {
                const rect = element.getBoundingClientRect();
                return { left: rect.left, right: rect.right, width: rect.width };
            }));
            expect(bounds.every(rect => rect.left >= 0 && rect.right <= width)).toBe(true);
            const documentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
            expect(documentWidth).toBeLessThanOrEqual(width);
        }
    });

});
