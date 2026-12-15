(function () {
  var root = document.documentElement;
  var KEY = "lifize-theme";
  var themes = ["dark", "light"];
  var toggle = document.getElementById("themeToggle");

  function apply(name) {
    if (themes.indexOf(name) === -1) name = "dark";
    root.setAttribute("data-theme", name);
    if (toggle) {
      toggle.setAttribute("aria-label", name === "dark" ? "Включить светлую тему" : "Включить тёмную тему");
    }
  }

  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  apply(saved || root.getAttribute("data-theme"));

  if (toggle) {
    toggle.addEventListener("click", function () {
      var name = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      try { localStorage.setItem(KEY, name); } catch (e) {}

      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!document.startViewTransition || reduce) {
        apply(name);
        return;
      }

      var rect = toggle.getBoundingClientRect();
      var x = rect.left + rect.width / 2;
      var y = rect.top + rect.height / 2;
      var radius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      root.classList.add("theme-switching");
      var transition = document.startViewTransition(function () { apply(name); });

      transition.ready.then(function () {
        root.animate(
          {
            clipPath: [
              "circle(0px at " + x + "px " + y + "px)",
              "circle(" + radius + "px at " + x + "px " + y + "px)"
            ]
          },
          {
            duration: 750,
            easing: "cubic-bezier(.4, 0, .2, 1)",
            pseudoElement: "::view-transition-new(root)"
          }
        );
      });

      transition.finished.finally(function () {
        root.classList.remove("theme-switching");
      });
    });
  }

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if ("IntersectionObserver" in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        el.classList.add("is-visible");
        var delay = parseInt(el.style.getPropertyValue("--d"), 10) || 0;
        setTimeout(function () { el.classList.remove("reveal", "is-visible"); }, 900 + delay);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });

    document.querySelectorAll(
      ".hero__inner > *, .section__title, .band__lead, .about__text, .album, .card, .member, .tour-empty, .info__item"
    ).forEach(function (el) {
      var index = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.style.setProperty("--d", Math.min(index * 90, 360) + "ms");
      el.classList.add("reveal");
      io.observe(el);
    });
  }

  var hero = document.querySelector(".hero");
  if (hero && !reduceMotion) {
    var current = 0, target = 0, running = false;
    var update = function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      target = window.innerWidth > 640 ? Math.min(y * 0.18, 160) : 0;
      if (!running) { running = true; requestAnimationFrame(tick); }
    };
    var tick = function () {
      current += (target - current) * 0.05;
      if (Math.abs(target - current) < 0.05) { current = target; running = false; }
      hero.style.setProperty("--py", current.toFixed(2) + "px");
      if (running) requestAnimationFrame(tick);
    };
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  var dock = document.getElementById("dock");
  if (dock) {
    var audio = dock.querySelector("audio");
    var tracks = Array.prototype.map.call(dock.querySelectorAll("[data-track]"), function (el) {
      return { src: el.getAttribute("data-src"), title: el.getAttribute("data-title"), sub: el.getAttribute("data-sub") };
    });
    var titleEl = dock.querySelector(".dock__title");
    var subEl = dock.querySelector(".dock__sub");
    var timeEl = dock.querySelector(".dock__time");
    var fill = dock.querySelector(".dock__fill");
    var bar = dock.querySelector(".dock__bar");
    var playBtn = dock.querySelector(".dock__play");
    var index = 0;

    var fmt = function (n) {
      n = Math.floor(n || 0);
      return Math.floor(n / 60) + ":" + ("0" + (n % 60)).slice(-2);
    };
    var load = function (i, autoplay) {
      index = (i + tracks.length) % tracks.length;
      var t = tracks[index];
      dock.classList.remove("dock--empty", "is-playing");
      titleEl.textContent = t.title;
      subEl.textContent = t.sub;
      fill.style.width = "0%";
      timeEl.textContent = "0:00";
      audio.src = t.src;
      audio.load();
      if (autoplay) {
        audio.play().catch(function () { dock.classList.add("dock--empty"); });
      }
    };

    if (!tracks.length) {
      dock.style.display = "none";
    } else {
      load(0, false);
      playBtn.addEventListener("click", function () {
        if (dock.classList.contains("dock--empty")) return;
        if (audio.paused) {
          audio.play().catch(function () { dock.classList.add("dock--empty"); });
        } else {
          audio.pause();
        }
      });
      dock.querySelector(".dock__prev").addEventListener("click", function () {
        if (dock.classList.contains("dock--empty")) return;
        load(index - 1, !audio.paused);
      });
      dock.querySelector(".dock__next").addEventListener("click", function () {
        if (dock.classList.contains("dock--empty")) return;
        load(index + 1, !audio.paused);
      });
      audio.addEventListener("play", function () { dock.classList.add("is-playing"); });
      audio.addEventListener("pause", function () { dock.classList.remove("is-playing"); });
      audio.addEventListener("ended", function () { load(index + 1, tracks.length > 1); });
      audio.addEventListener("error", function () {
        dock.classList.add("dock--empty");
        dock.classList.remove("is-playing");
        subEl.textContent = "Трек скоро появится";
      });
      audio.addEventListener("timeupdate", function () {
        var ratio = audio.duration ? audio.currentTime / audio.duration : 0;
        fill.style.width = (ratio * 100).toFixed(1) + "%";
        timeEl.textContent = fmt(audio.currentTime);
      });
      bar.addEventListener("click", function (e) {
        if (!audio.duration) return;
        var rect = bar.getBoundingClientRect();
        audio.currentTime = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)) * audio.duration;
      });
    }
  }
})();