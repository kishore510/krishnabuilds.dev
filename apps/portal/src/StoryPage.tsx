import { apps, isOpen, SiteHeader } from "@krishnabuilds/ui";

import { Footer } from "./Footer";
import { Preview } from "./Preview";
import { type Block, type Story, sectionTitles } from "./stories";

function Paragraph({ block }: { block: Block }) {
  if (typeof block === "string") return <p>{block}</p>;
  return (
    <p className="todo">
      <strong>To do:</strong> {block.todo}
    </p>
  );
}

// The story page template: the same six sections for every app.
export function StoryPage({ story }: { story: Story }) {
  const app = apps.find((entry) => entry.name === story.app);
  return (
    <>
      <SiteHeader apps={apps} />
      <main className="page story">
        <p className="story__back">
          <a href="/">← All apps</a>
        </p>
        <header className="story__head">
          {story.draft && <p className="story__draft">Draft</p>}
          <div className="story__banner" data-app={story.slug}>
            <Preview name={story.app} />
          </div>
          <h1>The story of {story.app}</h1>
          <Paragraph block={story.intro} />
          <div className="hero__links">
            {app && isOpen(app) && (
              <a className="button button--primary" href={app.url}>
                <span aria-hidden="true">▶</span> Open {story.app}
              </a>
            )}
            {story.guide && (
              <a className="button" href={story.guide.url}>
                <span aria-hidden="true">?</span> {story.guide.label}
              </a>
            )}
          </div>
        </header>
        {(Object.keys(sectionTitles) as (keyof Story["sections"])[]).map(
          (key) => (
            <section key={key} className="story__section">
              <h2>{sectionTitles[key]}</h2>
              {story.sections[key].map((block, i) => (
                <Paragraph key={i} block={block} />
              ))}
            </section>
          ),
        )}
      </main>
      <Footer />
    </>
  );
}
