// The list of apps on krishnabuilds.dev. The single source for both the site
// header menu and the Portal's landing page cards.

export type AppGroup = "create" | "calculate" | "play" | "explore" | "tinker";

export type AppStatus = "live" | "beta" | "building" | "idea";

export type AppEntry = {
  name: string;
  blurb: string;
  url: string;
  group: AppGroup;
  status: AppStatus;
  stack: string[];
};

// Display order and headings for the landing page groups.
export const groups: { id: AppGroup; label: string }[] = [
  { id: "create", label: "Create" },
  { id: "calculate", label: "Calculate" },
  { id: "play", label: "Play" },
  { id: "explore", label: "Explore" },
  { id: "tinker", label: "Tinker" },
];

export const statusLabels: Record<AppStatus, string> = {
  live: "Live",
  beta: "Beta",
  building: "Building",
  idea: "Idea",
};

// Live and beta apps can be opened; building and idea are not reachable yet.
export function isOpen(app: AppEntry): boolean {
  return app.status === "live" || app.status === "beta";
}

export const apps: AppEntry[] = [
  {
    name: "Arcade",
    blurb: "Quick browser games to play in a spare minute.",
    url: "https://arcade.krishnabuilds.dev",
    group: "play",
    status: "live",
    stack: ["React", "TypeScript"],
  },
  {
    name: "Chalkline",
    blurb: "Architecture and whiteboard diagramming in the browser.",
    url: "https://chalkline.krishnabuilds.dev",
    group: "create",
    status: "live",
    stack: ["React", "TypeScript", "Cloudflare"],
  },
  {
    name: "Stickyard",
    blurb: "Collaborative sticky notes for working things out together.",
    url: "https://stickyard.krishnabuilds.dev",
    group: "create",
    status: "live",
    stack: ["React", "TypeScript", "Cloudflare", "Durable Objects"],
  },
  {
    name: "Sumyard",
    blurb: "Personal finance calculators for UK tax, pensions and mortgages.",
    url: "https://sumyard.krishnabuilds.dev",
    group: "calculate",
    status: "live",
    stack: ["React", "TypeScript", "Cloudflare"],
  },
  {
    name: "Story Maps",
    blurb: "Illustrated maps that follow a story across the land, one chapter at a time.",
    url: "https://story-maps.krishnabuilds.dev",
    group: "explore",
    status: "live",
    stack: ["HTML", "SVG", "Cloudflare"],
  },
  {
    name: "Blanketby",
    blurb: "Gentle animated bedtime stories for toddlers, with soft music and a calm voice.",
    url: "https://blanketby.krishnabuilds.dev",
    group: "explore",
    status: "live",
    stack: ["HTML", "SVG", "Web Audio", "Cloudflare"],
  },
  {
    name: "Kathalu",
    blurb: "Telugu village tales told aloud, with painted pictures that move.",
    url: "https://kathalu.krishnabuilds.dev",
    group: "explore",
    status: "live",
    stack: ["HTML", "Canvas", "Cloudflare"],
  },
  {
    name: "Swara Slide",
    blurb: "Play Indian instruments with your fingers. Swap a few minutes of scrolling for music of your own.",
    // Served by the portal itself. No trailing slash: vite.config.ts adds one.
    url: "https://krishnabuilds.dev/swara",
    group: "play",
    status: "live",
    stack: ["HTML", "Canvas", "Web Audio", "Cloudflare"],
  },
];
