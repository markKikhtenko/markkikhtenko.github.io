(() => {
  const intro = document.querySelector(".galaxy:not([hidden])");
  if (!intro) return;

  const canvas = intro.querySelector("canvas");
  const skip = intro.querySelector("button");
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!ctx || motion.matches || location.hash || scrollY) return intro.remove();

  const life = new AbortController();
  const { signal } = life;
  const duration = 6000;
  let frame, timeout;
  function finish() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    life.abort();
    intro.remove();
  }
  intro.onclick = finish;
  for (const event of ["pagehide", "hashchange", "beforeprint", "scroll", "wheel"]) {
    addEventListener(event, finish, { signal, passive: true });
  }
  addEventListener("keydown", (event) => {
    if (["Escape", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      finish();
    }
  }, { signal });
  document.addEventListener("focusin", (event) => {
    if (!intro.contains(event.target)) finish();
  }, { signal });
  motion.addEventListener("change", finish, { signal });

  const tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const lite = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData === true;
  const random = Math.random;
  const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));

  function glow(c, x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  const compactScreen = matchMedia("(max-width: 600px), (pointer: coarse) and (max-width: 900px)");
  const viewport = window.visualViewport;
  let w, h, unit, pixelRatio, compact, orbitTop;
  let pixelBudget = lite ? 850000 : 2000000;
  function resize() {
    compact = compactScreen.matches;
    // Size only the animated canvas to the visual viewport. The opaque
    // overlay must continue to cover the full layout/large viewport,
    // including the area behind Safari's translucent browser controls.
    if (compact && viewport && Math.abs(viewport.scale - 1) < .01 && viewport.height > 0) {
      canvas.style.height = Math.round(viewport.height) + "px";
    } else {
      canvas.style.removeProperty("height");
    }
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    unit = Math.min(w, h);
    orbitTop = Math.max(0, skip.getBoundingClientRect().bottom - rect.top) + 10;
    pixelRatio = Math.min(devicePixelRatio, lite ? 1 : 2, Math.sqrt(pixelBudget / (w * h)));
    const width = Math.max(1, Math.round(w * pixelRatio));
    const height = Math.max(1, Math.round(h * pixelRatio));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
  }
  resize();
  addEventListener("resize", resize, { signal, passive: true });
  viewport?.addEventListener("resize", resize, { signal, passive: true });
  compactScreen.addEventListener("change", resize, { signal });

  function circle(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }

  // Wind several scales of smooth noise around the same axis. Cache the
  // cloudy spiral so the animation only needs to rotate and project it.
  function makeVortex() {
    const size = lite ? 576 : 896;
    const c = galaxyLayer(size);
    const field = Float32Array.from({ length: 256 * 256 }, () => random() - .5);
    function noise(x, y) {
      const i = Math.floor(x), j = Math.floor(y);
      const u = x - i, v = y - j;
      const a = i & 255, b = (i + 1) & 255;
      const m = (j & 255) << 8, n = ((j + 1) & 255) << 8;
      return (field[m + a] * (1 - u) + field[m + b] * u) * (1 - v) +
        (field[n + a] * (1 - u) + field[n + b] * u) * v;
    }
    const pixels = c.createImageData(size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const x = (i / 4 % size) * 2 / size - 1;
      const y = Math.floor(i / 4 / size) * 2 / size - 1;
      const r = Math.sqrt(x * x + y * y);
      if (r >= 1) continue;
      const turn = 3.05 * Math.log(.09 + r) + .21 * noise(x * 7, y * 7);
      const angle = Math.atan2(y, x) + turn;
      const u = 14 * r * Math.cos(angle), v = 14 * r * Math.sin(angle);
      const gas = noise(u, v) + .52 * noise(u * 2, v * 2) +
        .24 * noise(u * 5, v * 5) + .13 * noise(u * 11, v * 11);
      const arm = Math.sin(angle * 5 + gas * 2.2);
      const light = clamp(.68 - r * .86 + .15 * arm + .33 * gas + .055 * Math.cos(angle * 12));
      const hot = Math.exp(-r * 11);
      pixels.data[i] = 9 + 177 * light + 180 * hot;
      pixels.data[i + 1] = 23 + 201 * light + 154 * hot;
      pixels.data[i + 2] = 57 + 213 * light + 95 * hot;
      pixels.data[i + 3] = 255 * ease((1 - r) * 3);
    }
    c.putImageData(pixels, 0, 0);
    return c.canvas;
  }

  const stars = Array.from({ length: lite ? 540 : 1050 }, () => ({
    x: random() - .5, y: random() - .5, depth: random() ** 3,
  }));
  function sky(t) {
    ctx.fillStyle = "#010310";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    for (const { x, y, depth } of stars) {
      const drift = 1 + .26 * t * depth;
      const px = x * w * drift, py = y * h * drift;
      const s = .48 + depth * 1.05;
      ctx.globalAlpha = .6 + .34 * Math.sin(x * 250 + t * 9);
      if (depth > .9) glow(ctx, px, py, 7, "#a3caff99");
      circle(ctx, px, py, s, "#e5f4ff");
    }
    ctx.globalAlpha = 1;
  }

  const ignition = .06;
  function starburst(t, wave) {
    const charge = ease(t / ignition);
    const flash = ease((t - ignition + .012) / .025) * (1 - ease((t - ignition - .013) / .08));
    const light = .12 + .36 * charge + .52 * flash;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 1 - ease((t - .12) / .055);
    glow(ctx, 0, 0, unit * .32 * light, "#4e80ffad");
    glow(ctx, 0, 0, unit * .115 * light, "#beeaff");
    glow(ctx, 0, 0, unit * .052 * light, "#ffffff");
    circle(ctx, 0, 0, unit * (.002 + .005 * charge + .015 * flash), "#fff");
    // Narrow diffraction rays around the source, over the moving dust.
    ctx.save();
    ctx.scale(1, .026);
    glow(ctx, 0, 0, unit * .51 * light, "#88caff");
    ctx.restore();
    ctx.scale(.07, 1);
    glow(ctx, 0, 0, unit * .12 * light, "#76acffab");
    ctx.restore();

    if (wave <= 0 || wave >= 1) return;
    const r = unit * .25 * wave;
    const edge = ctx.createRadialGradient(0, 0, r * .65, 0, 0, r * 1.1);
    edge.addColorStop(0, "#376bff00");
    edge.addColorStop(.71, "#427cff55");
    edge.addColorStop(.78, "#c4efffcc");
    edge.addColorStop(1, "#65acff00");
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = (1 - wave) * .75;
    circle(ctx, 0, 0, r * 1.1, edge);
    ctx.restore();
  }

  let vortex;
  const dust = Array.from({ length: lite ? 400 : 980 }, () => ({
    a: random() * tau, d: random(), s: random(),
  }));
  function tunnel(t, zoom) {
    const wave = 1 - (1 - clamp((t - ignition) / .095)) ** 2;
    if (t < .175) starburst(t, wave);
    if (!wave) return;
    const burst = ease((t - .103) / .115);
    ctx.save();
    const extent = compact ? Math.max(w, h) * .56 : Math.hypot(w, h) * .68;
    const radius = (unit * .24 + extent * burst) * (1 + zoom);
    ctx.globalAlpha = ease((t - .103) / .055);
    ctx.rotate(t * 3.1);
    ctx.drawImage(vortex, -radius, -radius, 2 * radius, 2 * radius);
    ctx.globalCompositeOperation = "lighter";
    ctx.rotate(t * 1.4);
    ctx.globalAlpha *= .36;
    ctx.drawImage(vortex, -.8 * radius, -.8 * radius, 1.6 * radius, 1.6 * radius);
    ctx.globalAlpha = 1;
    // The same particles travel out from the star and then join the spiral.
    const ring = unit * .25 * wave;
    for (const { a, d, s } of dust) {
      const f = (d + 2 - t * .84) % 1;
      const speed = .48 + d * .55 + s ** 4 * .42;
      const r = (1 - burst) * ring * speed + burst * radius * f ** 2 * .7;
      const angle = a + t * 2 + 3 / (.4 + f);
      const x = r * Math.cos(angle), y = r * Math.sin(angle);
      ctx.globalAlpha = (.22 + .7 * s) * (1 - zoom) * ease(wave * 2.5);
      if (wave < 1 && s > .62) {
        const tail = 1 - .38 * (1 - wave);
        ctx.beginPath();
        ctx.moveTo(x * tail, y * tail);
        ctx.lineTo(x, y);
        ctx.strokeStyle = s > .87 ? "#bdeaff" : "#6f8aff";
        ctx.stroke();
      }
      ctx.fillStyle = "#effbff";
      ctx.fillRect(x, y, 1 + s * 1.4, 1 + s * 1.4);
    }
    ctx.globalCompositeOperation = "source-over";
    // Let the rim fade in place before the page becomes readable.
    ctx.globalAlpha = burst * (1 - ease(zoom * 1.5));
    const hole = unit * .068 * ease((t - .2) / .05);
    if (hole > 0) {
      const rim = ctx.createRadialGradient(0, 0, 0, 0, 0, hole * 1.65);
      rim.addColorStop(0, "#010216");
      rim.addColorStop(.51, "#080c38");
      rim.addColorStop(.59, "#4475cb");
      rim.addColorStop(.62, "#fff");
      rim.addColorStop(.72, "#bee7ffcc");
      rim.addColorStop(1, "#c8edff00");
      circle(ctx, 0, 0, hole * 1.65, rim);
    }
    ctx.restore();
  }

  const fly = createIntroPictograms(ctx);

  function revealPage(progress, zoom) {
    // Restore the page just before the overlay begins its intentional fade.
    if (progress >= .14) intro.classList.add("revealing");
    canvas.style.opacity = 1 - zoom;
    skip.style.opacity = 1 - ease(progress / .25);
    intro.style.opacity = 1 - ease((progress - .14) / .86);
    if (progress > .6) intro.style.pointerEvents = "none";
  }

  let elapsed = 0;
  let visibleSince;
  let samples = 0;
  let sampleStart;
  function paint(now) {
    const t = clamp((elapsed + now - visibleSince) / duration);
    if (t >= 1 || !intro.isConnected) return finish();
    const progress = clamp((t - .745) / .255);
    const zoom = ease(progress / .44);
    if (progress > 0) revealPage(progress, zoom);
    frame = requestAnimationFrame(paint);
    if (zoom === 1) return;
    if (++samples === 2) sampleStart = now;
    if (samples === 8 && now - sampleStart > 200 && canvas.width * canvas.height > 750000) {
      pixelBudget = 750000;
      resize();
    }
    // Only soft clouds remain. Keep the page at native resolution.
    if (t >= .8 && pixelBudget > 450000) {
      pixelBudget = 450000;
      resize();
    }
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.translate(w / 2, h / 2);
    sky(t);
    if (!vortex && (samples > 1 || t >= ignition)) vortex = makeVortex();
    tunnel(t, zoom);
    if (t < .83) fly(t, w, h, compact, orbitTop);
  }
  function visibility() {
    if (document.hidden) {
      if (visibleSince !== undefined) elapsed += performance.now() - visibleSince;
      visibleSince = undefined;
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      intro.classList.remove("playing");
    } else if (visibleSince === undefined) {
      visibleSince = performance.now();
      timeout = setTimeout(finish, duration - elapsed + 800);
      intro.classList.add("playing");
      frame = requestAnimationFrame(paint);
    }
  }
  intro.classList.add("ready");
  document.addEventListener("visibilitychange", visibility, { signal });
  visibility();
})();

