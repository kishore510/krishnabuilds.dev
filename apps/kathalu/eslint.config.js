import shared from "@krishnabuilds/config/eslint";
import { defineConfig } from "eslint/config";

const browser = {
  document: "readonly",
  Infinity: "readonly",
  isFinite: "readonly",
  matchMedia: "readonly",
  performance: "readonly",
  requestAnimationFrame: "readonly",
  ResizeObserver: "readonly",
  window: "readonly",
};

export default defineConfig(
  shared,
  {
    // Inlined into pages as classic <script>s.
    files: ["src/**/*.js"],
    languageOptions: { sourceType: "script", globals: browser },
  },
  {
    files: ["scripts/**/*.mjs", "test/**/*.js"],
    languageOptions: { globals: { console: "readonly", process: "readonly", URL: "readonly" } },
  },
);
