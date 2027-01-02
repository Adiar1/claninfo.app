// Opens a screenshot over the page when it's clicked. Without this script the
// link simply goes to the picture.
(function () {
  var shots = document.querySelectorAll("a.win");
  if (!shots.length || !window.HTMLDialogElement) return;

  var box = document.createElement("dialog");
  box.className = "shot";
  box.setAttribute("aria-label", "Screenshot");
  box.innerHTML = '<form method="dialog"><button class="shot-close" aria-label="Close"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15"/></svg></button></form><div class="shot-view"><img alt=""></div>';
  document.body.appendChild(box);
  var view = box.querySelector(".shot-view"), full = box.querySelector("img");

  shots.forEach(function (link) {
    link.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      var small = link.querySelector("img");
      full.src = link.href;
      full.alt = small.alt;
      full.width = small.getAttribute("width");
      full.height = small.getAttribute("height");
      full.classList.remove("big");
      box.showModal();
      view.scrollTo(0, 0);
    });
  });
  full.addEventListener("click", function () { full.classList.toggle("big"); });
  box.addEventListener("click", function (e) { if (e.target === box) box.close(); });
})();
