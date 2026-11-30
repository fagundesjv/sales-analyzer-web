// The hint of the stepper ("Diminuir", "Aumentar") is drawn by the page as the ::after of its button. Its box is worked out from the used values of its position.
// Runs inside the page: where it is, which of the boxes that clip are not enough for it, and what written or typed is under it.
export const measure = el => {
  const s = getComputedStyle(el,"::after"), w = parseFloat(s.width), h = parseFloat(s.height);
  let cb = el;
  while (cb && getComputedStyle(cb).position === "static") cb = cb.parentElement;
  const c = cb.getBoundingClientRect(), edge = getComputedStyle(cb), matrix = s.transform === "none" ? [1,0,0,1,0,0] : s.transform.match(/-?[\d.]+(?:e-?\d+)?/g).map(Number);
  const left = c.left + parseFloat(edge.borderLeftWidth) + parseFloat(s.left) + (matrix[4] || 0), top = c.top + parseFloat(edge.borderTopWidth) + parseFloat(s.top) + (matrix[5] || 0);
  const hint = {top,left,bottom:top + h,right:left + w};
  const clips = [];
  for (let e = el.parentElement; e && e !== document.documentElement; e = e.parentElement) {
    const k = getComputedStyle(e);
    if (k.overflowX !== "visible" || k.overflowY !== "visible") {const r = e.getBoundingClientRect();clips.push({who:e.tagName + "." + String(e.className).slice(-22),top:r.top,left:r.left,bottom:r.bottom,right:r.right});}
  }
  const outside = clips.filter(k => hint.top < k.top - .5 || hint.left < k.left - .5 || hint.right > k.right + .5 || hint.bottom > k.bottom + .5).map(k => k.who);
  if (hint.top < -.5 || hint.left < -.5 || hint.right > innerWidth + .5 || hint.bottom > innerHeight + .5) outside.push("janela");
  const covers = [], root = el.closest("dialog,main") ?? document.body, walker = document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
  const meets = r => r.left < hint.right - .5 && r.right > hint.left + .5 && r.top < hint.bottom - .5 && r.bottom > hint.top + .5;
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent.trim() || n.parentElement.closest("[hidden],[aria-hidden=true]") || getComputedStyle(n.parentElement).visibility === "hidden" || el.contains(n)) continue;
    const range = document.createRange();range.selectNodeContents(n);
    for (const r of range.getClientRects()) if (r.width && r.height && meets(r)) covers.push(n.textContent.trim().slice(0,24));
  }
  const input = el.closest("div")?.querySelector("input");
  if (input && meets(input.getBoundingClientRect())) covers.push("(o número)");
  return {hint:Object.fromEntries(Object.entries(hint).map(([k,v]) => [k,Math.round(v)])),outside,covers,clips:clips.map(k => k.who),shown:s.visibility === "visible" && Number(s.opacity) > 0};
};
