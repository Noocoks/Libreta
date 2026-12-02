const { test, expect } = require("@playwright/test");
const { expectTreeReady } = require("../helpers/tree");

async function openIndex(page) {
    const toggle = page.locator("#tree_panel_toggle_btn");
    await expect(toggle).toBeVisible();
    if (await toggle.getAttribute("aria-expanded") !== "true") {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
}

async function closeIndex(page) {
    const toggle = page.locator("#tree_panel_toggle_btn");
    if (await toggle.getAttribute("aria-expanded") === "true") {
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
    }
}


test.describe("Navegación principal", () => {
    test("la portada permite acceder a la wiki y cargar el árbol", async ({ page }) => {
        await page.goto("index.html");

        await expect(page).toHaveTitle(/Libreta/);
        await page.getByRole("link", { name: /Explorar Libreta/ }).click();

        await expect(page).toHaveURL(/\/Libreta\/wiki\.html$/);
        await expectTreeReady(page);
        await expect(page.locator("#page_frame")).toBeVisible();
    });

    test("el iframe abre un panel inicial útil y permite retomar páginas", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("#home-title")).toHaveText("Libreta.");
        await expect(content.locator(".home-panel-card")).toHaveCount(4);
        await expect(content.locator("#auto-breadcrumb")).toHaveCount(0);

        await content.getByRole("button", { name: /Biblioteca/ }).click();
        await expect(page).toHaveURL(/#subpags\/software\/index\.html$/);
        await expect(content.locator("h1").first()).toHaveText("Biblioteca de aplicaciones");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Libreta");

        await content.locator("#auto-breadcrumb a").first().click();
        await expect(content.locator("#home-title")).toHaveText("Libreta.");
        await expect(content.locator("#home-recent-list")).toContainText("Biblioteca de aplicaciones");
    });

    test("el panel inicial también permite navegar cuando se abre como página independiente", async ({ page }) => {
        await page.goto("subpags/inicio.html");
        await expect(page.locator("#home-title")).toHaveText("Libreta.");
        await page.getByRole("button", { name: /Ciberseguridad/ }).click();
        await expect(page).toHaveURL(/\/subpags\/ciberseguridad\/index\.html$/);
        await expect(page.locator("h1").first()).toHaveText("Pentesting");
    });

    test("una URL directa de ficha resuelve una única ruta y sitúa el logo junto al título", async ({ page }) => {
        await page.goto("wiki.html#subpags/software/apps/blender.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator(".application-detail-hero h1")).toHaveText("Blender");
        await expect(content.locator("main.application-detail > #auto-breadcrumb")).toHaveCount(1);
        await expect(content.locator(".application-breadcrumb")).toHaveCount(0);
        await expect(content.locator(".application-detail-hero h1 .application-detail-logo")).toBeVisible();
        await expect(content.locator("#auto-breadcrumb")).toContainText("Libreta");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Biblioteca");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Diseño, ilustración y creación visual");
        await expect(content.locator("#auto-breadcrumb")).not.toContainText("Catálogo de aplicaciones");
    });

    test("una ficha abierta directamente fuera del iframe conserva la misma ruta", async ({ page }) => {
        await page.goto("subpags/software/apps/blender.html");
        await expect(page.locator("main.application-detail > #auto-breadcrumb")).toContainText("Libreta");
        await expect(page.locator("#auto-breadcrumb")).toContainText("Biblioteca");
        await expect(page.locator("#auto-breadcrumb")).toContainText("Diseño, ilustración y creación visual");
        await expect(page.locator(".application-breadcrumb")).toHaveCount(0);
        await page.locator("#auto-breadcrumb a").first().click();
        await expect(page).toHaveURL(/\/subpags\/inicio\.html$/);
        await expect(page.locator("#home-title")).toHaveText("Libreta.");
    });

    test("el diccionario utiliza la misma jerarquía de breadcrumbs", async ({ page }) => {
        await page.goto("wiki.html#subpags/diccionario/api/index.html");
        await expectTreeReady(page);
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText("API");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Libreta");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Diccionario");
        await expect(content.locator("#auto-breadcrumb")).toContainText("API");
    });

    test("las variantes de árbol muestran iconos propios para los tres sistemas de Modding", async ({ page }) => {
        await page.goto("wiki.html");
        await expectTreeReady(page);
        const trigger = page.locator("#facet-trigger");
        await trigger.click();
        await page.locator('#facet-menu [data-facet="modding"]').click();
        const icons = await page.locator("body").evaluate(() => {
            const read = (root, selector) => {
                const item = document.querySelector(root + " " + selector);
                return item ? getComputedStyle(item.querySelector(":scope > a"), "::before") : null;
            };
            const library = read("#library_tree_root", 'li[data-cat="software"]');
            const modding = read("#modding_tree_root", 'li[data-cat="modding"]');
            const values = {
                library: library && library.content,
                modding: modding && modding.content,
                windows: "", linux: "", android: ""
            };
            ["windows", "linux", "android"].forEach((name) => {
                const item = document.querySelector('#modding_tree_root li[data-cat="modding-' + name + '"]');
                values[name] = item ? getComputedStyle(item.querySelector(":scope > a"), "::before").backgroundImage : "";
            });
            return values;
        });
        expect(icons.library).toContain("📚");
        expect(icons.modding).toContain("🥷");
        expect(icons.windows).toContain("win.svg");
        expect(icons.linux).toContain("lnx.svg");
        expect(icons.android).toContain("andr.svg");
    });

    test("el árbol navega a una página y genera sus migas de pan", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);

        // La primera sección del JSON es Pentesting; el enlace lleva un emoji decorativo.
        const cyberSecurity = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(cyberSecurity.locator(":scope > a")).toContainText("Pentesting");
        await cyberSecurity.locator(":scope > button").click();

        await page.getByRole("link", {
            name: /Ataques de fuerza bruta/
        }).click();

        const bruteForce = page.getByRole("link", {
            name: /Ataques de fuerza bruta/
        }).locator("xpath=..");

        await bruteForce.locator(":scope > button").click();
        await page.getByRole("link", { name: /Hydra/ }).click();

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toHaveText("Hydra");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Pentesting");
        await expect(content.locator("#auto-breadcrumb")).toContainText("Hydra");
    });
});


