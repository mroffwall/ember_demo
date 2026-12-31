// Project Ember: Board and Social always use the game look (matches the Virtual tab). The old Classic look was removed 2026-12-26.
// Your own pictures go in assets/ui (see the README there).
(function () {
try { localStorage.removeItem("ember.look"); } catch (e) {}      // the old Classic / game choice
document.body.classList.add("gamelook");
// Each picture that exists becomes a CSS setting (--ui-name) and a class on the page (has-name).
["board-banner", "social-banner", "board-bg", "social-bg", "panel", "button", "title-quest", "title-you", "title-global", "title-challenge"].forEach(n => {
  const src = `assets/ui/${n}.png`; if (window.EMBER_ART && !window.EMBER_ART.has(src)) return;
  const i = new Image(); i.onload = () => { document.documentElement.style.setProperty("--ui-" + n, `url("${i.src}")`); document.body.classList.add("has-" + n); }; i.src = "./" + src; });
})();
