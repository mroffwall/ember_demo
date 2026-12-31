// Project Ember: ONE Board tab with a Real | Virtual switch. A trial: the button at the bottom of the Board tab puts it back the old way
// (virtual boards only inside the Virtual tab). To remove it for good, delete this file and its line in index.html.
(function () {
const KEY = "ember.boardside";
let S = { split:false, side:"real" };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) {}
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
const combined = () => !S.split;
const onVirtual = () => combined() && S.side === "virtual";
const E = window.EMBER_SOCIAL, real = E.views.board;
const el = id => document.getElementById(id);
E.views.board = () => {
  const Z = window.SOC_SEASON, virt = onVirtual() && (!Z || Z.isHome()), home = !Z || Z.isHome();      // Solo and Team screens are real boards, so no switch there
  el("boardRoot").hidden = virt; el("vbRoot").hidden = !virt;
  el("boardSide").hidden = !combined() || !home;
  el("boardSide").innerHTML = `<div class="seg wide sideseg"><button data-side="real" aria-pressed="${!virt}">Real</button><button data-side="virtual" aria-pressed="${virt}"><i aria-hidden="true">V</i>Virtual</button></div>`;
  el("boardSplit").textContent = combined() ? "Undo: keep virtual boards in the Virtual tab only" : "Try Real and Virtual together on this tab";
  el("boardSplit").hidden = !home;
  if (!virt) { el("vbRoot").innerHTML = ""; return real(); }
  const B = window.EMBER_VBOARD; if (Z) Z.catchUp();
  el("vbRoot").innerHTML = B.page();
};
function show(side) { S.side = side; keep(); if (state.view === "board") render(); else go("board"); window.scrollTo(0, 0); }
document.addEventListener("click", e => {
  const side = e.target.closest("[data-side]");
  if (side) return show(side.dataset.side);
  if (e.target.closest("#boardSplit")) { S.split = !S.split; if (S.split) S.side = "real"; keep(); render(); window.scrollTo(0, 0); }
});
window.EMBER_SIDE = { combined, onVirtual, show };
})();
