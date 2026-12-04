const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "./tests/e2e/specs",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    // El runner de GitHub dispone de cuatro vCPU. La cobertura responsive
    // se comprueba mediante breakpoints explícitos dentro de cada motor.
    workers: process.env.CI ? 4 : undefined,
    reporter: [
        ["list"],
        ["html", {
            outputFolder: "playwright-report",
            open: "never"
        }]
    ],
    use: {
        baseURL: "http://127.0.0.1:4173/Libreta/",
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    },
    projects: [
        {
            name: "Firefox",
            testIgnore: ["**/*.webkit.spec.js"],
            use: { ...devices["Desktop Firefox"] }
        },
        {
            name: "Chromium",
            testIgnore: ["**/*.webkit.spec.js"],
            use: { ...devices["Desktop Chrome"] }
        },
        {
            name: "WebKit",
            // Solo WebKit usa las variantes que agrupan cargas equivalentes;
            // Chromium y Firefox mantienen exactamente sus archivos de prueba.
            testIgnore: [
                "**/code-blocks.spec.js",
                "**/facets.spec.js",
                "**/navigation.spec.js",
                "**/responsive.spec.js"
            ],
            use: { ...devices["Desktop Safari"] }
        }
    ],
    webServer: {
        command: "node tests/e2e/server.js",
        url: "http://127.0.0.1:4173/Libreta/",
        reuseExistingServer: !process.env.CI,
        timeout: 30_000
    }
});
