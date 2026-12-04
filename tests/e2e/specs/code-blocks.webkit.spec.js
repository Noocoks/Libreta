const { test, expect } = require("@playwright/test");

async function openCodeDocument(page) {
    await page.goto("subpags/ciberseguridad/adfb/hydra/index.html");
    await expect(page.locator(".page")).toBeVisible();
    await expect(page.locator(".page .code-block-toolbar").first()).toBeVisible();
}

test.describe("Bloques de código avanzados (WebKit optimizado)", () => {
    test("conserva todos los comportamientos de los bloques de código", async ({ page }) => {
        test.setTimeout(90_000);
        await openCodeDocument(page);
        await test.step("adapta bloques pre existentes aunque no tengan un elemento code", async () => {
            const firstPre = page.locator(".page pre").first();
                    await expect(firstPre.locator(":scope > code")).toHaveCount(1);
                    await expect(firstPre.locator("code")).not.toBeEmpty();
                    await expect(firstPre.locator("code .code-line")).not.toHaveCount(0);
                    await expect(firstPre.locator("code .code-token-keyword")).toHaveCount(0);
                    await expect(page.locator(".code-block-copy").first()).toHaveText("Copiar");
        });

        await test.step("infiere el lenguaje, resalta sintaxis y copia el texto original sin controles", async () => {
            const source = 'const value = "<img src=x onerror=alert(1)>";\nreturn value;\n';
                    await page.locator(".page").evaluate((pageElement, text) => {
                        const pre = document.createElement("pre");
                        const code = document.createElement("code");
                        code.className = "language-javascript";
                        code.textContent = text;
                        pre.appendChild(code);
                        pageElement.appendChild(pre);
                        Object.defineProperty(navigator, "clipboard", {
                            configurable: true,
                            value: {
                                writeText: async (value) => { window.__libretaCopiedCode = value; }
                            }
                        });
                        window.initCodeBlocks();
                    }, source);
            
                    const block = page.locator(".page .code-block-shell").last();
                    const toolbar = page.locator(".page .code-block-toolbar").last();
                    await expect(toolbar.locator(".code-block-language")).toHaveText("JavaScript");
                    await expect(block.locator(".code-token-keyword").first()).toHaveText("const");
                    await expect(block.locator(".code-token-string")).toContainText("<img");
                    await expect(block.locator("img, script")).toHaveCount(0);
            
                    const toggle = toolbar.locator(".code-block-lines-toggle");
                    await toggle.click();
                    await expect(toggle).toHaveAttribute("aria-pressed", "true");
                    await expect(block.locator(".code-block-line-gutter li")).toHaveCount(2);
            
                    await toolbar.locator(".code-block-copy").click();
                    await expect.poll(() => page.evaluate(() => window.__libretaCopiedCode)).toBe(source);
                    await expect(toolbar.locator(".code-block-copy")).toHaveText("Copiado");
        });

        await test.step("alinea cada número con su línea real de código, incluidos los saltos vacíos", async () => {
            const source = [
                        "const first = 1;",
                        "",
                        "    const indented = 2;",
                        "return first + indented;"
                    ].join("\n");
            
                    await page.locator(".page").evaluate((pageElement, text) => {
                        const pre = document.createElement("pre");
                        const code = document.createElement("code");
                        code.className = "language-javascript";
                        code.textContent = text;
                        pre.appendChild(code);
                        pageElement.appendChild(pre);
                        window.initCodeBlocks();
                    }, source);
            
                    const block = page.locator(".page .code-block-shell").last();
                    const toolbar = page.locator(".page .code-block-toolbar").last();
                    await toolbar.locator(".code-block-lines-toggle").click();
            
                    const alignment = await block.evaluate(shell => {
                        const gutter = shell.querySelector(".code-block-line-gutter");
                        const pre = shell.querySelector("pre");
                        const code = pre.querySelector(":scope > code");
                        const numbers = Array.from(gutter.children);
                        const lines = Array.from(code.querySelectorAll(":scope > .code-line"));
            
                        return {
                            numberCount: numbers.length,
                            lineCount: lines.length,
                            codeMarginBlock: getComputedStyle(pre).marginBlock,
                            rows: numbers.map((number, index) => {
                                const numberRect = number.getBoundingClientRect();
                                const lineRect = lines[index].getBoundingClientRect();
                                return {
                                    topDifference: Math.abs(numberRect.top - lineRect.top),
                                    heightDifference: Math.abs(numberRect.height - lineRect.height)
                                };
                            })
                        };
                    });
            
                    expect(alignment.numberCount).toBe(4);
                    expect(alignment.lineCount).toBe(4);
                    expect(alignment.codeMarginBlock).toBe("0px");
                    const whitespace = await block.locator("pre > code").evaluate(code => ({
                        code: getComputedStyle(code).whiteSpace,
                        line: getComputedStyle(code.querySelector(".code-line")).whiteSpace
                    }));
                    expect(whitespace.code).toBe("normal");
                    expect(whitespace.line).toBe("pre");
                    const gutterStyle = await block.locator(".code-block-line-gutter").evaluate(element => ({
                        listStyle: getComputedStyle(element).listStyleType,
                        itemListStyle: getComputedStyle(element.firstElementChild).listStyleType
                    }));
                    expect(gutterStyle.listStyle).toBe("none");
                    expect(gutterStyle.itemListStyle).toBe("none");
                    for (const row of alignment.rows) {
                        expect(row.topDifference).toBeLessThanOrEqual(1);
                        expect(row.heightDifference).toBeLessThanOrEqual(1);
                    }
        });

        await test.step("pliega bloques largos y permite desplegarlos con teclado o ratón", async () => {
            await page.locator(".page").evaluate(() => {
                        const pre = document.createElement("pre");
                        const code = document.createElement("code");
                        code.className = "language-python";
                        code.textContent = Array.from({ length: 20 }, (_, index) => "print(" + index + ")").join("\n");
                        pre.appendChild(code);
                        document.querySelector(".page").appendChild(pre);
                        window.initCodeBlocks();
                    });
            
                    const fold = page.locator(".page .code-block-fold").last();
                    await expect(fold).toBeAttached();
                    await expect(fold).not.toHaveAttribute("open", "");
                    await expect(fold.locator("summary")).toContainText("Python");
                    await expect(fold.locator("summary")).toContainText("20 líneas");
                    await fold.locator("summary").focus();
                    await page.keyboard.press("Enter");
                    await expect(fold).toHaveAttribute("open", "");
                    await expect(fold.locator(".code-line")).toHaveCount(20);
                    await expect(fold.locator(".code-block-lines-toggle")).toBeVisible();
        });

        await test.step("usa el fallback de portapapeles cuando la API moderna falla", async () => {
            const source = "echo 'fallback seguro'";
                    await page.locator(".page").evaluate((pageElement, text) => {
                        const pre = document.createElement("pre");
                        const code = document.createElement("code");
                        code.className = "language-bash";
                        code.textContent = text;
                        pre.appendChild(code);
                        pageElement.appendChild(pre);
            
                        Object.defineProperty(navigator, "clipboard", {
                            configurable: true,
                            value: { writeText: () => Promise.reject(new Error("clipboard denied")) }
                        });
                        document.execCommand = (command) => {
                            if (command !== "copy") return false;
                            const fallback = document.querySelector("textarea.code-copy-fallback");
                            window.__libretaFallbackWasTextarea = Boolean(fallback && fallback.tagName === "TEXTAREA");
                            window.__libretaFallbackCopied = fallback ? fallback.value : null;
                            return true;
                        };
                        window.initCodeBlocks();
                    }, source);
            
                    const toolbar = page.locator(".page .code-block-toolbar").last();
                    await toolbar.locator(".code-block-copy").click();
                    await expect.poll(() => page.evaluate(() => window.__libretaFallbackWasTextarea)).toBe(true);
                    await expect.poll(() => page.evaluate(() => window.__libretaFallbackCopied)).toBe(source);
                    await expect(toolbar.locator(".code-block-copy")).toHaveText("Copiado");
                    await expect(page.locator(".code-copy-fallback")).toHaveCount(0);
        });

        await test.step("mantiene controles utilizables en móvil y no añade scripts ni estilos inline", async () => {
            await page.setViewportSize({ width: 390, height: 844 });
                    await page.reload();
                    await expect(page.locator(".page")).toBeVisible();
                    await expect(page.locator(".page .code-block-toolbar").first()).toBeVisible();
                    await openCodeDocument(page);
            
                    const toolbar = page.locator(".page .code-block-toolbar").first();
                    await expect(toolbar.locator("button")).toHaveCount(2);
                    const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute("content");
                    expect(policy).toContain("script-src-attr 'none'");
                    expect(policy).toContain("style-src-attr 'none'");
                    await expect(page.locator(".page [style]")).toHaveCount(0);
        });

        await test.step("impide seleccionar el texto de la página y mantiene íntegro el botón de líneas en escritorio", async () => {
            await page.setViewportSize({ width: 1366, height: 900 });
                    await page.reload();
                    await expect(page.locator(".page")).toBeVisible();
                    await expect(page.locator(".page .code-block-toolbar").first()).toBeVisible();
                    await openCodeDocument(page);
            
                    const selection = await page.locator(".page").evaluate(root => {
                        const paragraph = root.querySelector("p");
                        const pre = root.querySelector(".code-block-shell pre");
                        const code = root.querySelector(".code-block-shell code");
                        const editable = document.createElement("textarea");
                        editable.value = "texto editable";
                        root.appendChild(editable);
                        const result = {
                            paragraph: getComputedStyle(paragraph).userSelect,
                            pre: getComputedStyle(pre).userSelect,
                            code: getComputedStyle(code).userSelect,
                            editable: getComputedStyle(editable).userSelect
                        };
                        editable.remove();
                        return result;
                    });
            
                    expect(selection.paragraph).toBe("none");
                    expect(selection.pre).toBe("none");
                    expect(selection.code).toBe("none");
                    expect(selection.editable).toBe("text");
            
                    const toolbar = page.locator(".page .code-block-toolbar").first();
                    const lineButton = toolbar.locator(".code-block-lines-toggle");
                    const copyButton = toolbar.locator(".code-block-copy");
                    const layout = await toolbar.evaluate(element => {
                        const line = element.querySelector(".code-block-lines-toggle").getBoundingClientRect();
                        const copy = element.querySelector(".code-block-copy").getBoundingClientRect();
                        const actions = element.querySelector(".code-block-actions").getBoundingClientRect();
                        return {
                            lineInsideActions: line.left >= actions.left && line.right <= actions.right,
                            copyInsideActions: copy.left >= actions.left && copy.right <= actions.right,
                            buttonsDoNotOverlap: line.right <= copy.left,
                            lineWidth: line.width,
                            lineScrollWidth: element.querySelector(".code-block-lines-toggle").scrollWidth,
                            lineClientWidth: element.querySelector(".code-block-lines-toggle").clientWidth
                        };
                    });
            
                    await expect(lineButton).toBeVisible();
                    await expect(copyButton).toBeVisible();
                    expect(layout.lineInsideActions).toBe(true);
                    expect(layout.copyInsideActions).toBe(true);
                    expect(layout.buttonsDoNotOverlap).toBe(true);
                    expect(layout.lineWidth).toBeGreaterThan(0);
                    expect(layout.lineScrollWidth).toBeLessThanOrEqual(layout.lineClientWidth);
        });
    });
});
