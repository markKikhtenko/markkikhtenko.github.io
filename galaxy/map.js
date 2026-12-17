(() => {
  const $ = (s) => document.querySelector(s);
  const space = $("#space"), disc = $("#disc"), panel = $("dialog");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const track = window.trackPortfolioEvent ?? (() => {});
  const visited = new Set();
  // Discard progress saved by the previous version. New visits live only in this page.
  try { localStorage.removeItem("galaxy-visited"); } catch {}
  const planetStyle = ([, surface, tint]) =>
    `--texture:url(planet-${surface}.webp);--tint:${tint};--angle:${surface % 2 ? 18 : -21}deg`;
  const globe = '<span class="sphere" aria-hidden="true"><i></i></span>';
  const worlds = cases.map((c) => {
    const place = places[c.id];
    const node = document.createElement("button");
    node.className = "planet" + ([2,6].includes(place[1]) ? " ring" : "");
    node.dataset.project = c.id;
    node.style.cssText = planetStyle(place);
    node.setAttribute("aria-label", place[0] + " — " + c.title);
    node.innerHTML = globe + "<strong>" + esc(place[0]) + "</strong>";
    $("#planets").append(node);
    return { node, place };
  });
  function progress() {
    for (const {node} of worlds) node.classList.toggle("visited", visited.has(node.dataset.project));
    $("#total").textContent = visited.size + "/" + cases.length;
    $("#meter").innerHTML = cases.map((_, i) => i < visited.size ? '<i class="filled"></i>' : "<i></i>").join("");
    if (visited.size === cases.length) $("#hint").textContent = "Галактика исследована. Пора на собеседование!";
  }
  progress();
  for (let i = 0; i < 75; i++) {
    const star = document.createElement("i");
    star.style.cssText = `left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:-${8*Math.random()}s;transform:scale(${Math.random()+.3})`;
    $("#stars").append(star);
  }

  let width, height, cx, cy, dx, dy, diameter, tilt, portrait, compact;
  const camera = {x: 0, y: 0, zoom: 1};
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function paint() {
    const z = camera.zoom;
    camera.x = clamp(camera.x, -width*(z-.8)*.5, width*(z-.8)*.5);
    camera.y = clamp(camera.y, -height*(z-.8)*.5, height*(z-.8)*.5);
    const x = cx + camera.x, y = cy + camera.y;
    disc.style.transform = `translate(${x}px,${y}px) scale(${z},${z*tilt}) translate(-50%,-50%)`;
    $("#sky").style.transform = `translate(${camera.x*.035}px,${camera.y*.035}px)`;
    for (const w of worlds) {
      const px = x + w.x*z, py = y + w.y*z;
      const size = w.place[3] * clamp(Math.min(width/1220, height/740), compact ? .59 : .78, 1.42) * Math.sqrt(z);
      w.node.style.setProperty("--size", size+"px");
      w.node.style.transform = `translate(${px}px,${py}px) translate(-50%,-50%)`;
    }
    $("#minus").disabled = z <= 1;
    $("#plus").disabled = z >= 3;
  }
  function resize() {
    width = space.clientWidth;
    height = space.clientHeight;
    compact = width <= 960 || height <= 540;
    portrait = width < height * .94;
    const top = compact ? (height <= 540 && width > height ? 56 : 112) : 0;
    const bottom = compact ? (height <= 670 ? 65 : 93) : 0;
    const field = height - top - bottom;
    cx = width * (portrait || compact ? .5 : .535);
    cy = top + field * .49;
    dx = Math.min(width, field * 2.3);
    dy = Math.min(field, width * (portrait ? 1.85 : 1.07));
    diameter = Math.max(dx * 1.15, dy * 1.18);
    tilt = Math.min(1, dy * 1.13 / diameter);
    disc.style.width = disc.style.height = diameter + "px";
    for (const w of worlds) {
      const [, , , , x, y, narrowX, narrowY] = w.place;
      w.x = dx * (portrait ? narrowX - 50 : x - 53.5) / 100;
      w.y = dy * ((portrait ? narrowY : y) - 49) / 100;
    }
    paint();
  }
  addEventListener("resize", resize);
  resize();

  function zoom(factor, x = cx, y = cy) {
    const next = clamp(camera.zoom * factor, 1, 3);
    const step = next / camera.zoom;
    camera.x = (camera.x + cx - x)*step + x - cx;
    camera.y = (camera.y + cy - y)*step + y - cy;
    camera.zoom = next;
    if (next === 1) camera.x = camera.y = 0;
    paint();
  }
  $("#plus").onclick = () => zoom(1.37);
  $("#minus").onclick = () => zoom(1/1.37);
  $("#center").onclick = () => zoom(0);
  space.addEventListener("wheel", e => {
    e.preventDefault();
    zoom(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -200, 200) * .002), e.clientX, e.clientY);
  }, {passive:false});
  const pointers = new Map();
  let dragged = false, start;
  function gesture() {
    const [a,b=a] = pointers.values();
    return {x:(a.clientX+b.clientX)/2, y:(a.clientY+b.clientY)/2, length:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  space.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    if (!pointers.size) { dragged = false; start = e; }
    pointers.set(e.pointerId, e);
    (e.target.closest("button") || space).setPointerCapture(e.pointerId);
  });
  space.addEventListener("pointermove", e => {
    if (!pointers.has(e.pointerId)) return;
    if (pointers.size === 1 && !dragged && Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)<5) return;
    dragged = true;
    const before = gesture();
    pointers.set(e.pointerId, e);
    const after = gesture();
    camera.x += after.x-before.x;
    camera.y += after.y-before.y;
    if (before.length) zoom(after.length/before.length, after.x, after.y);
    else paint();
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    space.addEventListener(type, e => pointers.delete(e.pointerId));
  }
  space.addEventListener("click", e => {
    if (dragged && e.detail) e.stopPropagation();
  }, true);
  space.addEventListener("focusin", e => {
    const w = worlds.find(w => w.node === e.target);
    if (!w || !e.target.matches(":focus-visible")) return;
    const r = e.target.getBoundingClientRect();
    if (r.x < 40 || r.right > width-40 || r.y < 95 || r.bottom > height-90) zoom(0);
  });

  function registry() {
    return groups.map(g => `<section class="registry"><h3>${esc(g.title)} · ${esc(g.period)}</h3>
      <p>${esc(g.subtitle)}</p>${cases.filter(c => c.group === g.id).map(c =>
        `<button data-project="${c.id}" class="${visited.has(c.id) ? "visited" : ""}" style="${planetStyle(places[c.id])}">${globe}${esc(c.title)}</button>`
      ).join("")}</section>`).join("");
  }
  const contacts = `<div class="dialog-controls">
    <a class="capsule" href="https://t.me/Kikhtenko_Mark" target="_blank" rel="noopener">Telegram ↗</a>
    <a class="capsule" href="mailto:mark1352@mail.ru">mark1352@mail.ru</a>
    <a class="capsule" href="https://github.com/markKikhtenko" target="_blank" rel="noopener">GitHub ↗</a>
    <a class="capsule" href="../downloads/Mark_Kikhtenko_CV.pdf" download>Скачать резюме в PDF</a>
    </div>`;
  const pages = {
    projects: () => '<h2 id="dialogTitle">Проекты</h2>' + registry(),
    profile: () => `<img id="portrait" src="../assets/beyond-cv-personal.avif" alt="Марк на горном велосипеде">
      <h2 id="dialogTitle">Марк Кихтенко</h2>
      <p>Проектирую корпоративные ИТ-системы и сопровождаю их внедрение. Объединяю архитектуру, системную интеграцию, управление проектами и инженерный опыт в АСУ ТП и разработке ПО.</p>
      ${contacts}
      <section class="detail-section"><h3>Компетенции</h3>
      <p>Архитектура решений и DevOps-платформы · HLD, C4, IAM, Kubernetes, CI/CD</p>
      <p>Системная интеграция · Apache Kafka, REST API, 1С</p>
      <p>Управление проектами · пресейл, требования, команды и приёмка</p>
      <p>Промышленное ИТ и разработка · АСУ ТП, LIMS, MES, C#, .NET, MS SQL</p></section>
      <section class="detail-section"><h3>Образование</h3><p>Ивановский государственный химико-технологический университет, бакалавриат, «Управление и информатика в технических системах», 2016.</p></section>
      <section class="detail-section"><h3>Путь от АЭС до архитектора решений</h3>
      ${groups.slice().reverse().map(g => `<p><b>${esc(g.period)} · ${esc(g.title)}</b><br>${esc(g.subtitle)}</p>`).join("")}</section>
      <button class="capsule" data-page="projects">Все проекты →</button>`,
    contacts: () => `<h2 id="dialogTitle">Связаться с Марком</h2>${contacts}`,
    help: () => `<h2 id="dialogTitle">Как исследовать галактику</h2>
      <p>Каждая планета — проект. Нажмите на неё, чтобы открыть описание и схемы. Галочки сохраняются до обновления или закрытия страницы.</p>
      <p>Перетаскивайте карту мышью или пальцем. Меняйте масштаб колёсиком, двумя пальцами или кнопками − и +. Прицел вернёт всю галактику в кадр.</p>
      <p>С клавиатуры используйте Tab и Enter. Нажмите Esc, чтобы закрыть проект или пропустить интро.</p>
      <p>Заставка запускается при входе. Если браузер отключил звук, нажмите на динамик. Кнопка «Интро» повторит полёт. Фрагменты аудио взяты из вступления и меню игры Spore.</p>
      <div class="dialog-controls"><a class="capsule" href="../">Обычная версия сайта ↗</a></div>`,
  };
  function route() {
    const hash = location.hash.slice(1);
    const i = cases.findIndex(c => hash === "case-" + c.id);
    const c = cases[i];
    if (!c && !Object.hasOwn(pages, hash)) return panel.close();
    if (!$("#cinema").hidden) finishFlight();
    if (c) {
      if (!panel.open && !motion.matches) {
        const planet = worlds[i].node.getBoundingClientRect();
        const pivot = (planet.left + planet.width/2) + "px " + (planet.top + planet.height/2) + "px";
        space.animate([
          { transform: "scale(1)", transformOrigin: pivot },
          { transform: "scale(1.38)", transformOrigin: pivot },
        ], {duration: 470, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards"});
      }
      track("case-" + c.id, "Галактика · " + c.num + " · " + c.title);
      if (!visited.has(c.id)) {
        visited.add(c.id);
        progress();
        if (visited.size === cases.length) track("complete", "Галактика · Все проекты исследованы");
      }
      const group = groups.find(g => g.id === c.group);
      $("#location").textContent = group.title + " · " + c.num;
      $(".dialogbody").innerHTML = `<div class="planet-title" style="${planetStyle(places[c.id])}">${globe}</div>${detail(c)}
        <div class="dialog-controls">
          ${i ? `<button class="capsule" data-project="${cases[i-1].id}">‹ Предыдущий</button>` : ""}
          <button class="capsule" data-page="projects">Все проекты</button>
          ${i+1 < cases.length ? `<button class="capsule" data-project="${cases[i+1].id}">Следующий ›</button>` : ""}
        </div>`;
    } else {
      $("#location").textContent = "Beyond CV";
      $(".dialogbody").innerHTML = pages[hash]();
      track(hash, "Галактика · " + $("#dialogTitle").textContent);
    }
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    $("#back").focus({preventScroll:true});
  }
  function closePanel() {
    if (history.state?.fromMap) history.back();
    else {
      history.replaceState(null, "", location.pathname + location.search);
      panel.close();
    }
  }
  document.addEventListener("click", e => {
    const link = e.target.closest("[data-project],[data-page]");
    if (!link) return;
    const hash = link.dataset.page || "case-" + link.dataset.project;
    if (!panel.open) history.pushState({fromMap:true}, "", "#"+hash);
    else history.replaceState(history.state, "", "#"+hash);
    route();
  });
  $("#close").onclick = $("#back").onclick = closePanel;
  panel.onclose = () => {
    for (const animation of space.getAnimations()) {
      animation.reverse();
      animation.onfinish = () => animation.cancel();
    }
  };
  panel.oncancel = e => { e.preventDefault(); closePanel(); };
  panel.onclick = e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePanel();
  };
  addEventListener("hashchange", route);
  $("#expand").hidden = !document.fullscreenEnabled;
  $("#expand").onclick = () => {
    const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    action.catch(() => { $("#expand").hidden = true; });
  };
  document.onfullscreenchange = () => {
    const title = document.fullscreenElement ? "Выйти из полноэкранного режима" : "На весь экран";
    $("#expand").title = $("#expand").ariaLabel = title;
  };
  const flight = createFlight({
    canvas: $("#cinema canvas"), galaxy: $("#disc img"), motion, trackEvent: track,
    projection: () => ({cx,cy,diameter,tilt}), onFinish: () => $("#launch").focus({preventScroll:true}),
  });
  const finishFlight = flight.skip;
  $("#launch").onclick = () => { zoom(0); flight.start(); };
  $("#skip").onclick = finishFlight;
  $("#sound").onclick = flight.toggle;
  route();
  // Direct links open their destination. Returning from a project never replays the flight.
  if (!panel.open) flight.start();
  $("#world").dataset.ready = "";
})();
