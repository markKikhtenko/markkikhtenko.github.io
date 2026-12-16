// Animate the existing portfolio tiles when the viewport changes orientation.
// Keep normal responsive layout in charge; animations never change document flow.
(() => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = ".metric, .case, .skill, .stage, .hero-art";
  // screen is the display containing the window, not the browser viewport.
  // Read its dimensions even when dragging a restored window fires no resize.
  function displayKey() {
    const s = window.screen;
    return [s.width, s.height, s.availWidth, s.availHeight,
      s.availLeft ?? "", s.availTop ?? "", s.orientation?.type ?? "",
      s.orientation?.angle ?? "", devicePixelRatio].join(":");
  }
  function layoutKey() {
    return [innerWidth > innerHeight ? "landscape" : "portrait",
      innerWidth > 1100, innerWidth > 960, innerWidth > 860, innerWidth > 680,
      displayKey()].join("|");
  }
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  let mode = layoutKey();
  // Count orientation changes, not each responsive breakpoint or DPI change.
  const screenAxis = () => window.screen.width > window.screen.height ? "landscape" : "portrait";
  const viewportAxis = () => innerWidth > innerHeight ? "landscape" : "portrait";
  let settledScreenAxis = screenAxis();
  let settledViewportAxis = viewportAxis();
  let snapshot = new Map();
  let frame = 0;
  let active = [];
  let cow = null;
  let generation = 0;
  let pending = null;
  let currentTransition = null;
  // Random spacing, not independent coin flips: at least three ordinary
  // reassemblies between cow appearances, averaging one cow per five.
  const nextCowGap = () => 4 + Math.floor(Math.random() * 3);
  let transitionsUntilCow = nextCowGap();
  let lastCowStart = -Infinity;
  function chooseCow() {
    transitionsUntilCow = Math.max(0, transitionsUntilCow - 1);
    // Rapid resize bursts must never cause successive cow appearances.
    if (transitionsUntilCow > 0 || performance.now() - lastCowStart < 30000) return false;
    transitionsUntilCow = nextCowGap();
    lastCowStart = performance.now();
    return true;
  }
  let settleTimer = 0;
  let pollTimer = 0;
  let size = { w: innerWidth, h: innerHeight };

  function readTiles() {
    const result = new Map();
    for (const el of document.querySelectorAll(selector)) {
      if (!el.getClientRects().length || el.closest("[hidden], .hidden")) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0)
        result.set(el, { x: r.left, y: r.top, w: r.width, h: r.height });
    }
    return result;
  }

  function cancel() {
    stopFlyby();
    generation++;
    active.forEach(a => a.cancel());
    active = [];
    currentTransition = null;
    cow?.remove();
    cow = null;
  }
  function remember() {
    if (!active.length && !pending && !document.hidden) snapshot = readTiles();
  }
  function allowed() {
    return !motion.matches && !document.hidden && !document.querySelector("dialog[open], .galaxy:not([hidden])") && typeof Element.prototype.animate === "function";
  }
  function visible(r) {
    return r.x < innerWidth - 8 && r.x + r.w > 8 &&
      r.y < innerHeight - 22 && r.y + r.h > 72;
  }
  function offset(old, r, i) {
    if (old && Math.abs(old.x - r.x) + Math.abs(old.y - r.y) + Math.abs(old.w - r.w) + Math.abs(old.h - r.h) < 4) {
      return { x: i % 2 ? 26 : -26, y: 14, sx: .96, sy: .96 };
    }
    return old ? {
      x: clamp(old.x - r.x, -innerWidth * .42, innerWidth * .42),
      y: clamp(old.y - r.y, -innerHeight * .42, innerHeight * .42),
      sx: clamp(old.w / r.w, .72, 1.28),
      sy: clamp(old.h / r.h, .72, 1.28),
    } : { x: i % 2 ? 26 : -26, y: 22, sx: .96, sy: .96 };
  }
  function transform(x, y, sx = 1, sy = 1) {
    return "translate(" + x + "px," + y + "px) scale(" + sx + "," + sy + ")";
  }
  function animate(el, frames, options) {
    const a = el.animate(frames, { fill: "both", ...options });
    active.push(a);
    return a;
  }

  function rebuild(transition) {
    const before = transition.before;
    const after = readTiles();
    snapshot = after;
    if (!allowed()) return;
    let tiles = [...after].filter(([, r]) => visible(r));
    // The responsive layout can bring previously offscreen cards into view.
    for (const [el] of tiles) {
      if (el.classList.contains("waiting")) {
        el.classList.remove("waiting");
        el.classList.add("entered");
      }
    }
    const grid = tiles.filter(([el]) => !el.matches(".hero-art"));
    if (grid.length >= 2) tiles = grid;
    if (!tiles.length) return;
    tiles.sort((a, b) => a[1].y - b[1].y || a[1].x - b[1].x);
    tiles = tiles.slice(0, 8);

    // Consume the cow decision once. Any interrupted animation may settle
    // again, but it must not replay the same cow or spend another lottery draw.
    if (transition.needsCow === null) {
      const nextScreenAxis = screenAxis();
      const nextViewportAxis = viewportAxis();
      const rotated = nextScreenAxis !== settledScreenAxis || nextViewportAxis !== settledViewportAxis;
      settledScreenAxis = nextScreenAxis;
      settledViewportAxis = nextViewportAxis;
      transition.needsCow = rotated && chooseCow();
    }
    currentTransition = transition;
    const needsCow = transition.needsCow;
    transition.needsCow = false;
    if (!needsCow) {
      const current = generation;
      const movements = tiles.map(([el, rect], i) => {
        const o = offset(before.get(el), rect, i);
        return animate(el, [
          { transformOrigin: "0 0", transform: transform(o.x, o.y, o.sx, o.sy) },
          { transformOrigin: "0 0", transform: "none" },
        ], { duration: 540, delay: i * 48, easing: "cubic-bezier(.22,1,.36,1)" });
      });
      // All animations use fill: both, so release them after the last tile.
      movements.at(-1).onfinish = () => {
        if (generation !== current) return;
        cancel();
        remember();
      };
      return;
    }

    // Choose a reachable block with enough space for the cow to approach.
    const room = r => Math.max(r.x, innerWidth - r.x - r.w);
    const candidates = tiles.filter(([, r]) => r.y >= 72 && r.y + r.h <= innerHeight + 12 && room(r) >= 92);
    const last = candidates.at(-1) || tiles.reduce((a, b) => room(b[1]) >= room(a[1]) ? b : a);
    const [target, r] = last;
    const left = r.x >= innerWidth - r.x - r.w;
    const dir = left ? 1 : -1;
    const available = room(r);
    const cowSize = clamp(Math.min(r.h * .65, innerHeight * .16), 48, 76);
    const distance = clamp(available - cowSize - 8, 24, 66);
    const shift = -dir * distance;
    const ease = "cubic-bezier(.22,1,.36,1)";

    tiles.filter(([el]) => el !== target).forEach(([el, rect], i) => {
      const o = offset(before.get(el), rect, i);
      animate(el, [
        { transformOrigin: "0 0", transform: transform(o.x, o.y, o.sx, o.sy) },
        { transformOrigin: "0 0", transform: "none" },
      ], { duration: 540, delay: i * 48, easing: ease });
    });
    const o = offset(before.get(target), r, tiles.length);
    // Let the misplaced tile linger after every other block has settled.
    const reassemblyDuration = 3800;
    const crooked = transform(shift, 0) + " rotate(" + (-dir * 2.4) + "deg)";
    const pushEase = "cubic-bezier(.45,.05,.22,1)";
    animate(target, [
      { transformOrigin: "0 0", transform: transform(o.x, o.y, o.sx, o.sy), offset: 0, easing: ease },
      { transformOrigin: "0 0", transform: crooked, offset: .21 },
      { transformOrigin: "0 0", transform: crooked, offset: .63, easing: pushEase },
      { transformOrigin: "0 0", transform: "none", offset: .83 },
      { transformOrigin: "0 0", transform: "none", offset: 1 },
    ], { duration: reassemblyDuration });

    const wrapper = document.createElement("div");
    wrapper.className = "orientation-cow";
    wrapper.setAttribute("aria-hidden", "true");
    const sprite = document.createElement("img");
    sprite.src = "assets/cow.svg";
    sprite.alt = "";
    sprite.draggable = false;
    sprite.style.transform = left ? "none" : "scaleX(-1)";
    wrapper.append(sprite);
    // Keep the character in the visible area even for a full-width card.
    const edge = left ? r.x - cowSize * .82 : r.x + r.w - cowSize * .18;
    const x = clamp(edge, 4, innerWidth - cowSize - 4);
    const y = clamp(r.y + r.h * .55 - cowSize / 2, 70, Math.max(70, innerHeight - cowSize - 6));
    const contact = clamp(x + shift, 2, innerWidth - cowSize - 2) - x;
    const approach = contact - dir * 88;
    wrapper.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + cowSize + "px;height:" + cowSize + "px";
    document.body.append(wrapper);
    cow = wrapper;
    const current = generation;
    const journey = animate(wrapper, [
      { transform: transform(approach, 9), opacity: 0, offset: 0 },
      { transform: transform(approach, 9), opacity: 0, offset: .43, easing: "ease-out" },
      { transform: transform(contact, -3), opacity: 1, offset: .60, easing: "ease-in-out" },
      { transform: transform(contact, 0), opacity: 1, offset: .63, easing: pushEase },
      { transform: transform(0, 0), opacity: 1, offset: .83 },
      { transform: transform(0, 0), opacity: 1, offset: .87, easing: "ease-in" },
      { transform: transform(dir * 58, -18), opacity: 0, offset: 1 },
    ], { duration: reassemblyDuration });
    journey.onfinish = () => {
      if (generation !== current) return;
      cancel();
      remember();
    };
  }

  function scheduleRemember() {
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = 0;
      remember();
    });
  }
  function settle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      settleTimer = 0;
      if (!pending) return;
      const transition = pending;
      pending = null;
      // Wait until OS snapping, resize and layout have settled.
      requestAnimationFrame(() => {
        if (!pending && allowed()) rebuild(transition);
      });
    }, 600);
  }
  function detect() {
    const next = layoutKey();
    const substantial = Math.abs(innerWidth - size.w) > 24 || Math.abs(innerHeight - size.h) > 24;
    size = { w: innerWidth, h: innerHeight };
    if (next !== mode) {
      mode = next;
      if (!pending) pending = { before: snapshot, needsCow: null };
      cancel();
      settle();
      return true;
    }
    if (pending) {
      if (substantial) settle();
      return true;
    }
    if (active.length && substantial) {
      // Finish the interrupted reassembly normally, without another cow draw.
      pending = currentTransition || { before: snapshot, needsCow: false };
      cancel();
      settle();
      return true;
    }
    return false;
  }
  function onResize() {
    if (!detect()) scheduleRemember();
  }
  function onScroll() {
    if (!detect() && !active.length) scheduleRemember();
  }
  function interrupt() {
    if (active.length) {
      cancel();
      scheduleRemember();
    }
  }
  function stopPolling() {
    clearInterval(pollTimer);
    pollTimer = 0;
  }
  function startPolling() {
    if (!pollTimer && !document.hidden && !motion.matches) {
      pollTimer = setInterval(() => {
        if (!document.hidden) detect();
      }, 250);
    }
  }
  function reset() {
    cancel();
    pending = null;
    clearTimeout(settleTimer);
    settleTimer = 0;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    mode = layoutKey();
    settledScreenAxis = screenAxis();
    settledViewportAxis = viewportAxis();
    size = { w: innerWidth, h: innerHeight };
    remember();
    stopPolling();
    startPolling();
  }

  // Rare independent flyby: 20% of page visits, after 60–180 seconds of visible browsing.
  // Time in background tabs does not count, and the surprise never repeats
  // on the same page or interrupts a dialog or responsive reassembly.
  let flight = null;
  let flightAnimation = null;
  let flightTimer = 0;
  let flightStartedAt = null;
  let flightRemaining = 60000 + Math.floor(Math.random() * 120001);
  let flightDone = Math.random() >= .2;
  let printing = false;

  function stopFlyby() {
    flightAnimation?.cancel();
    flightAnimation = null;
    flight?.remove();
    flight = null;
  }
  function pauseFlybyClock() {
    clearTimeout(flightTimer);
    flightTimer = 0;
    if (flightStartedAt !== null) {
      flightRemaining = Math.max(0, flightRemaining - (performance.now() - flightStartedAt));
      flightStartedAt = null;
    }
  }
  function flyby() {
    flightTimer = 0;
    pauseFlybyClock();
    if (flightDone || printing || document.hidden || motion.matches) return;
    if (!allowed() || pending || active.length) {
      flightTimer = setTimeout(flyby, 1000);
      return;
    }
    if (flightRemaining > 0) {
      resumeFlybyClock();
      return;
    }
    flightDone = true;
    const sprite = document.createElement("img");
    sprite.src = "assets/cow.svg";
    sprite.alt = "";
    sprite.draggable = false;
    const wrapper = document.createElement("div");
    wrapper.className = "orientation-cow cow-flyby";
    wrapper.setAttribute("aria-hidden", "true");
    const side = clamp(innerWidth * .065, 54, 86);
    const y = clamp(innerHeight * .30, 78, Math.max(78, innerHeight - side - 24));
    wrapper.style.cssText = "left:0;top:" + y + "px;width:" + side + "px;height:" + side + "px";
    wrapper.append(sprite);
    document.body.append(wrapper);
    flight = wrapper;
    const start = -side - 24;
    const end = innerWidth + side + 24;
    const distance = end - start;
    const pose = (p, dy, angle) => "translate3d(" + (start + distance * p) + "px," + dy + "px,0) rotate(" + angle + "deg)";
    const animation = wrapper.animate([
      { transform: pose(0, 34, -12), offset: 0 },
      { transform: pose(.24, -16, -7), offset: .24 },
      { transform: pose(.52, 4, 9), offset: .52 },
      { transform: pose(.78, -21, -8), offset: .78 },
      { transform: pose(1, -3, 5), offset: 1 },
    ], { duration: 3100, easing: "linear", fill: "both" });
    flightAnimation = animation;
    animation.onfinish = () => {
      if (flightAnimation === animation) stopFlyby();
    };
  }
  function resumeFlybyClock() {
    if (flightDone || flightTimer || printing || document.hidden || motion.matches) return;
    flightStartedAt = performance.now();
    flightTimer = setTimeout(flyby, Math.max(0, flightRemaining));
  }
  function syncFlybyClock() {
    if (printing || document.hidden || motion.matches) {
      pauseFlybyClock();
      stopFlyby();
    } else resumeFlybyClock();
  }
  // Start loading the existing tiny sprite before it is needed.
  const flybySprite = new Image();
  flybySprite.src = "assets/cow.svg";
  document.addEventListener("visibilitychange", syncFlybyClock);
  motion.addEventListener("change", syncFlybyClock);
  addEventListener("pagehide", pauseFlybyClock);
  addEventListener("pageshow", syncFlybyClock);
  addEventListener("beforeprint", () => { printing = true; syncFlybyClock(); });
  addEventListener("afterprint", () => { printing = false; syncFlybyClock(); });
  resumeFlybyClock();

  remember();
  startPolling();
  addEventListener("resize", onResize, { passive: true });
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("wheel", interrupt, { passive: true });
  addEventListener("touchstart", interrupt, { passive: true });
  window.screen.orientation?.addEventListener("change", onResize);
  addEventListener("pagehide", () => { reset(); stopPolling(); });
  addEventListener("pageshow", reset);
  addEventListener("beforeprint", () => { reset(); stopPolling(); });
  addEventListener("afterprint", reset);
  document.addEventListener("visibilitychange", reset);
  motion.addEventListener("change", reset);
  document.fonts?.ready.then(remember);
  document.addEventListener("click", event => {
    if (event.target.closest("[data-filter]")) setTimeout(remember, 520);
  });
})();
