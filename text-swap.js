// Your own wording from the dev editor (Text tab). A new line in your words makes a new line; empty words remove that line. theme.js holds the list: window.EMBER_LOOK.text = { "words in the app": "your words" }.
// Wherever a piece of text in the app reads exactly like one on the list, it shows your words instead. Text made from car data
// (names, numbers) only changes where it is exactly the same. Nothing runs when the list is empty.
(function () {
  const clean = s => String(s).replace(/\s+/g, " ").trim();
  const seen = new WeakMap();            // text piece -> { orig: what the app wrote, shown: what is on screen now }
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|NOSCRIPT)$/;
  let map = {}, keys = 0, watching = null;
  const origOf = n => { const s = seen.get(n); return s && s.shown === n.nodeValue ? s.orig : n.nodeValue; };
  const mine = new WeakSet();      // line breaks and lines this file added (your words with more than one line)
  const unextra = st => { (st && st.extra || []).forEach(x => x.remove()); if (st && st.br) { st.br.style.display = ""; } };
  function fix(n) {
    if (mine.has(n)) return;
    const p = n.parentNode; if (!p || SKIP.test(p.nodeName) || (p.closest && p.closest("[id^=__ed]"))) return;
    const old = seen.get(n), orig = origOf(n), k = clean(orig), to = keys && Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null;
    if (to == null) { if (old && old.shown === n.nodeValue && n.nodeValue !== orig) n.nodeValue = orig; unextra(old); seen.delete(n); return; }
    unextra(old);
    const lead = orig.match(/^\s*/)[0], tail = orig.match(/\s*$/)[0], lines = String(to).split("\n"), shown = lead + lines[0] + (lines.length > 1 ? "" : tail);
    const st = { orig, shown, extra:[] };
    if (n.nodeValue !== shown) n.nodeValue = shown;
    let at = n;
    lines.slice(1).forEach((l, i) => { const br = document.createElement("br"), t = document.createTextNode(l + (i === lines.length - 2 ? tail : "")); mine.add(br); mine.add(t);
      at.after(br); br.after(t); at = t; st.extra.push(br, t); });
    // Words left empty: the line break after them goes too, so the whole line is gone
    const nx = at.nextSibling; if (!String(to).trim() && nx && nx.nodeName === "BR" && !mine.has(nx)) { nx.style.display = "none"; st.br = nx; }
    seen.set(n, st);
  }
  function fixAttr(el) {      // the hint inside an empty box
    const o = el.dataset.edPh != null ? el.dataset.edPh : el.getAttribute("placeholder"), to = keys && map[clean(o)];
    if (to != null) { el.dataset.edPh = o; el.setAttribute("placeholder", to); } else if (el.dataset.edPh != null) { el.setAttribute("placeholder", o); delete el.dataset.edPh; }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) return fix(root);
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) fix(n);
    if (root.querySelectorAll) { if (root.hasAttribute && root.hasAttribute("placeholder")) fixAttr(root); root.querySelectorAll("[placeholder]").forEach(fixAttr); }
  }
  function watch() {
    if (watching || !keys) return;
    watching = new MutationObserver(list => list.forEach(m => { if (m.type === "characterData") fix(m.target); else m.addedNodes.forEach(x => { if (!mine.has(x)) walk(x); }); }));
    watching.observe(document.documentElement, { childList:true, subtree:true, characterData:true });
  }
  window.EMBER_TEXT = {
    set(m) { map = Object.assign({}, m || {}); keys = Object.keys(map).length; if (document.body) walk(document.body); watch(); },
    orig: origOf, clean
  };
  const start = () => EMBER_TEXT.set((window.EMBER_LOOK && window.EMBER_LOOK.text) || {});
  if ((window.EMBER_LOOK && window.EMBER_LOOK.text && Object.keys(window.EMBER_LOOK.text).length)) { if (document.body) start(); else document.addEventListener("DOMContentLoaded", start); }
})();
