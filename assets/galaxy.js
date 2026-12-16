(() => {
  const intro = document.querySelector(".galaxy:not([hidden])");
  if (!intro) return;

  const canvas = intro.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!ctx || motion.matches || location.hash || document.hidden || scrollY) return intro.remove();

  const life = new AbortController();
  const { signal } = life;
  const timeout = setTimeout(finish, 4500);
  let frame;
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
  document.addEventListener("visibilitychange", finish, { signal });
  motion.addEventListener("change", finish, { signal });

  const tau = Math.PI * 2;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const lite = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData === true;
  const random = Math.random;
  const scatter = () => random() + random() + random() - 1.5;

  function layer(size) {
    const surface = document.createElement("canvas");
    surface.width = surface.height = size;
    return surface.getContext("2d");
  }
  function glow(c, x, y, radius, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, color);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  // Bake the clumps of gas and stars once in the plane of the spiral.
  function spiral() {
    const size = lite ? 960 : 1440;
    const c = layer(size);
    const clouds = ["#344ac418", "#b779ff18"].map((color) => {
      const cloud = layer(96);
      glow(cloud, 48, 48, 48, color);
      glow(cloud, 48, 48, 24, "#89ccff24");
      return cloud.canvas;
    });
    c.translate(size / 2, size / 2);
    c.scale(size / 1500, size / 1500);
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < 1800; i++) {
      const r = 66 + random() * 610;
      const angle = i % 4 * tau / 4 - 2.85 * Math.log(r / 350) + scatter() * .48;
      const x = r * Math.cos(angle);
      const y = r * Math.sin(angle);
      const width = 8 + random() * (22 + r * .05);
      c.globalAlpha = clamp((720 - r) / 310) * (i % 2 ? .32 : 1) * Math.min(1, r / 230);
      c.drawImage(clouds[i % 3 ? 0 : 1], x - 2 * width, y - 2 * width, 4 * width, 4 * width);
      c.fillStyle = i % 9 ? "#b1d6ff" : "#ffd3bd";
      for (let j = 0; j < 20; j++) {
        const s = .4 + random() ** 5 * 1.6;
        c.fillRect(x + scatter() * width * 2, y + scatter() * width * 2, s, s);
      }
    }
    return c.canvas;
  }

  const disc = spiral();
  const stars = Array.from({ length: lite ? 500 : 1100 }, () => ({
    x: random() - .5, y: random() - .5, depth: random() ** 4,
  }));
  const streams = Array.from({ length: lite ? 240 : 560 }, () => ({
    phase: random() * tau, distance: random(), light: random(),
  }));
  const sky = layer(256);
  glow(sky, 128, 128, 128, "#242063");
  const tilt = -.3;
  let w, h, radius, flat, core, pixelRatio;
  let pixelBudget = lite ? 850000 : 2000000;
  function resize() {
    w = intro.clientWidth;
    h = intro.clientHeight;
    pixelRatio = Math.min(devicePixelRatio, lite ? 1 : 2, Math.sqrt(pixelBudget / (w * h)));
    canvas.width = Math.round(w * pixelRatio);
    canvas.height = Math.round(h * pixelRatio);
    radius = Math.min(w * .72, h * .85);
    flat = Math.max(.54, Math.min(.95, h / w * .82));
    core = Math.min(w, h) * .093;
  }
  resize();
  addEventListener("resize", resize, { signal });

  function drawSky(t, zoom) {
    ctx.fillStyle = "#030510";
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.drawImage(sky.canvas, -radius, -radius, radius * 2, radius * 2);
    for (const { x, y, depth } of stars) {
      const scale = 1 + depth * (.09 * t + zoom);
      const px = x * w * scale;
      const py = y * h * scale;
      const s = .65 + depth * 1.35;
      ctx.globalAlpha = .5 + .35 * Math.sin(x * 123 + t * 5);
      if (depth > .93) glow(ctx, px, py, 9, "#779fffaa");
      ctx.fillStyle = "#d9e7ff";
      ctx.fillRect(px, py, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function drawSpiral(t, pull) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(radius, radius * flat);
    ctx.globalCompositeOperation = "lighter";
    ctx.save();
    ctx.rotate(.1 + t * .6 + pull * .8);
    ctx.drawImage(disc, -1, -1, 2, 2);
    ctx.restore();
    for (const { phase, distance, light } of streams) {
      const r = .1 + ((distance + 1 - t * .2) % 1) ** 2 * .8;
      const a = phase + (t + pull) / r;
      ctx.strokeStyle = light < .8 ? "#a3c6ff" : "#ffcca8";
      ctx.globalAlpha = light * (1 - r) * .8;
      ctx.lineWidth = (light + .5) / radius;
      ctx.beginPath();
      ctx.arc(0, 0, r, a, a + .012 / r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHole(t) {
    ctx.save();
    ctx.rotate(tilt);
    ctx.scale(core, core);
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, 0, 0, 3.8, "#7540af55");
    glow(ctx, 0, 0, 2.2, "#ff995588");
    ctx.save();
    ctx.scale(1, .2);
    glow(ctx, 0, 0, 5, "#ffa45699");
    ctx.restore();
    // Hot stream behind the shadow, then the near side across its lower edge.
    for (const near of [false, true]) {
      if (near) {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "source-over";
        const ring = ctx.createRadialGradient(0, 0, .8, 0, 0, 1.45);
        for (const [stop, color] of [
          [0, "#01020a"], [.25, "#090313"], [.29, "#713642"], [.31, "#fffceb"],
          [.36, "#ffd89a"], [.5, "#ff934c99"], [1, "transparent"],
        ]) ring.addColorStop(stop, color);
        ctx.fillStyle = ring;
        ctx.fillRect(-1.5, -1.5, 3, 3);
        ctx.globalCompositeOperation = "lighter";
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(-5, 0, 10, near ? 2 : -2);
      ctx.clip();
      for (let i = 0; i < 150; i++) {
        const r = 1.09 + (i / 150) ** 2 * 3.3;
        const phase = i * 2.4 + t * 18 / r;
        ctx.lineWidth = .005 + .019 / r;
        ctx.strokeStyle = i % 4 ? "#ff9c66" : "#fff3c9";
        ctx.globalAlpha = .83 / r;
        ctx.beginPath();
        ctx.ellipse(0, 0, r, .15 * r + .38 / r, 0, phase, phase + 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Draw the little passenger once, then tumble the sprite along its orbit.
  function drawCow() {
    const c = layer(192);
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
  const names = [
    "Kafka", ".NET", "REST API", "C#", "MS SQL", "LLM", "LIMS", "TFS",
    "MES", "Codex", "1С ERP", "MDM", "I-LDS", "IAM", "T-SQL", "CI/CD",
    "Сфера", "Node.js", "КИПиА", "Git", "DevSecOps", "АСУ ТП", "LM Studio", "JS",
  ];
  function drawTech(t) {
    const compact = w < 680 || h < 480;
    const count = compact ? 6 : 8;
    const size = Math.max(13, Math.min(w * .018, h * .026, 23));
    const aspect = Math.max(flat, Math.min(1.38, h / w * .72));
    const verticalExtent = Math.hypot(Math.sin(tilt), aspect * Math.cos(tilt));
    const orbit = Math.min(w * .41, (h * .44 - size - 16) / verticalExtent);
    // On short screens enter from the right, below the skip button.
    const cowAngle = h < 480 ? -.2 : compact ? -1.85 : -Math.PI / 2;
    // Each wave takes the outside lane as the previous one spirals inward.
    for (let i = 0; i <= names.length; i++) {
      const passenger = i === names.length;
      const wave = Math.floor(i / count);
      const duration = passenger ? .43 : compact ? .34 : .47;
      const arrival = passenger ? .84 : .78 - (names.length / count - 1 - wave) *
        (compact ? .17 : .21) + (i % 2) * .018;
      const start = arrival - duration;
      const u = (t - start) / duration;
      if (u <= 0 || u >= 1) continue;
      const position = (time) => {
        const p = clamp((time - start) / duration);
        const pull = passenger ? p ** 5 : .48 * p + .52 * p ** 3;
        const r = orbit * (1 - pull) + (passenger ? 0 : core * pull);
        const phase = passenger ? cowAngle : i * tau / count + .26 - wave * .22;
        const a = phase + time * 1.65 + p ** 4 * 1.5;
        return [r * Math.cos(a), r * Math.sin(a) * aspect];
      };
      const [x, y] = position(t);
      const fade = clamp(u * 8) * clamp((1 - u) * 6);
      ctx.save();
      ctx.rotate(tilt);
      ctx.globalAlpha = fade;
      let prev = [x, y];
      for (let j = 0; j < 18; j++) {
        ctx.beginPath();
        ctx.moveTo(...prev);
        prev = position(t - (j + 1) * duration * Math.min(.014, u / 18));
        ctx.lineTo(...prev);
        ctx.strokeStyle = `rgba(182,210,255,${(18 - j) / 23})`;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.translate(x, y);
      ctx.rotate(-tilt);
      if (passenger) {
        const side = size * 3.9 * fade;
        ctx.rotate(-.35 + u * tau);
        ctx.shadowColor = "#92b6ff";
        ctx.shadowBlur = 10;
        ctx.drawImage(cow, -side / 2, -side / 2, side, side);
        ctx.restore();
        continue;
      }
      ctx.scale(.45 + .55 * fade, .45 + .55 * fade);
      glow(ctx, 0, 0, 18, "#7caeff");
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, tau);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.font = `700 ${size}px Manrope, sans-serif`;
      ctx.shadowColor = "#010315";
      ctx.shadowBlur = 7;
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#080d2a99";
      ctx.strokeText(names[i], 0, -12);
      ctx.fillText(names[i], 0, -12);
      ctx.restore();
    }
  }

  const title = intro.querySelector(".galaxy-title");
  const start = performance.now();
  let samples = 0;
  let sampleStart;
  function paint(now) {
    const t = clamp((now - start) / 3800);
    if (t >= 1 || !intro.isConnected) return finish();
    // Drop the resolution once if the first few frames are slow.
    if (++samples === 2) sampleStart = now;
    if (samples === 8 && now - sampleStart > 200 && canvas.width * canvas.height > 750000) {
      pixelBudget = 750000;
      resize();
    }
    const pull = clamp((t - .59) / .41) ** 3;
    const zoom = clamp((t - .83) / .17) ** 3;
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.translate(w / 2, h / 2);
    drawSky(t, zoom);
    ctx.translate(0, -h * .04 * (1 - zoom));
    const scale = .94 + .12 * t + zoom * Math.hypot(w, h) / core * .6;
    ctx.scale(scale, scale);
    drawSpiral(t, pull);
    drawHole(t);
    drawTech(t);
    if (zoom > 0) {
      ctx.globalCompositeOperation = "destination-out";
      const edge = core * Math.min(.95, zoom * 6);
      const opening = ctx.createRadialGradient(0, 0, edge * .75, 0, 0, edge);
      opening.addColorStop(0, "#000");
      opening.addColorStop(1, "transparent");
      ctx.fillStyle = opening;
      ctx.fillRect(-edge, -edge, edge * 2, edge * 2);
      ctx.globalCompositeOperation = "source-over";
    }
    title.style.setProperty("--progress", Math.min(1, t / .86));
    title.style.opacity = 1 - clamp((t - .86) / .05);
    intro.style.opacity = 1 - clamp((t - .93) / .07);
    frame = requestAnimationFrame(paint);
  }
  paint(start);
  intro.classList.add("playing");
})();
