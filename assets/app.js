const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const arrow =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 19 19 5M8 5h11v11"/></svg>';
function detail(c, printing = false) {
  let html = "";
  if (!printing)
    html += `<div class="eyebrow">${esc(c.type)}</div><h2 id="dialogTitle">${esc(c.title)}</h2><p>${esc(c.summary)}</p>`;
  if (c.metrics)
    html += `<div class="detail-metrics">${c.metrics.map(([v, l]) => `<div class="detail-metric"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join("")}</div>`;
  html += `<div class="detail-section"><h4>Контекст</h4><p>${esc(c.context)}</p></div><div class="detail-section"><h4>Моя роль</h4><p>${esc(c.role)}</p></div><div class="detail-section"><h4>Что конкретно делал</h4><ul>${c.work.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  if (c.diagram)
    html += `<div class="detail-section"><h4>Концептуальная схема</h4><div class="schematic" aria-label="Упрощенная схема взаимодействия">${c.diagram.map(([v, t]) => (t === "link" ? `<div class="connector"><b>↔</b>${esc(v)}</div>` : `<div class="node ${t === "core" ? "core" : ""}">${esc(v)}</div>`)).join("")}</div></div>`;
  if (c.extra)
    html += `<div class="detail-section"><h4>Охват</h4><p>${esc(c.extra)}</p></div>`;
  html += `<div class="detail-section outcome"><h4>Результат</h4><p>${esc(c.result)}</p></div>`;
  if (c.sources)
    html += `<div class="detail-section"><h4>Публичные источники</h4><div class="source-links">${c.sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join("")}</div></div>`;
  if (c.note) html += `<p class="detail-note">${esc(c.note)}</p>`;
  return html;
}
function render() {
  $("#projectGroups").innerHTML = groups
    .map(
      (g) =>
        `<section class="group" data-group="${g.id}" aria-labelledby="group-${g.id}"><div class="group-header"><div class="group-index">${g.number}</div><div><h3 id="group-${g.id}">${esc(g.title)}</h3><p>${esc(g.subtitle)}</p></div><div class="period">${esc(g.period)}</div></div><div class="cards">${cases
          .filter((c) => c.group === g.id)
          .map(
            (c) =>
              `<article id="case-${c.id}" class="case ${c.feature ? "feature" : ""}" data-id="${c.id}"><div class="case-inner"><div class="case-top"><span class="index">CASE ${c.num}</span><span class="case-type ${c.id === "balakovo" ? "gold" : ""}">${esc(c.type)}</span></div><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p><div class="tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><div class="case-bottom"><span class="case-metric">${esc(c.metric)}</span><button class="open-case" data-open="${c.id}" aria-label="Открыть кейс: ${esc(c.title)}">Подробнее ${arrow}</button></div></div><div class="case-detail-print">${detail(c, true)}</div></article>`,
          )
          .join("")}</div></section>`,
    )
    .join("");
  applyFilter("all");
}
let currentFilter = "all",
  activeCase = null,
  lastFocus = null;
const dialog = $("#caseDialog");
function applyFilter(f) {
  currentFilter = f;
  let shown = 0;
  document
    .querySelectorAll(".filter")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.filter === f)),
    );
  document.querySelectorAll(".case").forEach((el) => {
    const c = cases.find((x) => x.id === el.dataset.id);
    const yes = f === "all" || c.cat.includes(f);
    el.classList.toggle("hidden", !yes);
    if (yes) shown++;
  });
  document
    .querySelectorAll(".group")
    .forEach((g) =>
      g.classList.toggle("hidden", !g.querySelector(".case:not(.hidden)")),
    );
  $("#count").textContent = `${shown} / ${cases.length} кейсов`;
}
function openCase(id, fromHash = false) {
  const c = cases.find((x) => x.id === id);
  if (!c) return;
  lastFocus = document.activeElement;
  activeCase = id;
  $("#dialogLabel").textContent =
    `CASE ${c.num} / ${groups.find((g) => g.id === c.group).title}`;
  const visible = cases.filter(
    (x) => currentFilter === "all" || x.cat.includes(currentFilter),
  );
  const i = visible.findIndex((x) => x.id === id);
  $("#dialogContent").innerHTML =
    detail(c) +
    `<div class="dialog-controls">${i > 0 ? `<button class="button" data-open="${visible[i - 1].id}">← Предыдущий</button>` : ""}${i >= 0 && i < visible.length - 1 ? `<button class="button" data-open="${visible[i + 1].id}">Следующий →</button>` : ""}<button class="button" id="copyCase">Копировать описание</button></div>`;
  if (!dialog.open) {
    dialog.showModal();
    document.body.style.overflow = "hidden";
  }
  dialog.scrollTop = 0;
  $("#closeDialog").focus();
  if (!fromHash) {
    try {
      history.replaceState(null, "", "#case-" + id);
    } catch {}
  }
}
function closeCase() {
  if (dialog.open) dialog.close();
}
dialog.addEventListener("close", () => {
  document.body.style.overflow = "";
  activeCase = null;
  if (location.hash.startsWith("#case-")) {
    try {
      history.replaceState(null, "", "#projects");
    } catch {}
  }
  if (lastFocus && document.contains(lastFocus))
    lastFocus.focus({ preventScroll: true });
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      closeCase();
  }
});
let toastTimer;
function toast(t) {
  const el = $("#toast");
  el.textContent = t;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
async function copyText(t) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(t);
    } else {
      const el = document.createElement("textarea");
      el.value = t;
      el.style.cssText = "position:fixed;opacity:0;left:0;top:0";
      (dialog.open ? dialog : document.body).append(el);
      el.select();
      if (!document.execCommand("copy")) throw Error("copy");
      el.remove();
    }
    toast("Описание скопировано");
  } catch {
    toast("Не удалось скопировать. Выделите текст вручную.");
  }
}
document.addEventListener("click", (e) => {
  const f = e.target.closest("[data-filter]");
  if (f) applyFilter(f.dataset.filter);
  const o = e.target.closest("[data-open]");
  if (o) openCase(o.dataset.open);
  if (e.target.closest("#copyCase")) {
    const c = cases.find((x) => x.id === activeCase);
    if (c)
      copyText(
        `${c.title}\n${c.role}\n\nКонтекст: ${c.context}\n\nЛичный вклад:\n${c.work.map((x) => "• " + x).join("\n")}\n\nРезультат: ${c.result}\n${c.note || ""}`,
      );
  }
});
$("#closeDialog").addEventListener("click", closeCase);
$("#printBtn").addEventListener("click", () => window.print());
window.addEventListener("hashchange", () => {
  if (location.hash.startsWith("#case-"))
    openCase(location.hash.slice(6), true);
  else if (dialog.open) closeCase();
});
render();
if (location.hash.startsWith("#case-")) openCase(location.hash.slice(6), true);
if ("IntersectionObserver" in window) {
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting)
          document
            .querySelectorAll(".navlinks a")
            .forEach((a) =>
              a.classList.toggle(
                "active",
                a.getAttribute("href") === "#" + en.target.id,
              ),
            );
      });
    },
    { rootMargin: "-20% 0px -65% 0px" },
  );
  ["projects", "career", "skills", "contact"].forEach((id) =>
    obs.observe(document.getElementById(id)),
  );
}

// Progressive motion: content remains visible without motion support, or reduced-motion preference.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const meter = document.querySelector(".scroll-meter");
  let raf = 0;
  function progress() {
    raf = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    meter.style.transform = `scaleX(${max > 0 ? Math.max(0, Math.min(1, scrollY / max)) : 0})`;
  }
  addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(progress);
    },
    { passive: true },
  );
  addEventListener("resize", progress);
  progress();
  if (!reduced.matches && "IntersectionObserver" in window) {
    document.body.classList.add("motion-ready");
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in-view");
            obs.unobserve(e.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px 24px 0px" },
    );
    document
      .querySelectorAll(
        ".metric,.award,.sectionhead,.group-header,.case,.step,.skill,.contact",
      )
      .forEach((el, i) => {
        el.classList.add("enter");
        el.style.setProperty("--delay", `${(i % 3) * 55}ms`);
        if (
          el.getBoundingClientRect().top < innerHeight - 20 &&
          el.getBoundingClientRect().bottom >= 0
        )
          el.classList.add("in-view");
        else obs.observe(el);
      });
    document.querySelectorAll(".case").forEach((el) => {
      el.addEventListener(
        "pointermove",
        (ev) => {
          if (ev.pointerType === "touch") return;
          const r = el.getBoundingClientRect();
          el.style.setProperty("--mx", `${ev.clientX - r.left}px`);
          el.style.setProperty("--my", `${ev.clientY - r.top}px`);
        },
        { passive: true },
      );
    });
  }
  const previousApply = applyFilter;
  applyFilter = function (f) {
    previousApply(f);
    document.querySelectorAll(".case:not(.hidden)").forEach((el, i) => {
      el.classList.add("in-view");
      el.classList.remove("filter-in");
      if (!reduced.matches) {
        void el.offsetWidth;
        el.classList.add("filter-in");
        el.style.animationDelay = `${Math.min(i, 5) * 35}ms`;
      }
    });
    document
      .querySelectorAll(".group:not(.hidden) .group-header")
      .forEach((el) => el.classList.add("in-view"));
    progress();
  };
  const previousOpen = openCase;
  openCase = function (id, fromHash = false) {
    const wasOpen = dialog.open;
    previousOpen(id, fromHash);
    if (wasOpen && !reduced.matches) {
      const el = $("#dialogContent");
      el.classList.remove("case-swap");
      void el.offsetWidth;
      el.classList.add("case-swap");
    }
  };
})();
