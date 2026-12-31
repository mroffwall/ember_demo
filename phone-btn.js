// Project Ember: the iPhone view button, for you while building. A small phone button next to the app's name opens phone.html,
// which shows the app on an iPhone-sized screen. Only on a computer (a wide window with a mouse), never on phones,
// never inside the iPhone view or the dev editor, and never in the demo build friends get.
// To remove: delete this file, phone.html and the phone-btn.js line in index.html.
(function () {
  const wide = () => innerWidth >= 600 && matchMedia("(pointer:fine)").matches;
  if (window.EMBER_DEMO || window.top !== window || !document.querySelector(".top .brand")) return;
  const st = document.createElement("style");
  st.textContent = `.phonebtn{display:inline-flex;align-items:center;gap:5px;margin-left:10px;vertical-align:middle;padding:3px 9px 3px 7px;border-radius:8px;border:1px solid var(--line);background:var(--raise);color:var(--mute);font-family:inherit;font-size:.72rem;font-weight:600;line-height:1;letter-spacing:.02em;cursor:pointer}
    .phonebtn:hover{color:var(--ink);border-color:var(--ember)}.phonebtn svg{width:13px;height:13px}.phonebtn[hidden]{display:none}`;
  document.head.appendChild(st);
  const b = document.createElement("button");
  b.className = "phonebtn"; b.type = "button"; b.title = "See the app on an iPhone-sized screen";
  b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10.5 18.5h3"/></svg>iPhone view';
  b.addEventListener("click", () => { location.href = "./phone.html"; });
  document.querySelector(".top .brand").appendChild(b);
  const show = () => { b.hidden = !wide(); }; show(); addEventListener("resize", show);
})();
