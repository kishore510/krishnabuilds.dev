// The All stories page's sort, filters and search, inlined by
// scripts/build.mjs after `fold` and `pick` from scripts/search.mjs. Every
// card is already on the page, newest first, so without this (or if
// /search.json can't be fetched) the page is simply the whole list. The
// choices are kept in the address (?q=…&theme=…), so a filtered list can be
// shared or come back to; nothing is sent anywhere. "Most popular" (most listens first) is
// offered only once the listen counts (src/listens.js) have arrived.
/* global fold, pick */
{
  const form = document.getElementById("k-find");
  const list = document.getElementById("k-all");
  const count = document.getElementById("k-count");
  const none = document.getElementById("k-none");
  const cards = new Map([...list.children].map((li) => [li.dataset.id, li]));
  const fields = ["q", "sort", "theme", "series", "len"];

  function want() {
    const w = {};
    for (const f of fields) if (form.elements[f].value) w[f] = form.elements[f].value.trim();
    return w;
  }

  function show(index) {
    const w = want();
    const found = pick(index, w, fold);
    for (const li of cards.values()) li.hidden = true;
    for (const e of found) {
      const li = cards.get(e.id);
      if (!li) continue;
      li.hidden = false;
      list.append(li);
    }
    const all = index.length;
    count.textContent = found.length === all ? `${all} stories` : `${found.length} of ${all} stories`;
    none.hidden = found.length > 0;
    const url = new URL(location.href);
    url.search = "";
    for (const [k, v] of Object.entries(w)) url.searchParams.set(k, v);
    history.replaceState(history.state, "", url);
  }

  const counts = window.kathaluListens.get().catch(() => null);
  fetch("/search.json")
    .then((res) => (res.ok ? res.json() : Promise.reject()))
    .then((index) => counts.then((heard) => [index, heard]))
    .then(([index, heard]) => {
      if (heard) {
        for (const e of index) e.listens = heard[e.id] || 0;
        form.elements.sort.add(new Option("Most popular", "listens"), 1);
      }
      const params = new URLSearchParams(location.search);
      for (const f of fields) {
        const v = params.get(f);
        const el = form.elements[f];
        if (v && (el.tagName !== "SELECT" || [...el.options].some((o) => o.value === v))) el.value = v;
      }
      form.hidden = false;
      form.addEventListener("input", () => show(index));
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        form.elements.q.blur();
      });
      form.addEventListener("reset", () => setTimeout(() => show(index)));
      document.getElementById("k-clear").addEventListener("click", () => {
        form.reset();
        show(index);
        form.elements.q.focus();
      });
      show(index);
      // The home page's search button comes here with ?search.
      if (params.has("search")) form.elements.q.focus();
    })
    .catch(() => {
      /* the full list stays as it is */
    });
}
