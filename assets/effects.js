// The page is static after render(). Run only while mounted, including bfcache restores.
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");

function mountEffects() {
  const life = new AbortController();
  const { signal } = life;
  const passive = { passive: true, signal };
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const art = hero.querySelector(".hero-art");
  const timeline = document.querySelector(".timeline");
  const steps = [...timeline.querySelectorAll(".step")];
  const meter = document.querySelector(".scroll-meter");
  const links = [...document.querySelectorAll(".navlinks a")];
  const sections = links.map((link) => document.querySelector(link.hash));
  const vertical = matchMedia("(max-width: 960px)");
  const mouse = matchMedia("(any-hover: hover) and (any-pointer: fine)");
  const lite = navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData === true;
  root.classList.toggle("lite", lite);
  if (innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";

  let scrollFrame = 0;
  let timelineVisible = false;
  function onScroll() {
    if (!scrollFrame && !document.hidden) scrollFrame = requestAnimationFrame(progress);
  }
  function progress() {
    scrollFrame = 0;
    const max = root.scrollHeight - innerHeight;
    const end = scrollY >= max - 2;
    const index = end ? links.length - 1 :
      sections.findLastIndex((section) => section.getBoundingClientRect().top <= innerHeight * 0.35);
    let current = -1;
    if (vertical.matches && timelineVisible) {
      const center = innerHeight * 0.52;
      const distances = steps.map((step) => {
        const rect = step.getBoundingClientRect();
        return Math.abs(rect.top + rect.height / 2 - center);
      });
      current = distances.indexOf(Math.min(...distances));
    }
    steps.forEach((step, i) => step.classList.toggle("near", current === i));
    links.forEach((link, i) => {
      if (link.classList.toggle("active", i === index)) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    meter.style.transform = `scaleX(${max > 0 ? Math.max(0, Math.min(1, scrollY / max)) : 0})`;
  }
  addEventListener("scroll", onScroll, passive);
  addEventListener("resize", onScroll, passive);
  const resize = new ResizeObserver(onScroll);
  resize.observe(document.body);

  const viewport = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const el = entry.target;
      el.classList.toggle("offscreen", !entry.isIntersecting);
      if (el === timeline) timelineVisible = entry.isIntersecting;
      if (!entry.isIntersecting && active === el) leave();
    }
    onScroll();
  });
  viewport.observe(hero);
  viewport.observe(timeline);

  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.remove("waiting");
      target.classList.add("entered");
      reveal.unobserve(target);
    }
  });
  if (!motionPreference.matches) {
    document.querySelectorAll(
      ".metric,.award,.sectionhead,.group-header,.case,.timeline,.stage,.skill,.contact",
    ).forEach((el) => {
      if (el.classList.contains("entered")) return;
      const item = el.closest(".step") || el;
      const siblings = [...item.parentElement.children];
      const index = siblings.indexOf(item);
      const delay = item.matches(".step") ? index * (vertical.matches ? 45 : 88)
        : item.matches(".case,.skill,.metric") ? (index % 4) * 55 : 0;
      item.style.setProperty("--delay", delay + "ms");
      el.classList.add("waiting");
      reveal.observe(el);
    });
  }

  // At most one surface tracks the pointer. Read geometry before writing styles.
  let active = null;
  let frame = 0;
  let lastTime = 0;
  let x, y, targetX, targetY;
  const set = (el, name, value) => el.style.setProperty(name, value);
  function paint(time) {
    frame = 0;
    const rect = active.getBoundingClientRect();
    const mix = 1 - Math.exp(-Math.min(time - lastTime, 64) / 72);
    lastTime = time;
    x += (targetX - x) * mix;
    y += (targetY - y) * mix;
    const dx = x - rect.left;
    const dy = y - rect.top;
    if (active === timeline) {
      set(timeline, "--mx", dx.toFixed(1) + "px");
      const pos = dx / rect.width * steps.length;
      steps.forEach((step, i) => {
        const distance = Math.abs(pos - i - 0.5);
        const power = Math.exp(-2 * distance ** 2).toFixed(3);
        if (step.style.getPropertyValue("--power") !== power)
          set(step, "--power", power);
      });
    } else {
      const surface = active === hero ? art : active;
      const bounds = active === hero ? art.getBoundingClientRect() : rect;
      set(surface, "--mx", (x - bounds.left).toFixed(1) + "px");
      set(surface, "--my", (y - bounds.top).toFixed(1) + "px");
      if (active === hero) {
        set(art, "--px", ((dx / rect.width - 0.5) * 17).toFixed(2) + "px");
        set(art, "--py", ((dy / rect.height - 0.5) * 14).toFixed(2) + "px");
      }
    }
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.25)
      frame = requestAnimationFrame(paint);
  }
  function leave() {
    if (!active) return;
    cancelAnimationFrame(frame);
    frame = 0;
    active.classList.remove("lit");
    if (active === timeline) steps.forEach((step) => step.style.removeProperty("--power"));
    if (active === hero) {
      art.style.removeProperty("--px");
      art.style.removeProperty("--py");
    }
    active = null;
  }
  function move(event) {
    const el = event.currentTarget;
    if (event.pointerType === "touch" || !mouse.matches || document.hidden ||
        motionPreference.matches || lite || (el === timeline && vertical.matches)) return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (active !== el) {
      leave();
      active = el;
      x = targetX;
      y = targetY;
      lastTime = performance.now();
      active.classList.add("lit");
    }
    if (!frame) frame = requestAnimationFrame(paint);
  }
  document.querySelectorAll(".hero,.metric,.award,.case,.timeline,.skill,.contact").forEach((el) => {
    el.addEventListener("pointermove", move, passive);
    el.addEventListener("pointerleave", leave, passive);
    el.addEventListener("pointercancel", leave, passive);
  });
  function visibility() {
    root.classList.toggle("paused", document.hidden);
    if (document.hidden) {
      leave();
      cancelAnimationFrame(scrollFrame);
      scrollFrame = 0;
    } else onScroll();
  }
  document.addEventListener("visibilitychange", visibility, { signal });
  for (const query of [motionPreference, vertical, mouse]) query.addEventListener("change", leave, { signal });
  addEventListener("blur", leave, { signal });
  visibility();
  addEventListener("pagehide", () => {
    life.abort();
    cancelAnimationFrame(scrollFrame);
    leave();
    viewport.disconnect();
    resize.disconnect();
    reveal.disconnect();
  }, { once: true });
}

addEventListener("pageshow", (event) => {
  if (event.persisted) mountEffects();
});
