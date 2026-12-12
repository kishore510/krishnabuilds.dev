import shared from "@krishnabuilds/config/eslint";
import { defineConfig } from "eslint/config";

const browser = {
  Audio: "readonly",
  AudioContext: "readonly",
  cancelAnimationFrame: "readonly",
  clearInterval: "readonly",
  clearTimeout: "readonly",
  document: "readonly",
  localStorage: "readonly",
  location: "readonly",
  matchMedia: "readonly",
  performance: "readonly",
  requestAnimationFrame: "readonly",
  setInterval: "readonly",
  setTimeout: "readonly",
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
    // Defined by core.js and music.js, which come first in the page.
    files: ["src/player.js", "src/shelf.js"],
    languageOptions: { globals: { BlanketbyCore: "readonly", BlanketbyMusic: "readonly" } },
  },
  {
    files: ["scripts/**/*.mjs", "test/**/*.js"],
    languageOptions: { globals: { console: "readonly", fetch: "readonly", process: "readonly", URL: "readonly" } },
  },
);
