const { test: base, expect } = require("@playwright/test");

// WebKit debe esperar a que el DOM y los scripts estén listos, no a imágenes,
// fuentes y otros recursos que no forman parte del estado funcional probado.
// Cada spec conserva sus esperas explícitas (árbol, iframe, controles, etc.).
const test = base.extend({
    fastDocumentNavigation: [async ({ page }, use) => {
        const originalGoto = page.goto.bind(page);
        const originalReload = page.reload.bind(page);

        page.goto = (url, options = {}) => originalGoto(url, {
            ...options,
            waitUntil: options.waitUntil || "domcontentloaded"
        });
        page.reload = (options = {}) => originalReload({
            ...options,
            waitUntil: options.waitUntil || "domcontentloaded"
        });

        await use();
    }, { auto: true }]
});

module.exports = { test, expect };
