// MuscleGoal site: language choice, sticky download bar, screenshot carousel.
(function () {
  "use strict";

  var APP_STORE = "https://apps.apple.com/app/id6754552128";
  var GOOGLE_PLAY = "https://play.google.com/store/apps/details?id=com.muscle_goal";

  function save(key, value) { try { localStorage.setItem(key, value); } catch (e) {} }

  // Remember the language the visitor picked in the switcher.
  document.querySelectorAll("[data-lang]").forEach(function (link) {
    link.addEventListener("click", function () { save("mg-lang", link.getAttribute("data-lang")); });
  });

  // Sticky bar: the button goes straight to the store for this phone.
  var ua = navigator.userAgent || "";
  var isAndroid = /Android/.test(ua);
  var isIOS = !isAndroid && (/iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  var btn = document.querySelector(".sticky__btn");
  if (btn) {
    if (isAndroid) btn.href = GOOGLE_PLAY;
    else if (isIOS) btn.href = APP_STORE;
    if (isAndroid || isIOS) { btn.target = "_blank"; btn.rel = "noopener"; }
    // Any other device keeps href="#download" and scrolls back up to both buttons.
  }

  // On a phone every store button goes through AppsFlyer OneLink, so installs from the site
  // are counted as media source "website" (campaign site_en / site_ru). OneLink itself sends
  // iPhone to the App Store and Android to Google Play. A computer keeps the direct store links.
  if (isAndroid || isIOS) {
    var onelink = document.documentElement.lang === "ru"
      ? "https://musclegoal.onelink.me/Jzx9/site-ru"
      : "https://musclegoal.onelink.me/Jzx9/site-en";
    document.querySelectorAll(".stores .badge").forEach(function (a) { a.href = onelink; });
    if (btn) btn.href = onelink;
  }

  // Show the bar only while the store buttons are off screen.
  var sticky = document.querySelector(".sticky");
  var stores = document.getElementById("download");
  if (sticky && stores && "IntersectionObserver" in window) {
    document.body.classList.add("has-sticky");
    new IntersectionObserver(function (entries) {
      var visible = !entries[0].isIntersecting && entries[0].boundingClientRect.top < 0;
      sticky.classList.toggle("is-visible", visible);
    }).observe(stores);
  }

  // Screenshots: a looping cover carousel. The centred screenshot is full size, its neighbours
  // are smaller, darker and tucked behind it. Scrolling stays native (finger, two-finger trackpad,
  // arrows), so nothing is hijacked. Looping: the 8 screenshots are repeated before and after the
  // real ones; whenever the strip comes to rest on a copy we silently jump back to the real one.
  // Without JS the page keeps the plain swipeable strip.
  var shots = document.querySelector(".shots");
  var gallery = shots && shots.querySelector(".gallery");
  var dots = document.querySelectorAll(".dots span");
  if (gallery && gallery.children.length > 1 && "requestAnimationFrame" in window) {
    var real = Array.prototype.slice.call(gallery.querySelectorAll("img"));
    var N = real.length;
    var copy = function (img) {
      var c = img.cloneNode(false);
      c.alt = ""; c.setAttribute("aria-hidden", "true"); c.removeAttribute("loading");
      return c;
    };
    real.slice().reverse().forEach(function (img) { gallery.insertBefore(copy(img), gallery.firstChild); });
    real.forEach(function (img) { gallery.appendChild(copy(img)); });
    var cards = Array.prototype.slice.call(gallery.querySelectorAll("img"));
    shots.classList.add("is-cover");

    var step = function () { return cards[1].offsetLeft - cards[0].offsetLeft; };
    var centreIndex = function () {
      var g = gallery.getBoundingClientRect(), mid = g.left + g.width / 2, best = 0, bestD = Infinity;
      cards.forEach(function (c, n) {
        var r = c.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - mid);
        if (d < bestD) { bestD = d; best = n; }
      });
      return best;
    };
    // Move without animation and without the browser re-snapping half way.
    var jumpBy = function (px) {
      gallery.style.scrollSnapType = "none";
      gallery.scrollLeft += px;
      void gallery.offsetWidth;
      gallery.style.scrollSnapType = "";
    };
    var centreOn = function (n) {
      var g = gallery.getBoundingClientRect(), r = cards[n].getBoundingClientRect();
      jumpBy(r.left + r.width / 2 - (g.left + g.width / 2));
    };
    // Side padding so the first and last card can sit in the middle.
    var layout = function () {
      var w = cards[0].offsetWidth;
      gallery.style.setProperty("--side", Math.max(0, (gallery.clientWidth - w) / 2) + "px");
    };

    var paint = function () {
      var g = gallery.getBoundingClientRect(), mid = g.left + g.width / 2, s = step() || 1;
      cards.forEach(function (c) {
        var r = c.getBoundingClientRect();
        var d = Math.min(Math.abs(r.left + r.width / 2 - mid) / s, 2), t = Math.min(d, 1);
        c.style.transform = "scale(" + (1 - 0.16 * t).toFixed(3) + ")";
        c.style.filter = "brightness(" + (1 - 0.5 * t).toFixed(3) + ")";
        c.style.zIndex = String(20 - Math.round(d * 5));
      });
      var k = centreIndex() % N;
      dots.forEach(function (dot, n) { dot.classList.toggle("is-active", n === k); });
    };

    var touching = false, lastJump = 0, settleTimer, target = null;
    var settle = function () {
      target = null;
      if (touching || Date.now() - lastJump < 400) return;   // never while a finger is down, never twice in a row
      var k = centreIndex();
      if (k < N) { lastJump = Date.now(); jumpBy(N * step()); }
      else if (k >= 2 * N) { lastJump = Date.now(); jumpBy(-N * step()); }
      paint();
    };

    var framed = false;
    gallery.addEventListener("scroll", function () {
      if (!framed) { framed = true; requestAnimationFrame(function () { paint(); framed = false; }); }
      clearTimeout(settleTimer); settleTimer = setTimeout(settle, 200);
    }, { passive: true });
    gallery.addEventListener("scrollend", settle);
    gallery.addEventListener("touchstart", function () { touching = true; }, { passive: true });
    gallery.addEventListener("touchend", function () { touching = false; clearTimeout(settleTimer); settleTimer = setTimeout(settle, 200); }, { passive: true });

    // Only a real width change re-centres the strip: phones fire "resize" whenever the address bar
    // hides or shows during page scroll, and re-centring then would cut a swipe short.
    var resizeTimer, lastWidth = gallery.clientWidth;
    window.addEventListener("resize", function () {
      if (gallery.clientWidth === lastWidth) return;
      lastWidth = gallery.clientWidth;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        var k = N + centreIndex() % N;
        layout(); centreOn(k); paint();
      }, 100);
    });

    var smooth = !(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    document.querySelectorAll(".gallery-btn").forEach(function (btn) {
      btn.disabled = false;                                   // a loop has no ends
      btn.addEventListener("click", function () {
        // Aim at a specific card (not "scroll by N px"), so every click moves exactly one screenshot,
        // even if the previous move hasn't finished yet.
        var from = target !== null ? target : centreIndex();
        target = Math.max(0, Math.min(cards.length - 1, from + Number(btn.getAttribute("data-dir"))));
        var g = gallery.getBoundingClientRect(), r = cards[target].getBoundingClientRect();
        gallery.scrollTo({ left: gallery.scrollLeft + (r.left + r.width / 2) - (g.left + g.width / 2), behavior: smooth ? "smooth" : "auto" });
      });
    });

    layout(); centreOn(N); paint();
    // Card sizes can change once the first screenshot has loaded.
    if (!real[0].complete) real[0].addEventListener("load", function () { layout(); centreOn(N); paint(); });
  }
})();

// Language menu: close on outside click / Escape
(function(){var m=document.querySelector(".lang-menu");if(!m)return;
document.addEventListener("click",function(e){if(m.open&&!m.contains(e.target))m.open=false;});
document.addEventListener("keydown",function(e){if(e.key==="Escape")m.open=false;});})();
