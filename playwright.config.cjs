const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  workers: 1,
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:4189",
    channel: process.env.CI ? undefined : "chrome",
    actionTimeout: 5000,
  },
  webServer: {
    command: "node scripts/serve.cjs",
    url: "http://127.0.0.1:4189",
    reuseExistingServer: !process.env.CI,
  },
});
