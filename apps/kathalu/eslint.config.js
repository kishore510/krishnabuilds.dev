import shared from "@krishnabuilds/config/eslint";
import { defineConfig } from "eslint/config";

const browser = {
  AbortController: "readonly",
  addEventListener: "readonly",
  cancelAnimationFrame: "readonly",
  clearInterval: "readonly",
  document: "readonly",
  DOMParser: "readonly",
  fetch: "readonly",
  history: "readonly",
  localStorage: "readonly",
  location: "readonly",
  MediaMetadata: "readonly",
  navigator: "readonly",
  setInterval: "readonly",
  URL: "readonly",
  URLSearchParams: "readonly",
  Option: "readonly",
  setTimeout: "readonly",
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
    // The Worker: an ES module run by Cloudflare.
    files: ["worker/**/*.js"],
    languageOptions: { globals: { Request: "readonly", Response: "readonly", URL: "readonly" } },
  },
  {
    files: ["scripts/**/*.mjs", "tools/**/*.mjs", "test/**/*.js"],
    languageOptions: { globals: { console: "readonly", process: "readonly", URL: "readonly", fetch: "readonly", FormData: "readonly", Blob: "readonly", Buffer: "readonly", Request: "readonly", Response: "readonly" } },
  },
);
