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
  const systems = $("#systems"), preview = $("#preview");
  const worlds = cases.map((c, i) => {
    const [label, , , arm, radius, short] = places[c.id];
    const node = document.createElement("button");
    node.className = "system";
    node.setAttribute("aria-label", label + " — " + c.title);
    node.setAttribute("aria-controls", "preview");
    node.setAttribute("aria-expanded", "false");
    node.style.cssText = planetStyle(places[c.id]);
    node.innerHTML = globe + "<strong></strong>";
    node.onclick = e => {
      if (dragged && e.detail) return;
      if (selected === i) $("#explore").click();
      else choose(i);
    };
    systems.append(node);
    // The texture winds inwards along five logarithmic arms.
    const angle = arm * Math.PI * 2/5 - 3.5*Math.log(1 + 2.25*radius);
    return {node, radius, angle, id:c.id, label, short, caption:node.querySelector("strong")};
  });
  function progress() {
    for (const {node,id} of worlds) node.classList.toggle("visited", visited.has(id));
    $("#total").textContent = visited.size + "/" + cases.length;
    $("#meter").innerHTML = cases.map((_, i) => i < visited.size ? '<i class="filled"></i>' : "<i></i>").join("");
    if (visited.size === cases.length) $("#hint").textContent = "Галактика исследована. Пора на собеседование!";
  }
  progress();
  const stars = $("#stars");
  for (let i=0; i<96; i++) {
    const star = document.createElement("i");
    star.style.cssText = `left:${Math.random()*100}%;top:${Math.random()*100}%;animation-delay:-${8*Math.random()}s;transform:scale(${Math.random()+.32})`;
    stars.append(star);
  }

  const core = $("#core"), sky = $("#sky"), hint = $("#hint");
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const home = {x:0, y:0, zoom:1, yaw:.37, pitch:0, focus:0};
  const camera = {...home};
  let width, height, cx, cy, radius, baseTilt, compact, top, bottom;
  let selected = -1, animation;
  // Try positions around each planet, accounting for neighbours and the controls.
  // Cache text sizes on resize so the flight and camera never force layout.
  let reserved = [];
  function placeLabels() {
    const boxes = [...reserved];
    for (const w of worlds) {
      const r = w.size/2 + 3;
      boxes.push({x:w.px, y:w.py, a:r, b:r});
    }
    for (const w of worlds) {
      const {px,py,a,b,caption} = w;
      const outside = px<0 || px>width || py<0 || py>height;
      caption.hidden = outside;
      if (outside) continue;
      const gap = w.size/2+5;
      let best, lowest = Infinity;
      for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[.65,1],[-.65,1],[.65,-1],[-.65,-1]]) {
        const x = clamp(px+dx*(a+gap),a+3,width-a-3);
        const y = clamp(py+dy*(b+gap),top+b+2,height-bottom-b-2);
        let score = Math.abs(x-px)*.04+Math.abs(y-py)*.02+(dy<0 ? 1 : 0);
        for (const box of boxes) {
          const overlapX = a+box.a+2-Math.abs(x-box.x);
          const overlapY = b+box.b+1-Math.abs(y-box.y);
          if (overlapX>0 && overlapY>0) score += overlapX*overlapY;
        }
        if (score<lowest) { lowest = score; best = {x,y,a,b}; }
      }
      boxes.push(best);
      caption.style.transform = `translate(${best.x-px}px,${best.y-py}px) translate(-50%,-50%)`;
    }
  }
  function paint(view = camera) {
    const {x,y,zoom,yaw,pitch} = view;
    const r = radius*zoom;
    const tilt = clamp(baseTilt+pitch,.11,.99);
    const depth = Math.sqrt(1-tilt*tilt);
    const distance = r*3.55;
    const midX = cx + x, midY = cy + y;
    disc.style.transform = `translate(${midX}px,${midY}px) translate(-50%,-50%) perspective(${distance}px) rotateX(${Math.acos(tilt)}rad) rotateZ(${yaw}rad) scale(${zoom})`;
    core.style.transform = `translate(${midX}px,${midY}px) translate(-50%,-50%) scale(${zoom},${zoom*(.53+tilt*.47)})`;
    sky.style.transform = `translate(${clamp(x*.035,-width*.04,width*.04)}px,${clamp(y*.035,-height*.04,height*.04)}px)`;
    stars.style.transform = `translate(${x*.135}px,${y*.135}px)`;
    for (const [i,w] of worlds.entries()) {
      // Project each point with the same perspective as the gas disc.
      const offset = w.radius*r;
      const v = offset*Math.sin(w.angle+yaw);
      const perspective = distance/(distance-depth*v);
      w.px = midX + perspective*offset*Math.cos(w.angle+yaw);
      w.py = midY + perspective*v*tilt;
      const size = w.size = clamp((compact ? 22 : 30)*perspective*Math.sqrt(zoom),18,41);
      w.node.style.setProperty("--size", size+"px");
      w.node.style.transform = `translate(${w.px}px,${w.py}px) translate(-50%,-50%)`;
      w.node.style.opacity = i===selected ? 1 : 1-.72*view.focus;
    }
    if (view === camera && selected<0) placeLabels();
    $("#minus").disabled = camera.zoom <= 1;
    $("#plus").disabled = camera.zoom >= 3;
  }
  function frameStar(index) {
    const star = worlds[index];
    const focusZoom = Math.max(camera.zoom,1.66);
    const ratio = focusZoom/camera.zoom;
    const targetX = height<=540 ? width*.22 : compact ? width*.5 : width*.34;
    const targetY = height<=540 ? height*.55 : compact ? (top + (height-top-bottom)*.24) : height*.5;
    return {
      zoom:focusZoom, focus:1,
      x: targetX-cx-(star.px-cx-camera.x)*ratio,
      y: targetY-cy-(star.py-cy-camera.y)*ratio,
    };
  }
  function stopMove() {
    cancelAnimationFrame(animation);
    animation = null;
  }
  function moveTo(target, instant = false) {
    stopMove();
    if (motion.matches || instant) {
      Object.assign(camera,target);
      paint();
      return;
    }
    const start = {...camera}, time = performance.now();
    function step(now) {
      const t = 1 - (1-clamp((now-time)/600,0,1))**3;
      for (const k in target) camera[k] = start[k]+(target[k]-start[k])*t;
      paint();
      animation = t<1 ? requestAnimationFrame(step) : null;
    }
    animation = requestAnimationFrame(step);
  }
  function resize() {
    width = space.clientWidth;
    height = space.clientHeight;
    compact = width <= 960 || height <= 540;
    top = compact ? (height <= 540 && width>height ? 60 : 110) : 0;
    bottom = compact ? (height<=670 ? 64 : 90) : 0;
    const field = height-top-bottom;
    cx = width*(compact ? .5 : .53);
    cy = top + field*(width<field ? .49 : .45);
    radius = Math.max(100, Math.min(width*.62,field*1.52));
    baseTilt = Math.min(.95, field*.485/radius);
    disc.style.width = disc.style.height = radius*2+"px";
    core.style.width = core.style.height = radius*.49+"px";
    for (const w of worlds) {
      w.caption.hidden = false;
      w.caption.textContent = width<740 || height<=540 ? w.short : w.label;
    }
    for (const w of worlds) {
      w.a = w.caption.offsetWidth/2;
      w.b = w.caption.offsetHeight/2;
    }
    reserved = compact ? [] : ["header",".tools","#progress",".zoom","#hint"].map(selector => {
      const {x,y,width,height} = $(selector).getBoundingClientRect();
      return {x:x+width/2,y:y+height/2,a:width/2,b:height/2};
    });
    paint();
    if (selected>=0) moveTo(frameStar(selected),true);
  }
  addEventListener("resize", resize);
  resize();
  document.fonts.ready.then(() => { if (!$("#world").inert) resize(); });

  let returnView;
  function choose(index) {
    if (selected < 0) returnView = {...camera};
    selected = index;
    const c = cases[index], g = groups.find(g=>g.id===c.group);
    const place = places[c.id];
    for (const [i,w] of worlds.entries()) w.node.setAttribute("aria-expanded", String(index === i));
    $("#preview").style.cssText = planetStyle(place);
    $("#brief").innerHTML = `<div class="vista">${globe}
      <small>${esc(g.title)} · ${esc(g.period)}</small>
      <h2 id="preview-title">${esc(place[0])}</h2></div>
      <p>${esc(c.summary)}</p>
      <div class="keywords">${c.tags.slice(0,3).map(tag=>`<span>${esc(tag)}</span>`).join("")}</div>`;
    $("#explore").dataset.project = c.id;
    preview.hidden = false;
    hint.hidden = true;
    $("#world").classList.add("selecting");
    moveTo(frameStar(index));
    $("#explore").focus({preventScroll:true});
  }
  function dismiss(instant = false) {
    if (selected<0) return;
    const node = worlds[selected].node;
    node.setAttribute("aria-expanded","false");
    selected = -1;
    preview.hidden = true;
    hint.hidden = false;
    $("#world").classList.remove("selecting");
    moveTo(returnView, instant);
    node.focus({preventScroll:true});
  }
  $("#dismiss").onclick = () => dismiss();
  $("#prev").onclick = () => choose((selected+cases.length-1)%cases.length);
  $("#next").onclick = () => choose((selected+1)%cases.length);
  document.addEventListener("keydown", e => {
    if (panel.open || selected<0) return;
    if (e.key==="Escape") dismiss();
    if (e.key==="ArrowLeft") $("#prev").click();
    if (e.key==="ArrowRight") $("#next").click();
  });
  function reset(instant = false) {
    dismiss(true);
    moveTo(home,instant);
  }
  function zoom(factor, x=cx, y=cy) {
    dismiss(true);
    stopMove();
    const next = clamp(camera.zoom*factor,1,3);
    const step = next/camera.zoom;
    camera.x = next===1 ? 0 : (camera.x+cx-x)*step+x-cx;
    camera.y = next===1 ? 0 : (camera.y+cy-y)*step+y-cy;
    camera.zoom = next;
    paint();
  }
  $("#plus").onclick = () => zoom(1.37);
  $("#minus").onclick = () => zoom(1/1.37);
  $("#center").onclick = () => reset();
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
    dismiss(true);
    stopMove();
    const before = gesture();
    pointers.set(e.pointerId, e);
    const after = gesture();
    const dx = after.x-before.x, dy=after.y-before.y;
    if (camera.zoom===1 && !before.length) {
      camera.yaw += dx*4/width;
      camera.pitch = clamp(camera.pitch - dy*1.2/height, .25-baseTilt, .99-baseTilt);
    } else {
      camera.x = clamp(camera.x+dx,-width*camera.zoom*.48,width*camera.zoom*.48);
      camera.y = clamp(camera.y+dy,-height*camera.zoom*.48,height*camera.zoom*.48);
    }
    if (before.length) zoom(after.length/before.length, after.x, after.y);
    else paint();
  });
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
    space.addEventListener(type, e => pointers.delete(e.pointerId));
  }
  space.addEventListener("click", e => {
    if (!dragged && !e.target.closest(".system")) dismiss();
  });
  space.addEventListener("focusin", e => {
    const w = worlds.find(w => w.node === e.target);
    if (!w || !e.target.matches(":focus-visible") || selected>=0) return;
    if (w.px<22 || w.px>width-22 || w.py<top+22 || w.py>height-bottom-22) reset(true);
  });

  // Keep the map and its markers in the same slowly changing projection.
  // Pause as soon as the visitor targets a star or takes control.
  let driftTime = 0, lastFrame = 0, resumeAt = 0;
  function pauseDrift() { resumeAt = performance.now() + 3000; }
  space.addEventListener("pointermove", pauseDrift);
  space.addEventListener("pointerup", pauseDrift);
  function drift(now) {
    requestAnimationFrame(drift);
    if (now-lastFrame < 42) return;
    const dt = Math.min(now-lastFrame, 60)/1000;
    lastFrame = now;
    if (now < resumeAt || motion.matches || panel.open || animation || selected>=0 || pointers.size ||
        camera.zoom!==1 || $("#world").inert || systems.querySelector(":hover,:focus-visible")) return;
    const previous = driftTime;
    driftTime += dt;
    camera.yaw += .105*(Math.sin(driftTime*.19)-Math.sin(previous*.19));
    camera.pitch += .035*(Math.sin(driftTime*.24)-Math.sin(previous*.24));
    paint();
  }
  requestAnimationFrame(drift);

  function registry() {
    return groups.map(g => `<section class="registry"><h3>${esc(g.title)} · ${esc(g.period)}</h3>
      <p>${esc(g.subtitle)}</p>${cases.filter(c => c.group === g.id).map(c =>
        `<button data-project="${c.id}" class="${visited.has(c.id) ? "visited" : ""}" style="${planetStyle(places[c.id])}">${globe}<span><b>${esc(places[c.id][0])}</b>${esc(c.title)}</span></button>`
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
      <p>Каждая планета — проект. Выберите её для краткого обзора и нажмите «Открыть проект», чтобы увидеть подробности и схемы. Галочки сохраняются до обновления или закрытия страницы.</p>
      <p>Потяните за карту мышью или пальцем, чтобы повернуть галактику. При увеличении так можно перемещаться по карте. Меняйте масштаб колёсиком, двумя пальцами или кнопками − и +. Прицел вернёт всю галактику в кадр.</p>
      <p>С клавиатуры используйте Tab и Enter. Нажмите Esc, чтобы закрыть проект или пропустить интро.</p>
      <p>Заставка запускается при входе. Если браузер блокирует звук, нажмите «Начать со звуком». Кнопка «Интро» повторит полёт. Фрагменты аудио взяты из вступления и меню игры Spore.</p>
      <div class="dialog-controls"><a class="capsule" href="../">Обычная версия сайта ↗</a></div>`,
  };
  // Keep the shared project content, including its diagrams and source links.
  function showProject(c, i, group) {
    const model = document.createElement("template");
    model.innerHTML = detail(c);
    const sections = {overview:[], work:[], diagrams:[]};
    for (const item of model.content.children) {
      if (item.matches(".eyebrow,h2")) continue;
      if (item.querySelector(".schematic,.engineering-industries")) sections.diagrams.push(item);
      else if (item.matches(".detail-section:not(.outcome,.case-recognition)") && !item.querySelector(".source-links"))
        sections.work.push(item);
      else sections.overview.push(item);
    }
    const names = {overview:"Обзор",work:"Мой вклад",diagrams:"Схемы"};
    const parts = Object.keys(names).filter(key => sections[key].length);
    const prev = cases.at(i-1), next = cases[(i+1)%cases.length];
    const body = $(".dialogbody");
    $("#location").textContent = "Проект " + (i+1) + " / " + cases.length;
    body.innerHTML = `<div class="vista" style="${planetStyle(places[c.id])}">${globe}
      <small>${esc(group.title)} · ${esc(group.period)}</small>
      <h2 id="dialogTitle">${esc(c.title)}</h2>
      <span class="specialty">${esc(c.type)}</span></div>
      <div class="chapters" role="group" aria-label="Разделы проекта">
        ${parts.map(key=>`<button aria-controls="part-${key}" aria-pressed="${key==="overview"}">${names[key]}</button>`).join("")}
      </div>
      <div class="reading" tabindex="0">
        ${parts.map(key=>`<section id="part-${key}" aria-label="${names[key]}" ${key==="overview"?"":"hidden"}></section>`).join("")}
      </div>
      <div class="dialog-controls">
        <button class="capsule" data-project="${prev.id}" aria-label="Предыдущий проект" title="${esc(places[prev.id][0])}">‹ <span>${esc(places[prev.id][0])}</span></button>
        <button class="capsule" data-page="projects">Все проекты</button>
        <button class="capsule" data-project="${next.id}" aria-label="Следующий проект" title="${esc(places[next.id][0])}"><span>${esc(places[next.id][0])}</span> ›</button>
      </div>`;
    const buttons = [...body.querySelectorAll(".chapters button")];
    for (const [j,key] of parts.entries()) {
      $("#part-"+key).append(...sections[key]);
      buttons[j].onclick = () => {
        for (const [k,name] of parts.entries()) {
          buttons[k].setAttribute("aria-pressed",String(k===j));
          $("#part-"+name).hidden = k!==j;
        }
        $(".reading").scrollTop = 0;
      };
    }
  }
  function route() {
    const hash = location.hash.slice(1);
    const i = cases.findIndex(c => hash === "case-" + c.id);
    const c = cases[i];
    if (!c && !Object.hasOwn(pages, hash)) return panel.close();
    if (!$("#cinema").hidden) finishFlight();
    panel.classList.toggle("project", Boolean(c));
    if (c) {
      track("case-" + c.id, "Галактика · " + c.num + " · " + c.title);
      if (!visited.has(c.id)) {
        visited.add(c.id);
        progress();
        if (visited.size === cases.length) track("complete", "Галактика · Все проекты исследованы");
      }
      const group = groups.find(g => g.id === c.group);
      showProject(c,i,group);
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
    if (link.dataset.page) dismiss(true);
    const hash = link.dataset.page || "case-" + link.dataset.project;
    if (!panel.open) history.pushState({fromMap:true}, "", "#"+hash);
    else history.replaceState(history.state, "", "#"+hash);
    route();
  });
  $("#close").onclick = $("#back").onclick = closePanel;
  panel.onclose = () => dismiss();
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
    project: (zoom, yaw, tilt, approach=1) => paint({
      ...home, zoom, yaw, pitch:tilt*(.19-baseTilt),
      x:(width/2-cx)*(1-approach), y:(height/2-cy)*(1-approach),
    }),
    onFinish: () => { pauseDrift(); resize(); $("#launch").focus({preventScroll:true}); },
  });
  const finishFlight = flight.skip;
  $("#launch").onclick = () => { reset(true); flight.start(); };
  $("#skip").onclick = finishFlight;
  $("#sound").onclick = flight.toggle;
  route();
  // Direct links open their destination. Returning from a project never replays the flight.
  if (!panel.open) flight.start();
  $("#world").dataset.ready = "";
})();