function galaxyLayer(size) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = size;
  return surface.getContext("2d");
}

// Both launch sequences use the same artwork and five staggered spirals.
function createIntroPictograms(ctx, { spaced = false } = {}) {
  const tau = Math.PI * 2;
  const ease = (x) => {
    const t = Math.max(0, Math.min(1, x));
    return t * t * (3 - 2 * t);
  };
  // Draw the little passenger once, then tumble the sprite along its orbit.
  function drawCow() {
    const c = galaxyLayer(192);
    c.scale(2, 2);
    c.lineWidth = 2.4;
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = "#19162b";
    function shape(path, fill) {
      const p = new Path2D(path);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      c.stroke(p);
    }
    const milk = "#fffaf0", ink = "#29253e", gold = "#ffc758";
    shape("M28 42 Q9 46 12 26", milk);
    shape("M12 30 Q4 27 9 18 Q18 24 12 30Z", ink);
    for (const x of [25, 52]) {
      c.save();
      c.translate(x, 58);
      shape("M0 0 L-7 14 Q-6 18 1 18 L10 3 M12 2 L16 18 Q22 19 24 15 L22 0", milk);
      shape("M-5 10 L4 14 L1 19 L-8 15Z M15 13 L23 11 L25 17 L16 19Z", ink);
      c.restore();
    }
    shape("M18 45 C19 27 64 24 71 43 C82 72 14 78 18 45Z", milk);
    shape("M21 39 Q29 30 43 32 C49 46 32 41 33 51 Q23 58 20 48Z", ink);
    shape("M42 66 Q40 54 51 55 Q60 57 57 64Z", ink);
    shape("M61 55 L69 55 L72 66 L60 66Z", gold);
    shape("M56 24 Q43 22 42 13 Q56 12 61 24 M78 24 Q87 16 93 23 Q90 32 78 30", ink);
    shape("M57 23 Q50 19 56 10 Q57 17 64 19 M74 21 Q81 19 81 12 Q87 22 79 25", gold);
    shape("M51 39 Q48 17 67 18 Q85 18 85 40 Q68 57 51 39Z", milk);
    shape("M69 20 Q81 18 82 32 Q74 42 68 33Z", ink);
    for (const x of [60, 75]) {
      c.fillStyle = milk;
      c.beginPath();
      c.arc(x, 31, 5, 0, tau);
      c.fill();
      c.stroke();
      c.fillStyle = "#141222";
      c.beginPath();
      c.arc(x - 1, 32, 2.4, 0, tau);
      c.fill();
    }
    shape("M49 44 C49 32 87 32 87 44 C87 59 49 59 49 44Z", "#ffacb7");
    shape("M59 43 l1 2 M77 43 l-1 2 M66 49 q2 -3 4 0");
    return c.canvas;
  }
  const cow = drawCow();

  // Names come from the experience and skills sections of the résumé.
  // The paths are small, original pictograms in a 64 by 64 coordinate space.
  const technologies = [
    ["C#", "#be8aff", "M32 3 58 18V46L32 61 6 46V18Z", "M30 23C13 13 10 51 30 41 M39 21 36 42 M48 21 45 42 M34 28H51 M33 35H50"],
    ["LIMS", "#59ffd0", "M22 5H42V11H39V27L56 52Q58 58 51 58H13Q6 58 8 52L25 27V11H22Z", "M19 38Q27 34 32 38T45 38 M26 48H27 M37 45H38"],
    ["MS SQL", "#ff8b89", "M8 14C8 0 56 0 56 14V50C56 64 8 64 8 50Z", "M8 14C8 28 56 28 56 14 M8 26C8 40 56 40 56 26 M8 38C8 52 56 52 56 38"],
    ["Kubernetes", "#68bdff", "M32 2 56 14 62 40 45 61 19 61 2 40 8 14Z", "M32 16A16 16 0 1 1 31.9 16 M32 10V32L49 46 M15 46 32 32 53 24 M11 24 32 32V53"],
    ["GitLab", "#ff915c", "M3 37 12 6 21 25H43L52 6 61 37 32 59Z", "M3 37 21 25 32 59 43 25 61 37"],
    ["Apache Kafka", "#ffc24c", "M27 6a6 6 0 1 0 .1 0 M27 44a6 6 0 1 0 .1 0 M27 21a10 10 0 1 0 .1 0 M50 13a6 6 0 1 0 .1 0 M50 38a6 6 0 1 0 .1 0", "M27 18V21 M27 41V44 M36 26 44 21 M36 36 44 42"],
    ["REST API", "#45f5ff", "M18 10H46L61 32 46 54H18L3 32Z", "M23 24 15 32 23 40 M41 24 49 32 41 40 M36 20 28 44"],
    [".NET", "#bd91ff", "M4 37Q19 -7 33 23T60 27V40Q45 74 31 43T4 48Z", "M9 34Q21 10 32 33T55 35"],
    ["T-SQL", "#7effa9", "M5 10H59V54H5Z", "M5 20H59 M13 15H14 M20 15H21 M16 29 24 36 16 43 M32 43H46"],
    ["CI/CD", "#ff84be", "M4 32C4 10 21 9 32 26 43 9 60 10 60 32S43 55 32 38C21 55 4 54 4 32Z", "M32 32C12 3 4 54 24 40 M32 32C52 61 60 10 40 24"],
    ["1С", "#ffcb4e", "M32 3A29 29 0 1 1 31.9 3", "M14 24 23 20V44 M49 22C26 14 26 50 49 42"],
    ["ERP", "#ff9484", "M5 21 32 5 59 21V55H5Z", "M16 55V31H48V55 M16 39H48 M16 47H48 M29 19H35"],
    ["MES", "#6aece1", "M4 55V29L22 18V29L40 18V29H45L48 7H56L60 55Z", "M14 40H19 M28 40H33 M42 40H47"],
    ["IAM", "#93a5ff", "M32 4 55 12V32Q55 48 32 60 9 48 9 32V12Z", "M32 21a6 6 0 1 0 .1 0 M32 33V43"],
    ["DevOps", "#ffbc6b", "M8 29A24 24 0 0 1 48 14L56 7V28H35L42 21A14 14 0 0 0 18 29Z M56 35A24 24 0 0 1 16 50L8 57V36H29L22 43A14 14 0 0 0 46 35Z"],
    ["UML", "#ff90dd", "M5 6H42V30H5Z M23 38H59V59H23Z", "M5 16H42 M23 47H59 M14 30V49H23 M49 38V18H42"],
    ["C4", "#76ecff", "M32 3 58 17V46L32 61 6 46V17Z", "M6 17 32 32 58 17 M32 32V61 M19 10 45 25V53 M45 10 19 25V53"],
    ["BPMN", "#a9f56f", "M32 6 58 32 32 58 6 32Z", "M21 32H43 M32 21V43"],
    ["Draw.io", "#ff9452", "M22 5H42V22H22Z M3 41H23V58H3Z M41 41H61V58H41Z", "M32 22V31 M13 41V31H51V41"],
    ["MS Visio", "#6abfff", "M24 7H58V56H24Z M3 19H38V51H3Z", "M13 26 20 44 28 26 M47 18H50 M47 29H50 M47 40H50"],
    ["Visual Studio", "#d599ff", "M4 19 12 13 25 25 46 5 60 10V54L46 59 25 39 12 51 4 45 16 32Z", "M33 32 46 21V43Z"],
    ["АСУ ТП", "#52efd8", "M5 8H59V47H5Z M22 48H42V56H22Z", "M11 30H19L25 18 33 39 40 25 45 30H53"],
    ["КИПиА", "#ffc856", "M32 7A25 25 0 1 1 31.9 7", "M14 32A18 18 0 0 1 50 32 M32 34 43 23 M25 45H39"],
    ["HLD / LLD", "#ff95b1", "M12 5H40L53 18V59H12Z", "M40 5V18H53 M22 27H43 M22 36H43 M22 45H34"],
  ];

  function makeSymbol([name, color, shape, detail]) {
    const c = galaxyLayer(320);
    c.translate(160, 128);
    c.scale(3.2, 3.2);
    c.save();
    c.translate(-32, -32);
    c.lineJoin = c.lineCap = "round";
    const path = new Path2D(shape);
    c.strokeStyle = "#030922";
    c.lineWidth = 5;
    c.stroke(path);
    c.fillStyle = "#091435";
    c.fill(path);
    c.strokeStyle = color;
    c.lineWidth = 2.8;
    c.stroke(path);
    if (detail) {
      c.lineWidth = 3.5;
      c.stroke(new Path2D(detail));
    }
    c.restore();
    c.textAlign = "center";
    c.font = "900 15px Arial, sans-serif";
    c.lineJoin = "round";
    c.lineWidth = 4;
    c.strokeStyle = "#040a24";
    c.strokeText(name, 0, 50, 93);
    c.fillStyle = "#ffffff";
    c.fillText(name, 0, 50, 93);
    return c.canvas;
  }
  const symbols = technologies.map(makeSymbol);
  symbols.push(cow);

  // Keep the entire rotating sprite inside the mobile viewport, including
  // its caption. Reserve the top control area before calculating the ellipse.
  function compactOrbit(depth, angle, width, height, top) {
    const safeTop = Math.min(top, height * .3);
    const side = Math.min(width * .29, height * .23, 112) * (.16 + depth) * ease(depth / .35) * (spaced ? .86 : 1);
    const padding = side * Math.SQRT1_2 + 10;
    const rx = Math.max(0, width / 2 - padding);
    const ry = Math.max(0, height / 2 - Math.max(padding, safeTop + side * Math.SQRT1_2));
    const distance = depth ** 1.34;
    return {
      x: rx * distance * Math.cos(angle),
      y: ry * distance * Math.sin(angle),
      side,
    };
  }

  // Draw distant objects first. Closing the spiral also reduces their
  // projected size, leaving the foreground labels readable.
  return function fly(t, w, h, compact, orbitTop) {
    // Fit two waves at a time between the galaxy's top and bottom controls.
    const narrow = compact && spaced;
    const interval = narrow ? .107 : .091;
    const travel = narrow ? .206 : .269;
    const rowTurn = narrow ? .14 : .43;
    for (let i = 0; i < symbols.length; i++) {
      const row = Math.floor(i / 5);
      const lane = i % 5;
      const p = (t - .15 - row * interval - lane * .009) / travel;
      if (p <= 0 || p >= 1) continue;
      const depth = 1 - p;
      const a = lane * tau / 5 + row * rowTurn + .12 + p * 1.12 + p ** 3 * 2.1;
      const distance = .75 * depth ** 1.34;
      const { x, y, side } = compact
        ? compactOrbit(depth, a, w, h, orbitTop)
        : {
          x: w * distance * Math.cos(a),
          y: h * distance * Math.sin(a),
          side: Math.min(w * .35, h * .32) * (.16 + depth) * ease(depth / .35),
        };
      const passenger = symbols[i] === cow;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(passenger ? -.7 + p * tau : Math.sin(i * 7 + p * 4) * .32 + p ** 5 * 1.9);
      ctx.globalAlpha = ease(depth / .32) * (narrow ? ease(p / .08) : 1);
      ctx.imageSmoothingQuality = "medium";
      ctx.drawImage(symbols[i], -side / 2, -side / 2, side, side);
      ctx.restore();
    }
  };
}
