// Listen counts, inlined by scripts/build.mjs into every page with story
// cards or a player; the API is worker/index.js. Any element with
// data-listens="<story id>" shows that story's count once it reaches SHOW
// (from the first listen; raise it to hide small counts). The player calls count() on the first
// play of a story and fill() after "Then another" swaps a page in. If the
// API can't be reached (a local preview, an outage) nothing is shown.
// get() gives the counts ({ id: n }), or null if they couldn't be fetched;
// the All stories page sorts by them.
{
  const SHOW = 1;
  let counts = null;
  const words = (n) => `${n.toLocaleString("en-GB")} ${n === 1 ? "listen" : "listens"}`;
  function fill(root = document) {
    if (!counts) return;
    for (const el of root.querySelectorAll("[data-listens]")) {
      const n = counts[el.dataset.listens] || 0;
      el.textContent = n >= SHOW ? words(n) : "";
      el.hidden = n < SHOW;
    }
  }
  const ready = fetch("/api/listens")
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      counts = data && typeof data === "object" ? data : null;
      fill();
    })
    .catch(() => {});
  window.kathaluListens = {
    fill: (root) => ready.then(() => fill(root)),
    get: () => ready.then(() => counts),
    count(id) {
      fetch(`/api/listen/${id}`, { method: "POST", keepalive: true })
        .then((res) => (res.ok ? res.json() : null))
        .then((r) => {
          if (r && counts) {
            counts[id] = r.count;
            fill();
          }
        })
        .catch(() => {});
    },
  };
}
