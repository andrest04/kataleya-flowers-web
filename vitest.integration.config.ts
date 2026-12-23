import { defineConfig, mergeConfig } from "vitest/config";

import baseConfig from "./vitest.config";

export default mergeConfig(
  { ...baseConfig, test: { ...baseConfig.test, include: [] } },
  defineConfig({
    test: {
      include: ["src/**/*.integration.ts"],
      testTimeout: 30_000,
      hookTimeout: 30_000,
    },
  }),
);
