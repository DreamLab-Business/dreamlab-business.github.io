(function () {
  var players = document.querySelectorAll("[data-player]");

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.round(t);
    var m = Math.floor(t / 60), s = t % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  players.forEach(function (player) {
    var video = player.querySelector("video");
    if (!video) return;
    var shield = player.querySelector(".dl-shield");
    var big = player.querySelector(".dl-bigplay");
    var toggle = player.querySelector(".dl-toggle");
    var cur = player.querySelector(".dl-cur");
    var dur = player.querySelector(".dl-dur");
    var seek = player.querySelector(".dl-seek");
    var fill = player.querySelector(".dl-seek-fill");
    var buf = player.querySelector(".dl-seek-buf");
    var knob = player.querySelector(".dl-seek-knob");
    var mute = player.querySelector(".dl-mute");
    var vol = player.querySelector(".dl-vol");
    var fs = player.querySelector(".dl-fs");
    var idleTimer = null;
    var dragging = false;

    var spinner = document.createElement("div");
    spinner.className = "dl-spinner";
    spinner.setAttribute("aria-hidden", "true");
    player.appendChild(spinner);

    // Blocage du menu contextuel (clic droit / appui long)
    [player, video, shield].forEach(function (el) {
      if (!el) return;
      el.addEventListener("contextmenu", function (e) { e.preventDefault(); return false; });
      el.addEventListener("dragstart", function (e) { e.preventDefault(); });
    });

    function play() {
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    }
    function togglePlay() {
      if (video.paused || video.ended) play(); else video.pause();
    }
    function wake() {
      player.classList.remove("dl-idle");
      clearTimeout(idleTimer);
      if (!video.paused) {
        idleTimer = setTimeout(function () { player.classList.add("dl-idle"); }, 2800);
      }
    }

    function updateTime() {
      var d = video.duration;
      cur.textContent = fmt(video.currentTime);
      if (isFinite(d) && d > 0) dur.textContent = fmt(d);
      var pct = isFinite(d) && d > 0 ? (video.currentTime / d) * 100 : 0;
      if (!dragging) {
        fill.style.width = pct + "%";
        knob.style.left = pct + "%";
        seek.setAttribute("aria-valuenow", String(Math.round(pct)));
        seek.setAttribute("aria-valuetext", fmt(video.currentTime) + " / " + fmt(d));
      }
    }
    function updateBuffer() {
      try {
        if (video.buffered.length && isFinite(video.duration) && video.duration > 0) {
          buf.style.width = (video.buffered.end(video.buffered.length - 1) / video.duration) * 100 + "%";
        }
      } catch (e) {}
    }
    function updateVolume() {
      var muted = video.muted || video.volume === 0;
      player.classList.toggle("is-muted", muted);
      mute.setAttribute("aria-label", muted ? "Activer le son" : "Couper le son");
      if (vol) vol.value = String(muted ? 0 : video.volume);
    }

    shield.addEventListener("click", function () {
      if (video.paused) { togglePlay(); }
      else if (player.classList.contains("dl-idle")) { wake(); }
      else { togglePlay(); }
      wake();
    });
    big.addEventListener("click", function (e) { e.stopPropagation(); togglePlay(); wake(); });
    toggle.addEventListener("click", function () { togglePlay(); wake(); });

    video.addEventListener("play", function () {
      player.classList.add("is-playing");
      toggle.setAttribute("aria-label", "Pause");
      wake();
    });
    video.addEventListener("pause", function () {
      player.classList.remove("is-playing");
      player.classList.remove("is-loading");
      toggle.setAttribute("aria-label", "Lecture");
      player.classList.remove("dl-idle");
    });
    video.addEventListener("ended", function () {
      player.classList.remove("is-playing");
      player.classList.remove("dl-idle");
    });
    video.addEventListener("waiting", function () { if (!video.paused) player.classList.add("is-loading"); });
    video.addEventListener("playing", function () { player.classList.remove("is-loading"); });
    video.addEventListener("canplay", function () { player.classList.remove("is-loading"); });
    video.addEventListener("timeupdate", updateTime);
    video.addEventListener("durationchange", updateTime);
    video.addEventListener("loadedmetadata", updateTime);
    video.addEventListener("progress", updateBuffer);
    video.addEventListener("volumechange", updateVolume);

    // Barre de progression : clic + glisser (souris et tactile)
    function seekTo(clientX) {
      var r = seek.getBoundingClientRect();
      var ratio = r.width ? (clientX - r.left) / r.width : 0;
      ratio = Math.max(0, Math.min(1, ratio));
      var d = video.duration;
      if (isFinite(d) && d > 0) {
        video.currentTime = ratio * d;
      }
      fill.style.width = ratio * 100 + "%";
      knob.style.left = ratio * 100 + "%";
      seek.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    }
    seek.addEventListener("pointerdown", function (e) {
      dragging = true;
      seek.classList.add("is-dragging");
      if (seek.setPointerCapture) { try { seek.setPointerCapture(e.pointerId); } catch (err) {} }
      seekTo(e.clientX);
      wake();
      e.preventDefault();
    });
    seek.addEventListener("pointermove", function (e) { if (dragging) { seekTo(e.clientX); wake(); } });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      seek.classList.remove("is-dragging");
      updateTime();
    }
    seek.addEventListener("pointerup", endDrag);
    seek.addEventListener("pointercancel", endDrag);
    seek.addEventListener("keydown", function (e) {
      var d = video.duration;
      if (!isFinite(d)) return;
      var step = e.shiftKey ? 30 : 5;
      if (e.key === "ArrowRight") { video.currentTime = Math.min(d, video.currentTime + step); }
      else if (e.key === "ArrowLeft") { video.currentTime = Math.max(0, video.currentTime - step); }
      else if (e.key === "Home") { video.currentTime = 0; }
      else if (e.key === "End") { video.currentTime = d; }
      else return;
      e.preventDefault();
      wake();
    });

    mute.addEventListener("click", function () {
      if (video.muted || video.volume === 0) { video.muted = false; if (video.volume === 0) video.volume = 1; }
      else { video.muted = true; }
      updateVolume();
      wake();
    });
    if (vol) {
      vol.addEventListener("input", function () {
        video.volume = parseFloat(vol.value);
        video.muted = video.volume === 0;
        updateVolume();
        wake();
      });
    }

    // Plein écran : on passe le conteneur personnalisé en plein écran
    function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    function isFs() { return fsElement() === player || player.classList.contains("dl-fs-fallback"); }
    function updateFs() {
      var on = isFs();
      player.classList.toggle("is-fullscreen", on);
      fs.setAttribute("aria-label", on ? "Quitter le plein écran" : "Plein écran");
    }
    function enterFs() {
      var req = player.requestFullscreen || player.webkitRequestFullscreen || player.msRequestFullscreen;
      if (req) {
        try {
          var p = req.call(player);
          if (p && p.catch) p.catch(function () { fallbackFs(); });
          return;
        } catch (e) {}
      }
      fallbackFs();
    }
    function fallbackFs() {
      if (video.webkitEnterFullscreen && video.webkitSupportsFullscreen !== false) {
        try { video.webkitEnterFullscreen(); return; } catch (e) {}
      }
      player.classList.add("dl-fs-fallback");
      document.documentElement.style.overflow = "hidden";
      updateFs();
    }
    function exitFs() {
      if (player.classList.contains("dl-fs-fallback")) {
        player.classList.remove("dl-fs-fallback");
        document.documentElement.style.overflow = "";
        updateFs();
        return;
      }
      var ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex && fsElement()) { try { ex.call(document); } catch (e) {} }
    }
    fs.addEventListener("click", function () { if (isFs()) exitFs(); else enterFs(); wake(); });
    document.addEventListener("fullscreenchange", updateFs);
    document.addEventListener("webkitfullscreenchange", updateFs);

    player.addEventListener("mousemove", wake);
    player.addEventListener("keydown", function (e) {
      if (e.target !== shield && e.target !== player) { wake(); return; }
      if (e.key === " " || e.key === "k") { e.preventDefault(); togglePlay(); }
      wake();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && player.classList.contains("dl-fs-fallback")) exitFs();
    });

    updateTime();
    updateVolume();
  });
})();
