// The last line of the page is written out by the quill. When the end of the
// page comes into view it dips into the ink, writes the closing heading word
// by word, then drops back into the inkwell. It plays once. Without this
// script, or for visitors who ask for less motion, the heading is simply there
// and the quill stands in its ink.
(function () {
  var well = document.querySelector(".inkwell");
  var line = document.querySelector(".closing h2");
  if (!well || !line || !well.animate || !("IntersectionObserver" in window)) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var quill = well.querySelector(".quill");

  // where the quill's tip rests, measured on the drawing (its width is 817)
  var ART = 817, REST_X = 138.75, REST_Y = 873.87;
  var HIDDEN = "inset(-.2em 100% -.2em -.1em)", SHOWN = "inset(-.2em -.1em -.2em -.1em)";

  // each word becomes a piece of its own, kept out of sight until it is written
  var words = line.textContent.trim().split(/\s+/);
  line.textContent = "";
  var pieces = words.map(function (word, i) {
    if (i) line.appendChild(document.createTextNode(" "));
    var piece = document.createElement("span");
    piece.className = "ink";
    piece.textContent = word;
    line.appendChild(piece);
    return piece;
  });
  line.classList.add("unwritten");

  function write() {
    var box = well.getBoundingClientRect();
    var u = box.width / ART;                       // one pixel of the drawing, on screen
    var ox = box.left + u * REST_X, oy = box.top + u * REST_Y;
    var steps = [], inks = [], t = 0;
    var layer = 1;                                 // 1: behind the front of the inkwell's mouth, 3: in front of everything
    function to(wait, x, y, turn, ease) {
      t += wait;
      steps.push({ t: t, x: x, y: y, turn: turn, layer: layer, ease: ease || "ease-in-out" });
    }

    var clear = -u * 190;                          // high enough for the tip to be out of the inkwell
    to(0, 0, 0, 0);
    to(130, 0, u * 30, 0);                         // a dip into the ink
    layer = 3;
    to(160, 0, clear, -4);

    var last;
    pieces.forEach(function (piece, i) {
      var r = piece.getBoundingClientRect();
      var x0 = r.left - ox, x1 = r.right - ox;
      var y = r.top + r.height * 0.62 - oy, swing = r.height * 0.13;
      if (!i) to(260, x0, y, -9);                  // over to the first word
      else {                                       // a hop to the next one
        to(70, (last.x + x0) / 2, Math.min(last.y, y) - swing * 2.2, -11, "ease-out");
        to(70, x0, y, -9, "ease-in");
      }
      var time = 70 + piece.textContent.length * 64;
      var strokes = Math.max(2, Math.round(time / 80));
      inks.push({ piece: piece, start: t, time: time });
      for (var k = 1; k <= strokes; k++) {
        to(time / strokes, x0 + (x1 - x0) * k / strokes, y + (k % 2 ? -swing : swing * 0.55), k % 2 ? -6.5 : -10, "linear");
      }
      last = { x: x1, y: y };
    });

    to(150, last.x + u * 30, last.y - u * 60, -12, "ease-out");   // the pen leaves the line
    to(640, 0, clear, 0);                          // back above the inkwell
    layer = 1;
    to(250, 0, u * 34, 1.5, "cubic-bezier(.5, 0, .9, .5)");       // and it drops in
    to(280, 0, 0, 0, "ease-out");

    var total = t;
    var run = quill.animate(steps.map(function (s) {
      return {
        offset: s.t / total,
        easing: s.ease,
        zIndex: s.layer,
        transform: "translate(" + s.x.toFixed(1) + "px, " + s.y.toFixed(1) + "px) rotate(" + s.turn + "deg)"
      };
    }), { duration: total });
    var written = inks.map(function (ink) {
      return ink.piece.animate([{ clipPath: HIDDEN }, { clipPath: SHOWN }], { delay: ink.start, duration: ink.time, fill: "both" });
    });
    run.onfinish = function () {
      line.classList.remove("unwritten");
      written.forEach(function (w) { w.cancel(); });
    };
  }

  var watch = new IntersectionObserver(function (seen) {
    if (!seen.some(function (s) { return s.isIntersecting; })) return;
    watch.disconnect();
    write();
  }, { threshold: 1 });
  watch.observe(line);
})();