test("iframe sandbox isolates documentation without allow-same-origin", async ({ page }) => {
 await page.goto("wiki.html");
        await openIndex(page); await openIndex(page); const frame=page.locator("#page_frame");
 const sandboxPermissions = await frame.getAttribute("sandbox");
 await expect(sandboxPermissions.split(/\s+/).sort()).toEqual([
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-scripts"
 ]);
 expect(sandboxPermissions).not.toContain("allow-same-origin");
 await expect(frame).toHaveAttribute("referrerpolicy","same-origin");
 const cyberSecurity=page.locator('#tree_root > li[data-cat="ciberseguridad"]');
 await cyberSecurity.locator(":scope > button").click();
 await page.getByRole("link",{name:/Ataques de fuerza bruta/}).click();
 const content=page.frameLocator("#page_frame");
 await expect(content.locator("h1").first()).toHaveText("Ataques de fuerza bruta");
 await expect(content.locator("#auto-breadcrumb")).toContainText("Pentesting");
 const isolation=await content.locator("body").evaluate(() => {
  let parentAccess;
  try { void window.parent.document; parentAccess="accessible"; }
  catch (error) { parentAccess=error.name; }
  return parentAccess;
 });
 // Firefox may report the URL origin here; the security boundary is proved by denied DOM access.
 expect(isolation).toBe("SecurityError");
});

