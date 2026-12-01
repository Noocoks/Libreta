const { defineConfig, devices } = require("@playwright/test");

module.exports = defineConfig({
    testDir: "./tests/e2e/specs",
    fullyParallel: true,
    forbidOnly: Boolean(process.env.CI),
    retries: process.env.CI ? 1 : 0,
    // El runner de GitHub dispone de cuatro vCPU; repartir los seis proyectos
    // en un único job evita reinstalar tres veces Node y los navegadores.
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
            name: "Firefox Desktop",
            use: {
                ...devices["Desktop Firefox"]
            }
        },
        {
            name: "Firefox Responsive",
            use: {
                ...devices["Desktop Firefox"],
                viewport: { width: 390, height: 844 }
            }
        },
        {
            name: "Chromium Desktop",
            use: { ...devices["Desktop Chrome"] }
        },
        {
            name: "Chromium Responsive",
            use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } }
        },
        {
            name: "WebKit Desktop",
            use: { ...devices["Desktop Safari"] }
        },
        {
            name: "WebKit Responsive",
            use: { ...devices["Desktop Safari"], viewport: { width: 390, height: 844 } }
        }
    ],
    webServer: {
        command: "node tests/e2e/server.js",
        url: "http://127.0.0.1:4173/Libreta/",
        reuseExistingServer: !process.env.CI,
        timeout: 30_000
    }
});
