// The home page's "Carry on" link, inlined by scripts/build.mjs: the story
// you stopped part-way through, from what the player kept on this device.
{
  const a = document.getElementById("k-carry");
  try {
    const r = JSON.parse(localStorage.getItem("kathalu:resume") || "null");
    const ids = JSON.parse(document.getElementById("k-ids").textContent);
    if (r && ids.includes(r.id) && Date.now() - r.at < 30 * 864e5) {
      const at = Math.floor(r.t / 60) + ":" + String(Math.floor(r.t % 60)).padStart(2, "0");
      const img = document.createElement("img");
      img.src = `/${r.id}/card.webp`;
      img.alt = "";
      const words = document.createElement("span");
      const small = document.createElement("small");
      small.textContent = "Carry on where you stopped";
      const b = document.createElement("b");
      b.lang = "te";
      b.textContent = r.title;
      const em = document.createElement("em");
      em.textContent = `${r.titleEn} · from ${at}`;
      words.append(small, b, em);
      a.append(img, words);
      a.href = `/${r.id}/`;
      a.hidden = false;
    }
  } catch {
    /* nothing remembered */
  }
}
