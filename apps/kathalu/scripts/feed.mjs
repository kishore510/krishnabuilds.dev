// @ts-check
// The podcast feed, dist/feed.xml: every story's narration as an episode,
// newest first, so a podcast app brings each new story when it comes out.
// Plain RSS 2.0 with the iTunes tags Apple and Spotify read.

export const COVER = 1400;

/** Text that is safe in XML. @param {string} text */
const x = (text) => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/** "1:40", "12:05", "1:02:03": the iTunes duration. @param {number} seconds */
export function duration(seconds) {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** An RFC 822 date at noon UTC, as RSS wants. @param {string} date YYYY-MM-DD */
export const rssDate = (date) => new Date(`${date}T12:00:00Z`).toUTCString();

/**
 * @param {import("./story.mjs").Story[]} stories newest first
 * @param {{ origin: string, title: string, description: string, bytes: (story: import("./story.mjs").Story) => number, email?: string }} opts
 */
export function feedXml(stories, opts) {
  const { origin } = opts;
  const items = stories.map((s) => {
    const url = `${origin}/${s.id}/`;
    return `<item>
<title>${x(`${s.title} · ${s.titleEn}`)}</title>
<description>${x(s.description)}</description>
<link>${x(url)}</link>
<guid isPermaLink="true">${x(url)}</guid>
<pubDate>${rssDate(s.published)}</pubDate>
<enclosure url="${x(`${origin}/${s.id}/${s.narration.file}`)}" length="${opts.bytes(s)}" type="audio/mpeg"/>
<itunes:duration>${duration(s.narration.seconds)}</itunes:duration>
<itunes:episode>${s.number}</itunes:episode>
<itunes:episodeType>full</itunes:episodeType>
<itunes:explicit>false</itunes:explicit>
</item>`;
  });
  const owner = opts.email ? `\n<itunes:owner><itunes:name>Kathalu</itunes:name><itunes:email>${x(opts.email)}</itunes:email></itunes:owner>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${x(opts.title)}</title>
<link>${x(`${origin}/`)}</link>
<atom:link href="${x(`${origin}/feed.xml`)}" rel="self" type="application/rss+xml"/>
<description>${x(opts.description)}</description>
<language>te</language>
${stories[0] ? `<lastBuildDate>${rssDate(stories[0].published)}</lastBuildDate>\n` : ""}<itunes:author>Kathalu</itunes:author>${owner}
<itunes:image href="${x(`${origin}/podcast.jpg`)}"/>
<itunes:category text="Kids &amp; Family"><itunes:category text="Stories for Kids"/></itunes:category>
<itunes:explicit>false</itunes:explicit>
<itunes:type>episodic</itunes:type>
${items.join("\n")}
</channel>
</rss>
`;
}
