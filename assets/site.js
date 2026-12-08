// On phones the bar's links open from the menu button (a popover, so it needs
// no script to open). Following one closes it, as "Pricing" can stay on the page.
(function () {
  var links = document.getElementById("menu");
  if (!links || !links.hidePopover) return;
  links.addEventListener("click", function (e) {
    if (e.target.closest("a") && links.matches(":popover-open")) links.hidePopover();
  });
})();

// Keeps the bottom roll in step with the page: what it draws on the paper
// above it only shows once there is paper there, and (unless the visitor asks
// for less motion) the roll gets thinner as more of the scroll is let out.
// The page works the same without this.
(function () {
  var scroll = document.querySelector(".scroll");
  var topRoll = scroll && scroll.querySelector(".roll-top");
  if (!topRoll) return;
  var roll = scroll.querySelector(".roll-bottom");
  var bottomTube = roll.querySelector(".tube");
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var STRIP = 0.2801; // how far down its picture the bottom roll itself begins
  var queued = false;

  function update() {
    queued = false;
    var box = scroll.getBoundingClientRect();
    var tube = bottomTube.getBoundingClientRect();
    var gap = tube.top + tube.height * STRIP - topRoll.getBoundingClientRect().bottom;
    roll.style.setProperty("--gap", Math.max(gap, 0).toFixed(1) + "px");
    if (calm) return;
    var out = Math.min(Math.max(window.innerHeight - box.top, 0), box.height);
    roll.style.setProperty("--p", (out / box.height).toFixed(4));
  }

  function ask() {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }

  window.addEventListener("scroll", ask, { passive: true });
  window.addEventListener("resize", ask);
  // The scroll also grows without either, when a list loads or a search narrows it.
  // This runs once the new size is laid out, so the roll is right in that same frame.
  if (window.ResizeObserver) new ResizeObserver(update).observe(scroll);
  update();
  // eased from the next frame on, so the roll doesn't swell or shrink into its first size
  requestAnimationFrame(function () { roll.classList.add("eased"); });
})();
