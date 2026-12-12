import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import { apps, isOpen } from "../../packages/ui/src/apps";

const esc = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// The page is drawn by React, so a crawler that runs no script would find no
// links out to the apps. This writes a plain list of them into #root at build
// time; React replaces it as soon as it renders.
function plainAppLinks(): Plugin {
  return {
    name: "plain-app-links",
    transformIndexHtml(html) {
      const items = apps
        .filter(isOpen)
        .map((app) => `<li><a href="${app.url}/">${esc(app.name)}</a>: ${esc(app.blurb)}</li>`)
        .join("");
      const body = `<main><h1>krishnabuilds</h1><p>Small web apps, games and experiments, built in the open.</p><ul>${items}</ul></main>`;
      return html.replace('<div id="root"></div>', `<div id="root">${body}</div>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), plainAppLinks()],
});
