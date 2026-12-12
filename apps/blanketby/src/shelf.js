// The shelf on the home page, after core.js: the story played last goes
// first, marked "Last time", or "Carry on from scene N" if it was left part
// way through. Reads only "blanketby-last" from localStorage.

(function () {
  var shelf = document.getElementById("bb-shelf");
  if (!shelf) return;
  /** @type {string | null} */ var raw;
  try {
    raw = localStorage.getItem("blanketby-last");
  } catch {
    return;
  }
  var last = BlanketbyCore.readLast(raw);
  if (!last) return;
  var book = shelf.querySelector('[data-id="' + last.id + '"]');
  if (!book) return;
  var at = BlanketbyCore.resumeAt(last, last.id, Number(book.getAttribute("data-scenes")));
  var tag = /** @type {HTMLElement | null} */ (book.querySelector(".bb-book-tag"));
  if (tag) {
    tag.textContent = at > 0 ? "Carry on from scene " + (at + 1) : "Last time";
    tag.hidden = false;
  }
  shelf.insertBefore(book, shelf.firstChild);
})();
