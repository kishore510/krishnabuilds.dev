import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import { apps, isOpen } from "../../packages/ui/src/apps";
import { stories } from "./src/stories";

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

// WhatsApp and other link previews run no script, so a story with share details gets its own copy
// of the page (dist/stories/<slug>.html) with its own title, description and image.
function storyPages(): Plugin {
  return {
    name: "story-pages",
    enforce: "post",
    generateBundle(_options, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset") throw new Error("story-pages: no index.html");
      for (const { slug, app, share } of stories) {
        if (!share) continue;
        let html = String(index.source);
        const swap = (pattern: RegExp, value: string) => {
          if (!pattern.test(html)) throw new Error(`story-pages: ${pattern} is not in index.html`);
          html = html.replace(pattern, (_match, before: string, after: string) => before + esc(value) + after);
        };
        const url = `https://krishnabuilds.dev/stories/${slug}`;
        swap(/(<title>)[^<]*(<)/, `The story of ${app} · krishnabuilds`);
        swap(/(<meta\s+name="description"\s+content=")[^"]*(")/, share.description);
        swap(/(<link rel="canonical" href=")[^"]*(")/, url);
        swap(/(property="og:url" content=")[^"]*(")/, url);
        swap(/(property="og:title" content=")[^"]*(")/, share.title);
        swap(/(property="og:description" content=")[^"]*(")/, share.description);
        swap(/(property="og:image" content=")[^"]*(")/, `https://krishnabuilds.dev${share.image}`);
        swap(/(property="og:image:alt" content=")[^"]*(")/, share.title);
        this.emitFile({ type: "asset", fileName: `stories/${slug}.html`, source: html });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), plainAppLinks(), storyPages()],
});
