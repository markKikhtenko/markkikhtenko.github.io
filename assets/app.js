// Analytics is optional: blocked or unavailable tracking must not affect the site.
const analyticsPending = [];
function trackPortfolioEvent(path, title) {
  if (location.hostname !== "markkikhtenko.github.io") return;
  const event = { path, title, event: true };
  if (typeof window.goatcounter?.count === "function") {
    try { window.goatcounter.count(event); } catch {}
  } else if (analyticsPending.length < 50) {
    analyticsPending.push(event);
  }
}
function flushPortfolioAnalytics() {
  if (typeof window.goatcounter?.count !== "function") return;
  for (const event of analyticsPending.splice(0)) {
    try { window.goatcounter.count(event); } catch {}
  }
}
document.getElementById("portfolio-analytics")?.addEventListener("load", flushPortfolioAnalytics);
document.getElementById("portfolio-analytics")?.addEventListener("error", () => { analyticsPending.length = 0; });

const $ = (s) => document.querySelector(s);
const arrow =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 19 19 5M8 5h11v11"/></svg>';
function render() {
  $("#projectGroups").innerHTML = groups
    .map(
      (g) =>
        `<section class="group" data-group="${g.id}" aria-labelledby="group-${g.id} role-${g.id}"><div class="group-header"><div class="group-index">${g.number}</div><div><h3 tabindex="-1" id="group-${g.id}">${esc(g.title)}</h3><p id="role-${g.id}">${esc(g.subtitle)}</p></div><div class="period">${esc(g.period)}</div></div><div class="cards">${cases
          .filter((c) => c.group === g.id)
          .map(
            (c) =>
              `<article id="case-${c.id}" class="case ${c.cat.includes("architecture") ? "architecture-case" : ""} ${c.feature ? "feature" : ""}" data-id="${c.id}"><div class="case-inner"><div class="case-top"><span class="index">CASE ${c.num}</span><span class="case-type ${c.id === "balakovo" ? "gold" : ""}">${esc(c.type)}</span></div><h3>${esc(c.title)}</h3><p>${esc(c.summary)}</p><div class="tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><div class="case-bottom"><span class="case-metric">${esc(c.metric)}</span><button class="open-case" data-open="${c.id}" aria-label="Подробнее о кейсе ${esc(c.title)}">Подробнее ${arrow}</button></div></div><div class="case-detail-print">${detail(c, true)}</div></article>`,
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
  if (!dialog.open) lastFocus = document.activeElement;
  else if (!motionPreference.matches)
    $("#dialogContent").animate(
      [{ opacity: 0.15, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
      { duration: 360, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  const isNewCase = !dialog.open || activeCase !== id;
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
    document.documentElement.classList.add("dialog-open");
    dialog.append($("#toast"));
  }
  dialog.scrollTop = 0;
  $("#closeDialog").focus();
  if (isNewCase) trackPortfolioEvent("case-" + c.id, "CASE " + c.num + " · " + c.title);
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
  document.documentElement.classList.remove("dialog-open");
  document.body.append($("#toast"));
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
const projectList = $("#projectGroups");
let fading;
function changeFilter(filter) {
  fading?.cancel();
  if (currentFilter === filter) return;
  if (motionPreference.matches) return applyFilter(filter);

  fading = projectList.animate({ opacity: [1, 0] }, 150);
  fading.onfinish = () => {
    applyFilter(filter);
    projectList.animate(
      [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
      { duration: 330, easing: "cubic-bezier(.22,1,.36,1)" },
    );
  };
}

let highlightTimer;
function visitStage(link) {
  fading?.cancel();
  const heading = $(link.hash);
  const group = heading.closest(".group");
  if (group.querySelector(".case.hidden")) {
    // Restore the full group without jumping when earlier rows reappear.
    const top = link.getBoundingClientRect().top;
    applyFilter("all");
    window.scrollBy({ top: link.getBoundingClientRect().top - top, behavior: "instant" });
  }
  clearTimeout(highlightTimer);
  $(".group.highlight")?.classList.remove("highlight");
  group.classList.add("highlight");
  highlightTimer = setTimeout(() => group.classList.remove("highlight"), 2600);
  if (location.hash !== link.hash) history.pushState(null, "", link.hash);
  heading.focus({ preventScroll: true });
  group.scrollIntoView({ block: "start" });
}

document.addEventListener("click", (e) => {
  const contact = e.target.closest("a[href]");
  if (contact) {
    const href = contact.getAttribute("href");
    if (href === "downloads/Mark_Kikhtenko_CV.pdf") trackPortfolioEvent("resume-download", "Download · Recruiter CV PDF");
    else if (href === "https://t.me/Kikhtenko_Mark") trackPortfolioEvent("contact-telegram", "Contact · Telegram");
    else if (href === "mailto:mark1352@mail.ru") trackPortfolioEvent("contact-email", "Contact · Email");
    else if (href === "https://github.com/markKikhtenko") trackPortfolioEvent("contact-github", "Contact · GitHub");
  }
  const stage = e.target.closest(".step");
  if (stage && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    visitStage(stage);
    return;
  }
  const f = e.target.closest("[data-filter]");
  if (f) changeFilter(f.dataset.filter);
  const o = e.target.closest("[data-open]");
  if (o) {
    // The featured card and its native keyboard-accessible arrow open the same case.
    if (o.matches(".hero-art")) o.querySelector(".art-link")?.focus({ preventScroll: true });
    openCase(o.dataset.open);
  }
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
async function followCaseLink() {
  const hash = location.hash;
  if (!hash.startsWith("#case-")) return closeCase();
  const id = hash.slice(6);
  if (cases.some((item) => item.id === id)) return openCase(id, true);

  // Recognize old bookmarks without publishing the retired slugs in the page.
  if (!/^[a-z]{4}$/.test(id) || !crypto.subtle) return;
  const redirects = new Map([
    ["b880a1e10876e7c615d628c818840c1cea040382ba765b32ed077a0058d6ba18", "lab-integration"],
    ["bd1fb8c1049568cea3d8efed17100707e8c794141f99f03590e140ed96b472c6", "project-recovery"],
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  const key = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const target = redirects.get(key);
  if (target && location.hash === hash) openCase(target);
}
window.addEventListener("hashchange", followCaseLink);
render();
followCaseLink();
mountEffects();


// A small personal easter egg, discovered by three consecutive footer taps.
(() => {
  const trigger = document.getElementById("footerSecret");
  const personal = document.getElementById("personalDialog");
  const photo = document.getElementById("personalPhoto");
  const close = document.getElementById("closePersonal");
  if (!trigger || !personal || !photo || !close) return;

  let taps = 0;
  let resetTimer;
  let photoLoaded = false;
  let counted = false;
  const reset = () => {
    taps = 0;
    trigger.removeAttribute("data-taps");
    clearTimeout(resetTimer);
  };
  photo.addEventListener("load", () => {
    photoLoaded = true;
    photo.hidden = false;
  });
  photo.addEventListener("error", () => {
    photoLoaded = false;
    photo.hidden = true;
  });
  trigger.addEventListener("click", () => {
    if (personal.open || dialog.open) return;
    clearTimeout(resetTimer);
    taps++;
    if (taps < 3) {
      trigger.dataset.taps = String(taps);
      resetTimer = setTimeout(reset, 1800);
      return;
    }
    reset();
    if (!photoLoaded) photo.src = "assets/beyond-cv-personal.avif";
    personal.showModal();
    personal.scrollTop = 0;
    document.documentElement.classList.add("dialog-open");
    if (!counted) {
      trackPortfolioEvent("easter-egg-found", "Beyond CV · И это тоже я");
      counted = true;
    }
  });
  close.addEventListener("click", () => personal.close());
  personal.addEventListener("click", (event) => {
    if (event.target !== personal) return;
    const rect = personal.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) personal.close();
  });
  personal.addEventListener("close", () => {
    reset();
    if (!dialog.open) document.documentElement.classList.remove("dialog-open");
    trigger.focus({ preventScroll: true });
  });
})();