test.describe("Validación de mensajes del iframe", () => {
    test("rechaza índices de navegación inválidos y mensajes desconocidos", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);
        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();

        const before = await iframe.getAttribute("src");
        const frame = page.frameLocator("#page_frame");
        await frame.locator("body").evaluate(() => {
            const invalidMessages = [
                { type: "navigate", pathIndex: -1 },
                { type: "navigate", pathIndex: 999999 },
                { type: "navigate", pathIndex: 1.5 },
                { type: "navigate", pathIndex: "0" },
                { type: "navigate", pathIndex: null },
                { type: "navigate", path: "https://attacker.invalid/" },
                { type: "navigate-path", path: "https://attacker.invalid/" },
                { type: "navigate-path", path: "../wiki.html" },
                { type: "navigate-path", path: "subpags/not-registered/index.html" },
                { type: "unknown-command", pathIndex: 0 }
            ];
            invalidMessages.forEach((message) => window.parent.postMessage(message, "*"));
        });
        await page.waitForTimeout(150);
        await expect(iframe).toHaveAttribute("src", before);
    });

    test("ignora mensajes falsificados desde la ventana principal", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        const before = await iframe.getAttribute("src");

        await page.evaluate(() => {
            window.dispatchEvent(new MessageEvent("message", {
                data: { type: "navigate", pathIndex: 0 },
                origin: "null"
            }));
        });
        await page.waitForTimeout(100);
        await expect(iframe).toHaveAttribute("src", before);
    });
});

test.describe("Enlaces del contenido", () => {
    test("redirige enlaces internos permitidos a través del router", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        await closeIndex(page);
        await content.getByRole("link", { name: /Explorar OSINT/ }).click();

        await expect(content.locator("h1").first()).toHaveText("OSINT (Open Source Intelligence)");
        await expect(page).toHaveURL(/#subpags\/ciberseguridad\/osint\/index\.html$/);
    });

    test("abre enlaces HTTP(S) externos en una pestaña nueva y conserva la wiki", async ({ page, context }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await expect(firstSection).toBeVisible();
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);

        const iframe = page.locator("#page_frame");
        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        const originalSrc = await iframe.getAttribute("src");
        const originalUrl = page.url();

        await context.route("https://example.org/**", (route) => route.fulfill({
            status: 200,
            contentType: "text/html",
            body: "<h1>External destination</h1>"
        }));

        await content.locator("body").evaluate((body) => {
            const link = document.createElement("a");
            link.id = "external-link-security-test";
            link.href = "https://example.org/";
            link.target = "_self";
            link.textContent = "External security test";
            body.appendChild(link);
        });

        const popupPromise = context.waitForEvent("page");
        await content.locator("#external-link-security-test").click();
        const popup = await popupPromise;
        await expect(popup).toHaveURL("https://example.org/");
        await expect(popup.locator("h1")).toHaveText("External destination");

        await expect(iframe).toHaveAttribute("src", originalSrc);
        await expect(page).toHaveURL(originalUrl);
        await expect(content.locator("#external-link-security-test")).toHaveAttribute("target", "_blank");
        await expect(content.locator("#external-link-security-test")).toHaveAttribute("rel", /noopener/);
        await expect(content.locator("#external-link-security-test")).toHaveAttribute("rel", /noreferrer/);
    });

    test("no altera la navegación de enlaces internos ni los enlaces de anclaje", async ({ page }) => {
        await page.goto("wiki.html");
        await openIndex(page);
        const firstSection = page.locator('#tree_root > li[data-cat="ciberseguridad"]');
        await firstSection.locator(":scope > a").click();
        await closeIndex(page);

        const content = page.frameLocator("#page_frame");
        await expect(content.locator("h1").first()).toBeVisible();
        const internalLink = content.locator('a[href*="osint/index.html"]').first();
        await expect(internalLink).not.toHaveAttribute("target", "_blank");
        const anchor = content.locator('a[href^="#"]').first();
        if (await anchor.count()) {
            await expect(anchor).not.toHaveAttribute("target", "_blank");
        }
    });
});
