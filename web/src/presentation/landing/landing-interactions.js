import {
  landingFeatures,
  landingImages,
  featureRoutes,
} from "./landing-features";

export function initLanding() {
  const root = document.querySelector(".bantusehat-landing");
  if (!root || root.dataset.motionReady === "1") return;
  root.dataset.motionReady = "1";
  const controller = new AbortController();
  const observers = [];
  const timers = new Set();
  let active = true;
  const on = (target, event, handler) =>
    target.addEventListener(event, handler, { signal: controller.signal });
  const later = (handler, ms) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (active) handler();
    }, ms);
    timers.add(timer);
  };

  var IM = landingImages;
  (function () {
    var rm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    /* dots */
    var hero = document.querySelector(".hero"),
      cv = hero.querySelector(".dots"),
      cx = cv.getContext("2d"),
      G = 28,
      W,
      H,
      mx = -999,
      my = -999,
      tx = -999,
      ty = -999,
      vis = true,
      t0 = 0;
    function rs() {
      var d = Math.min(devicePixelRatio || 1, 2),
        r = cv.getBoundingClientRect();
      W = r.width;
      H = r.height;
      cv.width = W * d;
      cv.height = H * d;
      cx.setTransform(d, 0, 0, d, 0, 0);
    }
    function draw(t) {
      cx.clearRect(0, 0, W, H);
      mx += (tx - mx) * 0.12;
      my += (ty - my) * 0.12;
      var ox = (W % G) / 2,
        oy = 4;
      for (var y = oy; y < H; y += G)
        for (var x = ox; x < W; x += G) {
          var dx = x - mx,
            dy = y - my,
            k = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 190),
            w = rm ? 0 : Math.sin(t / 900 - (x + y) / 140) * 0.5 + 0.5,
            r = 1.5 + w * 0.5 + k * k * 3.6,
            a = 0.22 + w * 0.1 + k * 0.7;
          cx.fillStyle = "rgba(28,140,216," + a.toFixed(3) + ")";
          cx.beginPath();
          cx.arc(x, y, r, 0, 6.2832);
          cx.fill();
        }
    }
    function loop(t) {
      if (!active || !hero.isConnected) return;
      if (vis && !document.hidden) draw(t);
      requestAnimationFrame(loop);
    }
    rs();
    on(window, "resize", rs);
    on(hero, "pointermove", function (e) {
      var r = cv.getBoundingClientRect();
      tx = e.clientX - r.left;
      ty = e.clientY - r.top;
    });
    on(hero, "pointerleave", function () {
      tx = ty = -999;
    });
    var heroObserver = new IntersectionObserver(function (e) {
      vis = e[0].isIntersecting;
    });
    heroObserver.observe(hero);
    observers.push(heroObserver);
    rm ? draw(0) : requestAnimationFrame(loop);
    /* reveal */
    var io = new IntersectionObserver(
      function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    root.querySelectorAll(".rv").forEach(function (el, i) {
      el.style.transitionDelay =
        (el.classList.contains("st") ? (i % 4) * 0.12 : 0) + "s";
      io.observe(el);
    });
    observers.push(io);
    /* spotlight */
    root.querySelectorAll(".bx").forEach(function (b) {
      on(b, "pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty("--mx", e.clientX - r.left + "px");
        b.style.setProperty("--my", e.clientY - r.top + "px");
      });
    });
    /* explorer */
    var ROUTES = featureRoutes;
    var D = landingFeatures;
    var fx = root.querySelector("#fx"),
      tl = Array.from(fx.querySelectorAll(".tl")),
      cur = null,
      ov = null,
      busy = false;
    D.forEach(function (d, i) {
      tl[i].onclick = function () {
        openT(i);
      };
    });
    function ctr(r) {
      return [r.left + r.width / 2, r.top + r.height / 2];
    }
    function openT(i) {
      if (busy || cur !== null) return;
      busy = true;
      cur = i;
      var d = D[i],
        t = tl[i],
        f = fx.getBoundingClientRect(),
        r = t.getBoundingClientRect(),
        c = ctr(r),
        big = Math.max(f.width, f.height);
      ov = document.createElement("div");
      ov.className = "xp";
      ov.style.cssText =
        "left:" +
        (r.left - f.left) +
        "px;top:" +
        (r.top - f.top) +
        "px;width:" +
        r.width +
        "px;height:" +
        r.height +
        "px;border-radius:28px;background:" +
        d[7] +
        ";color:" +
        d[8] +
        ";--c:" +
        d[7] +
        ";--fg2:" +
        d[8];
      ov.innerHTML =
        '<button class="x" aria-label="Tutup">&#10005;</button><div class="in"><div><span class="eb">Fitur 0' +
        (i + 1) +
        "</span><h3>" +
        d[0] +
        "</h3><p>" +
        d[2] +
        "</p><ul>" +
        d[3]
          .map(function (x) {
            return "<li>" + x + "</li>";
          })
          .join("") +
        '</ul><a class="btn" href="' +
        ROUTES[i] +
        '">Coba sekarang &rarr;</a></div><div class="vis"><img alt="" src="' +
        IM[d[6]] +
        '"><div class="chip"><b>' +
        d[4] +
        "</b><small>" +
        d[5] +
        "</small></div></div></div>";
      fx.appendChild(ov);
      t.style.visibility = "hidden";
      fx.style.minHeight =
        Math.max(f.height, innerWidth < 900 ? 760 : 580) + "px";
      tl.forEach(function (o, j) {
        if (j === i) return;
        var q = ctr(o.getBoundingClientRect()),
          dx = q[0] - c[0],
          dy = q[1] - c[1],
          L = Math.hypot(dx, dy) || 1,
          dl = Math.round((L / big) * 220);
        o.style.transition =
          "transform .75s cubic-bezier(.7,0,.2,1) " +
          dl +
          "ms,opacity .45s ease " +
          (dl + 200) +
          "ms";
        o.style.transform =
          "translate(" +
          (dx / L) * big * 0.9 +
          "px," +
          (dy / L) * big * 0.9 +
          "px) scale(.35) rotate(" +
          (dx > 0 ? 18 : -18) +
          "deg)";
        o.style.opacity = 0;
        o.style.pointerEvents = "none";
      });
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          ov.style.left = ov.style.top = "0px";
          ov.style.width = ov.style.height = "100%";
          ov.style.borderRadius = "44px";
        });
      });
      later(function () {
        ov.classList.add("show");
        busy = false;
        ov.querySelector(".x").focus({ preventScroll: true });
      }, 620);
      if (innerWidth < 900)
        later(function () {
          fx.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 50);
      ov.querySelector(".x").onclick = closeT;
    }
    function closeT() {
      if (busy || cur === null) return;
      busy = true;
      var t = tl[cur],
        f = fx.getBoundingClientRect(),
        r = t.getBoundingClientRect(),
        o = ov;
      o.classList.remove("show");
      later(function () {
        o.style.left = r.left - f.left + "px";
        o.style.top = r.top - f.top + "px";
        o.style.width = r.width + "px";
        o.style.height = r.height + "px";
        o.style.borderRadius = "28px";
        tl.forEach(function (x) {
          x.style.transition =
            "transform .7s cubic-bezier(.2,.8,.2,1),opacity .4s";
          x.style.transform = "";
          x.style.opacity = 1;
        });
      }, 200);
      later(function () {
        t.style.visibility = "";
        o.remove();
        fx.style.minHeight = "";
        tl.forEach(function (x) {
          x.style.transition = "";
          x.style.pointerEvents = "";
        });
        t.focus({ preventScroll: true });
        cur = null;
        busy = false;
      }, 950);
    }
    on(window, "keydown", function (e) {
      if (e.key === "Escape") closeT();
    });
    on(window, "resize", function () {
      if (cur !== null && ov) {
        busy = false;
        closeT();
      }
    });
  })();

  (function () {
    var sp = document.querySelector(".sp"),
      hero = document.querySelector(".hero");
    function set(x, y) {
      sp.style.setProperty("--ry", x * 24 + "deg");
      sp.style.setProperty("--rx", -y * 16 + "deg");
      sp.style.setProperty("--fx", x * 70);
      sp.style.setProperty("--fy", y * 45);
    }
    on(hero, "pointermove", function (e) {
      var r = sp.getBoundingClientRect(),
        x = (e.clientX - r.left - r.width / 2) / (innerWidth / 2),
        y = (e.clientY - r.top - r.height / 2) / (innerHeight / 2);
      set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
    });
    on(hero, "pointerleave", function () {
      set(0, 0);
    });
  })();
  return () => {
    active = false;
    controller.abort();
    observers.forEach((observer) => observer.disconnect());
    timers.forEach(clearTimeout);
    root.dataset.motionReady = "";
  };
}
