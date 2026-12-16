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
function renderCollaboration(model, heading) {
  const node = ([title, ...descriptions], core = false) =>
    `<div class="node collaboration-node${core ? " core" : ""}"><strong>${esc(title)}</strong>${descriptions.map((value) => `<span>${esc(value)}</span>`).join("")}</div>`;
  const verticalArrow = '<svg aria-hidden="true" viewBox="0 0 16 32" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v26M4 7l4-4 4 4M4 25l4 4 4-4"/></svg>';
  return `<div class="detail-section"><${heading}>Модель технического взаимодействия</${heading}><div class="schematic collaboration-schematic" role="group" aria-label="Взаимодействие заказчика, технического руководителя и команд">${node(model.customer)}<div class="collaboration-vertical">${verticalArrow}<span>${esc(model.customerLink)}</span></div>${node(model.lead, true)}<div class="collaboration-branches" aria-hidden="true"><svg viewBox="0 0 200 40" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path vector-effect="non-scaling-stroke" d="M100 4V19H50V36M100 19H150V36M97.5 8L100 4l2.5 4M47.5 32L50 36l2.5-4M147.5 32L150 36l2.5-4"/></svg></div><div class="collaboration-teams">${model.teams.map(([title, description, relation]) => `<div class="collaboration-team"><span class="collaboration-relation">${esc(relation)}</span>${node([title, description])}</div>`).join("")}</div></div></div>`;
}
function renderRecovery(model, heading) {
  const node = ([title, ...descriptions], modifier = "") =>
    `<div class="node recovery-node ${modifier}"><strong>${esc(title)}</strong>${descriptions.map((value) => `<span>${esc(value)}</span>`).join("")}</div>`;
  const arrowDown = '<div class="recovery-connector" aria-hidden="true"><svg viewBox="0 0 16 28" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v22m-4-4 4 4 4-4"/></svg></div>';
  const branch = (merge = false) => `<div class="recovery-branch" aria-hidden="true"><svg viewBox="0 0 200 40" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path vector-effect="non-scaling-stroke" d="${merge ? "M50 3V20H150V3M100 20V37m-2.5-4 2.5 4 2.5-4" : "M100 3V20H50V37M100 20H150V37M47.5 33L50 37l2.5-4M147.5 33L150 37l2.5-4"}"/></svg></div>`;
  return `<div class="detail-section"><${heading}>Модель стабилизации проекта</${heading}><div class="schematic recovery-schematic" role="group" aria-label="Стабилизация проекта: исходное состояние, техническое руководство, архитектурные схемы и координация внешней команды, управляемая реализация">${node(model.before, "recovery-before")}${arrowDown}${node(model.lead, "core")}${branch()}<div class="recovery-streams">${model.streams.map((stream) => node(stream)).join("")}</div>${branch(true)}${node(model.after, "recovery-after")}</div></div>`;
}
function renderLayeredArchitecture(model, heading) {
  const icons = {
    instrument: '<svg aria-hidden="true" viewBox="0 0 48 36" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="7" y="4" width="34" height="27" rx="4"/><rect x="12" y="9" width="24" height="10" rx="1"/><path d="M12 25h10m9 0h5M12 31v4m24-4v4"/></svg>',
    robots: '<svg aria-hidden="true" viewBox="0 0 80 36" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><g id="robot-arm"><path d="M7 32h24M19 32V23L11 14 21 5 31 14v8m-4-1 4 4 4-4"/><circle cx="11" cy="14" r="3"/><circle cx="21" cy="5" r="3"/></g><g transform="translate(40 0)"><path d="M7 32h24M19 32V23L11 14 21 5 31 14v8m-4-1 4 4 4-4"/><circle cx="11" cy="14" r="3"/><circle cx="21" cy="5" r="3"/></g></svg>'.replace(' id="robot-arm"', ''),
  };
  const node = ([title, description], modifier = "", icon = "") =>
    `<div class="node layered-node ${modifier}">${icons[icon] || ""}<strong>${esc(title)}</strong>${description ? `<span>${esc(description)}</span>` : ""}</div>`;
  const branch = (path, label = "") => `<div class="layered-branch"><svg aria-hidden="true" viewBox="0 0 200 40" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path vector-effect="non-scaling-stroke" d="${path}"/></svg>${label ? `<span>${esc(label)}</span>` : ""}</div>`;
  return `<div class="detail-section"><${heading}>Концептуальная архитектура решения</${heading}><div class="schematic layered-schematic" role="group" aria-label="Четыре лаборатории, приборы и роботы, LIMS и интеграции с 1С">${node([model.scope], "layered-scope")}${branch("M100 3V20H50V37M100 20H150V37")}<div class="layered-row">${model.equipment.map((item) => node([item.title, item.description], item.icon === "robots" ? "layered-robot" : "", item.icon)).join("")}</div>${branch("M50 3V20H150V3M100 20V37", model.equipmentLink)}${node(model.core, "core")}${branch("M100 3V20H50V37M100 20H150V37", model.enterpriseLink)}<div class="layered-row">${model.enterprise.map((item) => node(item)).join("")}</div></div></div>`;
}
function renderRecognition(model, sources, heading) {
  const trophy = '<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6h20v14a10 10 0 0 1-20 0V6ZM14 10H6v5a9 9 0 0 0 9 9m19-14h8v5a9 9 0 0 1-9 9M24 30v10m-9 2h18m-15-2h12"/></svg>';
  return `<section class="detail-section case-recognition"><div class="recognition-header">${trophy}<div><div class="recognition-kicker">Отраслевое признание · ${esc(model.date)}</div><${heading}>${esc(model.title)}</${heading}><strong>${esc(model.nomination)}</strong></div></div><p>${esc(model.description)}</p>${model.note ? `<p class="recognition-note">${esc(model.note)}</p>` : ""}<div class="source-links">${(sources || []).map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)} ↗</a>`).join("")}</div></section>`;
}
function renderExchange(model, heading) {
  const node = ([title, description], modifier = "") =>
    `<div class="node exchange-node ${modifier}"><strong>${esc(title)}</strong>${description ? `<span>${esc(description)}</span>` : ""}</div>`;
  const flow = (label, reverse = false) => `<div class="exchange-flow ${reverse ? "exchange-return" : "exchange-forward"}"><svg aria-hidden="true" viewBox="0 0 16 32" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${reverse ? "M8 29V3m-4 4 4-4 4 4" : "M8 3v26m-4-4 4 4 4-4"}"/></svg><span>${esc(label)}</span></div>`;
  const flows = () => `<div class="exchange-flows">${flow(model.forward)}${flow(model.backward, true)}</div>`;
  return `<div class="detail-section"><${heading}>Архитектура межсистемного взаимодействия</${heading}><div class="schematic exchange-schematic" role="group" aria-label="MES передаёт задания через Kafka в LIMS, LIMS возвращает результаты через Kafka; поддерживаются MDM и Legacy-коды">${node(model.mes)}${flows()}${node(model.bus, "exchange-bus")}${flows()}<div class="node exchange-node core"><strong>${esc(model.lims[0])}</strong><span>${esc(model.lims[1])}</span><ol class="exchange-stages">${model.stages.map((stage, i) => `<li><span class="exchange-stage-index">${String(i + 1).padStart(2, "0")}</span>${esc(stage)}</li>`).join("")}</ol></div><div class="exchange-code-panel"><div class="exchange-code-label">Варианты кодирования при обмене</div><div class="exchange-code-grid">${model.codes.map((code) => node(code)).join("")}</div></div><div class="exchange-scope">${esc(model.scope)}</div></div></div>`;
}
function renderPortfolioManagement(model, heading) {
  const node = ([title, description], modifier = "") =>
    `<div class="node portfolio-node ${modifier}"><strong>${esc(title)}</strong>${description ? `<span>${esc(description)}</span>` : ""}</div>`;
  const connector = (bidirectional = false) => `<div class="portfolio-connector" aria-hidden="true"><svg viewBox="0 0 16 28" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="${bidirectional ? "M8 3v22M4 7l4-4 4 4M4 21l4 4 4-4" : "M8 3v22m-4-4 4 4 4-4"}"/></svg></div>`;
  const tiles = (values) => `<div class="portfolio-tiles">${values.map((value) => `<span>${esc(value)}</span>`).join("")}</div>`;
  return `<div class="detail-section"><${heading}>Модель управления проектами</${heading}><div class="schematic portfolio-schematic" role="group" aria-label="Заказчики, руководитель проектов, команды и до четырёх параллельных проектов">${node(model.customer)}${connector(true)}<div class="node portfolio-node core"><strong>${esc(model.lead)}</strong>${tiles(model.responsibilities)}</div>${connector()}<div class="node portfolio-node"><strong>${esc(model.team)}</strong>${tiles(model.roles)}</div><div class="portfolio-branch" aria-hidden="true"><svg viewBox="0 0 400 40" preserveAspectRatio="none" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path vector-effect="non-scaling-stroke" d="M200 3V20H50V37M150 20V37M200 20H350V37M250 20V37"/></svg></div><div class="portfolio-projects">${model.projects.map((project, i) => node(project, i < 2 ? "portfolio-implementation" : "")).join("")}</div><div class="portfolio-scope">${esc(model.scope)}</div></div></div>`;
}
function renderEngineeringAreas(model, heading) {
  const node = ([title, description], modifier = "") =>
    `<div class="node engineering-node ${modifier}"><strong>${esc(title)}</strong><span>${esc(description)}</span></div>`;
  const connector = '<div class="engineering-connector" aria-hidden="true"><svg viewBox="0 0 16 28" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v22M4 7l4-4 4 4M4 21l4 4 4-4"/></svg></div>';
  return `<div class="detail-section"><${heading}>Функциональные области разработки</${heading}><div class="schematic engineering-schematic" role="group" aria-label="Пользователи LIMS, прикладная функциональность I-LDS на C# и .NET, Microsoft SQL Server">${node(model.users)}${connector}<div class="node engineering-node core"><strong>${esc(model.application[0])}</strong><span>${esc(model.application[1])}</span><div class="engineering-modules">${model.modules.map((module) => node(module, "engineering-module")).join("")}</div></div>${connector}${node(model.database)}</div></div>`;
}
function renderIndustries(industries, heading) {
  const icons = {
    factory: '<path d="M3 21V10l7-4v5l7-4v5h4v9H3ZM7 17h1m4 0h1m4 0h1M17 7V3h3v9"/>',
    flame: '<path d="M12 3c1 5 5 6 5 10 1-1 2-2 2-4 2 3 3 5 2 8a9 9 0 0 1-18-1c0-4 3-7 6-10 0 3 1 4 2 4 2-2 2-5 1-7Z"/>',
    bolt: '<path d="m13 2-9 12h7l-1 8 10-12h-7l1-8Z"/>',
    flask: '<path d="M9 3h6m-5 0v7L4 19a1.5 1.5 0 0 0 1.3 2h13.4a1.5 1.5 0 0 0 1.3-2l-6-9V3M7 15h10"/>',
  };
  return `<div class="detail-section"><${heading}>Отраслевой опыт</${heading}><div class="engineering-industries">${industries.map(([icon, name]) => `<div class="engineering-industry"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${icons[icon] || ""}</svg><strong>${esc(name)}</strong></div>`).join("")}</div></div>`;
}
function renderNppIllustration() {
  return `<div class="npp-illustration" aria-hidden="true"><svg viewBox="0 0 360 160" xmlns="http://www.w3.org/2000/svg" focusable="false">
    <g fill="#10283e" stroke="#52b9da" stroke-width="1.5">
      <path d="M66 46 Q76 83 48 137 H154 Q126 83 136 46Z"/><ellipse cx="101" cy="46" rx="35" ry="5"/>
      <path d="M184 66 Q192 98 170 137 H259 Q237 98 245 66Z"/><ellipse cx="214.5" cy="66" rx="30.5" ry="4"/>
      <path d="M125 137 V109 A38 38 0 0 1 201 109 V137Z"/>
      <path d="M29 137V110H100V137M218 137V111H303V137"/>
      <path d="M36 110L42 61L48 110M38 94H46M39 78H45" fill="none"/>
    </g>
    <g fill="none" stroke="#63dbff" opacity=".8"><path d="M70 68Q101 62 132 68M187 85Q214 80 242 85"/><g transform="translate(163 108)"><ellipse rx="15" ry="5"/><ellipse rx="15" ry="5" transform="rotate(60)"/><ellipse rx="15" ry="5" transform="rotate(120)"/><circle r="2" fill="#63dbff"/></g></g>
    <g class="npp-windows" fill="#68d9f7"><path d="M39 120h9v5h-9zM54 120h9v5h-9zM69 120h9v5h-9zM229 121h8v6h-8zM242 121h8v6h-8zM255 121h8v6h-8zM268 121h8v6h-8zM281 121h8v6h-8z"/></g>
    <circle class="npp-beacon" cx="42" cy="59" r="2.5" fill="#ff525e"/>
    <g fill="#9bbbd1"><ellipse class="npp-steam npp-steam-a" cx="100" cy="32" rx="13" ry="7"/><ellipse class="npp-steam npp-steam-b" cx="106" cy="37" rx="17" ry="8"/><ellipse class="npp-steam npp-steam-c" cx="215" cy="55" rx="11" ry="6"/></g>
    <path d="M12 138H348" stroke="#52b9da" opacity=".6"/><path d="M40 146h50m15 4h61m52-4h54m12 6h31" stroke="#52b9da" opacity=".18"/>
  </svg></div>`;
}
function renderPersonalRecognition(model, heading) {
  const trophy = '<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6h20v14a10 10 0 0 1-20 0V6ZM14 10H6v5a9 9 0 0 0 9 9m19-14h8v5a9 9 0 0 1-9 9M24 30v10m-9 2h18m-15-2h12"/></svg>';
  return `<section class="detail-section case-recognition personal-recognition"><div class="recognition-header">${trophy}<div><div class="recognition-kicker">Профессиональное признание</div><${heading}>${esc(model.title)}</${heading}><p>${esc(model.description)}</p></div></div></section>`;
}
function detail(c, printing = false) {
  let html = "";
  const heading = printing ? "h4" : "h3";
  if (!printing)
    html += `<div class="eyebrow">${esc(c.type)}</div><h2 id="dialogTitle">${esc(c.title)}</h2><p>${esc(c.summary)}</p>`;
  if (c.illustration === "npp" && !printing) html += renderNppIllustration();
  if (c.metrics)
    html += `<div class="detail-metrics${c.metrics.length === 4 ? " detail-metrics-four" : ""}">${c.metrics.map(([v, l]) => `<div class="detail-metric"><strong>${esc(v)}</strong><span>${esc(l)}</span></div>`).join("")}</div>`;
  html += `<div class="detail-section"><${heading}>Контекст</${heading}><p>${esc(c.context)}</p></div><div class="detail-section"><${heading}>Моя роль</${heading}><p>${esc(c.role)}</p></div><div class="detail-section"><${heading}>Личный вклад</${heading}><ul>${c.work.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  if (c.exchange) html += renderExchange(c.exchange, heading);
  if (c.portfolioManagement) html += renderPortfolioManagement(c.portfolioManagement, heading);
  if (c.engineeringAreas) html += renderEngineeringAreas(c.engineeringAreas, heading);
  if (c.process)
    html += `<div class="detail-section"><${heading}>${esc(c.processTitle || "Предпроектный цикл")}</${heading}><ol class="schematic process-schematic" aria-label="${esc(c.processTitle || "Этапы предпроектной проработки")}">${c.process.map(([title, description], i) => `<li class="process-step"><div class="node ${i === 2 ? "core" : ""}"><span class="process-index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</span><strong>${esc(title)}</strong><span class="process-description">${esc(description)}</span></div>${i < c.process.length - 1 ? `<span class="process-arrow" aria-hidden="true"><svg viewBox="0 0 16 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2v19m-4-4 4 4 4-4"/></svg></span>` : ""}</li>`).join("")}</ol></div>`;
  if (c.collaboration) html += renderCollaboration(c.collaboration, heading);
  if (c.recovery) html += renderRecovery(c.recovery, heading);
  if (c.layeredArchitecture) html += renderLayeredArchitecture(c.layeredArchitecture, heading);
  if (c.diagram)
    html += `<div class="detail-section"><${heading}>Концептуальная схема</${heading}><div class="schematic" role="group" aria-label="Упрощенная схема взаимодействия">${c.diagram.map(([v, t]) => (t === "link" ? `<div class="connector"><span class="connector-label">${esc(v)}</span><span class="connector-track" aria-hidden="true"></span></div>` : `<div class="node ${t === "core" ? "core" : ""}">${esc(v)}</div>`)).join("")}</div></div>`;
  if (c.industries) html += renderIndustries(c.industries, heading);
  if (c.extra)
    html += `<div class="detail-section"><${heading}>Охват</${heading}><p>${esc(c.extra)}</p></div>`;
  html += `<div class="detail-section outcome"><${heading}>Результат</${heading}><p>${esc(c.result)}</p></div>`;
  if (c.recognition) html += renderRecognition(c.recognition, c.sources, heading);
  if (c.personalRecognition) html += renderPersonalRecognition(c.personalRecognition, heading);
  if (c.sources && !c.recognition)
    html += `<div class="detail-section"><${heading}>Публичные источники</${heading}><div class="source-links">${c.sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join("")}</div></div>`;
  if (c.tags?.length && !printing) html += `<div class="detail-section case-technology-list"><${heading}>Технологии и практики</${heading}><div class="tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div></div>`;
  if (c.note) html += `<p class="detail-note">${esc(c.note)}</p>`;
  return html;
}
function render() {
  $("#projectGroups").innerHTML = groups
    .map(
      (g) =>
        `<section class="group" data-group="${g.id}" aria-labelledby="group-${g.id} role-${g.id}"><div class="group-header"><div class="group-index">${g.number}</div><div><h3 tabindex="-1" id="group-${g.id}">${esc(g.title)}</h3><p id="role-${g.id}">${esc(g.subtitle)}</p></div><div class="period">${esc(g.period)}</div></div><div class="cards">${cases
          .filter((c) => c.group === g.id)
          .map(
            (c) =>
              `<article id="case-${c.id}" class="case ${c.cat.includes("architecture") ? "architecture-case" : ""} ${c.feature ? "feature" : ""}" data-id="${c.id}"><div class="case-inner"><div class="case-top"><span class="index">CASE ${c.num}</span><span class="case-type ${c.id === "balakovo" ? "gold" : ""}">${esc(c.type)}</span></div><h3>${esc(c.title)}</h3><p class="case-preview-summary">${esc(c.cardSummary || c.summary)}</p><p class="case-full-summary">${esc(c.summary)}</p><div class="tags case-preview-tags">${(c.cardTags || c.tags.slice(0, 3)).map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><div class="tags case-full-tags">${c.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join("")}</div><div class="case-bottom"><span class="case-metric">${esc(c.metric)}</span><button class="open-case" data-open="${c.id}" aria-label="Подробнее о кейсе ${esc(c.title)}">Подробнее ${arrow}</button></div></div><div class="case-detail-print">${detail(c, true)}</div></article>`,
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
    if (href === "https://t.me/Kikhtenko_Mark") trackPortfolioEvent("contact-telegram", "Contact · Telegram");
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
