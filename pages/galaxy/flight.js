// The flash follows the attack of the edited soundtrack. Travel is measured
// in seconds so the camera and particles stay in sync at different frame rates.
function createFlight({canvas, galaxy, motion, project, onFinish, trackEvent}) {
  const cinema = canvas.parentElement;
  const world = document.querySelector("#world");
  const sound = document.querySelector("#sound");
  const play = document.querySelector("#launch");
  const ctx = canvas.getContext("2d");
  const gate = document.querySelector("#gate");
  const begin = document.querySelector("#begin");
  const skip = document.querySelector("#skip");
  const wordmark = document.querySelector("header h1").cloneNode(true);
  wordmark.querySelector("#arm").id = "gate-arm";
  wordmark.querySelectorAll("use").forEach(use => use.setAttribute("href","#gate-arm"));
  gate.prepend(wordmark);
  // Reuse the unlocked media element for the soundtrack and menu music.
  const audio = new Audio("flight.mp3");
  let muted = false, frame, startTime, elapsed = 0, attempt = 0;
  let w, h, unit, scale, fly, orbitTop;
  const tau = 2*Math.PI;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => clamp(t)**2*(3-2*clamp(t));
  const burst = 1.24;
  const intake = 1.76;
  const collapse = 5.56;
  const duration = 8.6;
  function setMuted(value) {
    muted = value;
    audio.muted = muted;
    sound.ariaLabel = sound.title = muted ? "Включить звук" : "Выключить звук";
    sound.setAttribute("aria-pressed", String(!muted));
    sound.querySelector("use").setAttribute("href", muted ? "#silent" : "#volume");
    play.title = muted ? "Посмотреть заставку без звука" : "Посмотреть заставку со звуком";
  }
  function toggle() {
    if (!gate.hidden) return;
    setMuted(!muted);
    if (!muted && audio.paused) {
      if (!cinema.hidden) audio.currentTime = elapsed+(performance.now()-startTime)/1000;
      audio.play().catch(() => setMuted(true));
    }
    trackEvent(muted ? "sound-off" : "sound-on", muted ? "Галактика · Звук выключен" : "Галактика · Звук включён");
  }
  function selectAudio(intro) {
    audio.pause();
    audio.src = intro ? "flight.mp3" : "orbit.mp3";
    audio.volume = intro ? .66 : .45;
    audio.loop = !intro;
  }
  function resize() {
    w = innerWidth; h = innerHeight; unit = Math.min(w,h);
    orbitTop = Math.max(sound.getBoundingClientRect().bottom, h-document.querySelector("#skip").getBoundingClientRect().top) + 10;
    scale = Math.min(devicePixelRatio, 1.6, Math.sqrt(1700000/(w*h)));
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
  }
  const particles = Array.from({length: 1750}, () => ({
    a: Math.random()*tau, z: Math.random(), r: .13+Math.random()*.87, size: Math.random()**3,
  }));
  function glow(radius, color, aspect = 1) {
    ctx.save();
    ctx.scale(1,aspect);
    const gradient = ctx.createRadialGradient(0,0,0,0,0,radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(.24, color+"9a");
    gradient.addColorStop(1, color+"00");
    ctx.fillStyle = gradient;
    ctx.fillRect(-radius,-radius,2*radius,2*radius);
    ctx.restore();
  }
  // Radiate from a thin shell in 3D. A few faster fragments escape ahead
  // of the wave and the particles near the camera leave longer trails.
  const ejecta = Array.from({length: 1450}, () => {
    const z = Math.random()*2-1;
    const a = Math.random()*tau;
    const speed = (.42+.55*Math.random()**.34)*(1+.12*Math.sin(a*11+z*4));
    const r = Math.sqrt(1-z*z)*speed;
    return {x:r*Math.cos(a),y:r*Math.sin(a),z:z*speed,heat:Math.random()};
  });
  function explosion(t) {
    const charge = ease(1+t/burst);
    const age = Math.max(0,t);
    const flash = ease((t+.04)/.11)*Math.exp(-age*3.1);
    const radius = unit*(.017+.039*charge+.32*flash);
    ctx.save();
    ctx.globalAlpha = 1-ease(age/.96);
    glow(radius*3.9,"#143099");
    glow(radius*1.65,"#398aff");
    glow(radius,"#9fddff");
    glow(radius*.53,"#fbffff");
    glow(radius*4.2,"#8acfff",.015);
    if (t>0) {
      const travel = 1-Math.exp(-age*2.9);
      const envelope = (1-ease(age/1.26))*ease(age/.085);
      const reach = unit*.87*travel;
      for (const p of ejecta) {
        const perspective = 1/(1-.86*p.z*travel);
        const x = p.x*perspective*reach;
        const y = p.y*perspective*reach;
        const tail = Math.max(.45,1-(1-travel)*.19*perspective);
        ctx.globalAlpha = envelope*(.22+.78*p.heat);
        ctx.strokeStyle = p.heat>.85 ? "#fff6e3" : p.heat>.5 ? "#88ddff" : "#4381ff";
        ctx.lineWidth = (.28+p.heat*1.35)*perspective;
        ctx.beginPath();
        ctx.moveTo(x*tail,y*tail);
        ctx.lineTo(x,y);
        ctx.stroke();
        if (p.heat>.79) {
          ctx.fillStyle = "#ebfeff";
          ctx.fillRect(x-1,y-1,2*perspective,2*perspective);
        }
      }
      ctx.globalAlpha = envelope*.66;
      glow(reach*1.17,"#3164ea");
      glow(unit*.87,"#209afa",.012);
    }
    ctx.restore();
  }
  function dust(t) {
    const age = Math.max(0,t-burst);
    const expansion = 1 - Math.exp(-age*3.1);
    const swirl = ease((age-.3)/1.1);
    const speed = .2*age+.28*ease((age-2)/2);
    ctx.strokeStyle = "#71bbff";
    ctx.fillStyle = "#eafaff";
    for (const p of particles) {
      const depth = (p.z+4-speed)%1;
      const distance = .29*unit*p.r/(depth+.05);
      const angle = p.a+swirl*(age*.51+1.6*depth);
      const x = Math.cos(angle)*distance*expansion;
      const y = Math.sin(angle)*distance*expansion;
      const far = p.r < .34;
      const fade = far ? .68 : .63*ease((age-.32)/.78);
      ctx.globalAlpha = fade*ease((duration-t-1)/2)*(.21+.79*p.size)*ease((1-depth)*7);
      const s = .48 + p.size/(depth+.2);
      if (far) {
        ctx.fillRect(Math.cos(p.a)*distance*3, Math.sin(p.a)*distance*3, s, s);
      } else if (age>0 && Math.abs(x)<w*.6 && Math.abs(y)<h*.6) {
        const tail = Math.max(0,.29*(1-expansion)+.036*swirl/(depth+.1));
        ctx.lineWidth = s*.74;
        ctx.beginPath();
        ctx.moveTo(x*(1-tail),y*(1-tail));
        ctx.lineTo(x,y);
        ctx.stroke();
        ctx.fillRect(x,y,s,s);
      }
    }
    ctx.globalAlpha = 1;
  }
  function drawDisc(size, tilt, rotation, alpha) {
    if (!galaxy.naturalWidth || alpha<=0) return;
    ctx.save();
    ctx.scale(1,tilt);
    ctx.rotate(rotation);
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(galaxy,-size/2,-size/2,size,size);
    ctx.restore();
  }
  function drawIntake(t) {
    const progress = (t-intake)/(collapse-intake);
    if (progress < 0 || progress > 1) return;
    // Thin streams of starlight fade into the same luminous core as the disc.
    const energy = ease(progress/.12)*(1-ease((progress-.87)/.13));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = energy*.66;
    glow(unit*.17, "#554a9c", .41);
    glow(unit*.059, "#ffc992", .29);
    glow(unit*.021, "#fffbf6", .65);
    glow(unit*.32, "#faf3ca", .012);
    ctx.scale(1,.74);
    ctx.rotate(t*1.7);
    for (let i=0; i<35; i++) {
      const phase = (t*.8 + i*.618)%1;
      const r = unit*(.022+.18*(1-phase)**2);
      ctx.rotate(1.43);
      ctx.globalAlpha = energy*Math.sin(phase*Math.PI)*.44;
      ctx.strokeStyle = i%3 ? "#78bfff" : "#ffd29d";
      ctx.lineWidth = unit*.0017;
      ctx.beginPath();
      ctx.moveTo(r,0);
      ctx.quadraticCurveTo(r,-.36*r,.88*r,-.68*r);
      ctx.stroke();
    }
    ctx.restore();
    // Map the full symbol sequence from the main intro to the time between
    // the blast and the camera pulling away from the vortex.
    fly ??= createIntroPictograms(ctx, {spaced: true});
    fly(.15 + progress*.67, w, h, unit <= 600, orbitTop);
  }
  function draw(t) {
    const age = t-burst;
    const pullback = ease((t-4.58)/1.14);
    const approach = ease((t-5.22)/2.74);
    const blend = ease((t-5.04)/.68);
    // Fly into the actual interactive map. The perspective, cloud layers
    // and star positions are identical before and after the controls appear.
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0,0,w,h);
    if (motion.matches) {
      project(1,.37,0);
      return;
    }
    if (t>5.04) {
      const tilt = ease((t-5.3)/.93)*(1-ease((t-6.15)/1.74));
      project(.068+.932*approach**1.5,.37-1.6*(1-approach),tilt,approach);
    }
    ctx.fillStyle = "rgba(0,1,10,"+(1-blend)+")";
    ctx.fillRect(0,0,w,h);
    ctx.translate(w/2,h/2);
    ctx.globalCompositeOperation = "lighter";
    if (age>0 && pullback<1) {
      const vortex = ease(age/.72)*(1-pullback);
      const size = Math.hypot(w,h)*(.19+ease(age/1.25)*1.12)*(1-.9*pullback);
      drawDisc(size,1,age*.86,vortex*.37);
      drawDisc(size*1.16,1,age*.61+.38,vortex*.21);
      ctx.globalAlpha = vortex*.29;
      glow(size*.24,"#388eff");
      glow(size*.49,"#0a409f");
      ctx.globalAlpha = 1;
    }
    dust(t);
    if (age<1.26) explosion(age);
    if (t>5 && t<6.18) {
      const pulse = ease((t-5)/.43)*(1-ease((t-5.43)/.75));
      ctx.globalAlpha = pulse*.85;
      glow(unit*.24,"#5365ff");
      glow(unit*.071,"#eaffff");
      glow(unit*.54,"#b7bfff",.013);
      ctx.globalAlpha = 1;
    }
    ctx.globalCompositeOperation = "source-over";
    drawIntake(t);
    cinema.style.opacity = 1-ease((t-7.66)/.94);
  }
  function tick(now) {
    const clock = elapsed+Math.max(0,now-startTime)/1000;
    const t = !audio.paused && audio.currentTime>clock-.45 ? audio.currentTime : clock;
    if (t >= duration) return finish(true);
    draw(t);
    frame = requestAnimationFrame(tick);
  }
  function showGate() {
    gate.hidden = false;
    canvas.hidden = true;
    project(.87,.37,.22);
    begin.focus({preventScroll:true});
  }
  async function resume(fromButton = false) {
    if (document.hidden) return;
    const id = ++attempt;
    gate.hidden = true;
    canvas.hidden = false;
    draw(elapsed);
    if (!muted) {
      try {
        await audio.play();
      } catch (error) {
        if (id !== attempt) return;
        // Don't run through the blast in silence if autoplay needs a gesture.
        if (error.name === "NotAllowedError" && !fromButton) return showGate();
        setMuted(true);
      }
    }
    if (id !== attempt) return;
    startTime = performance.now();
    if (!elapsed) trackEvent("intro-start", "Галактика · Начало интро");
    frame = requestAnimationFrame(tick);
  }
  begin.onclick = () => {
    skip.focus({preventScroll:true});
    resume(true);
  };
  document.querySelector("#quiet").onclick = () => {
    setMuted(true);
    trackEvent("sound-off", "Галактика · Звук выключен");
    skip.focus({preventScroll:true});
    resume(true);
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      ++attempt;
      audio.pause();
      cancelAnimationFrame(frame);
      if (!cinema.hidden && startTime != null) {
        elapsed += (performance.now()-startTime)/1000;
        startTime = null;
      }
    } else if (!cinema.hidden) {
      if (gate.hidden) resume();
    } else if (!muted) audio.play().catch(() => setMuted(true));
  });
  addEventListener("keydown", e => {
    if (cinema.hidden) return;
    if (e.key === "Escape") finish();
    if (e.key.toLowerCase() === "m") toggle();
  });
  let firstFlight = true;
  function start() {
    if (!cinema.hidden) return;
    cinema.hidden = false;
    cinema.append(sound);
    world.inert = true;
    cinema.style.opacity = 1;
    skip.focus({preventScroll:true});
    selectAudio(true);
    setMuted(firstFlight ? false : muted);
    firstFlight = false;
    elapsed = 0;
    startTime = null;
    resize();
    addEventListener("resize", resize);
    resume();
  }
  function finish(completed = false) {
    if (cinema.hidden) return;
    ++attempt;
    trackEvent(completed ? "intro-complete" : "intro-skip", completed ? "Галактика · Интро досмотрено" : "Галактика · Интро пропущено");
    cancelAnimationFrame(frame);
    removeEventListener("resize", resize);
    document.querySelector(".tools").prepend(sound);
    gate.hidden = true;
    cinema.hidden = true;
    world.inert = false;
    canvas.width = canvas.height = 1;
    fly = null;
    selectAudio(false);
    if (!muted && !document.hidden) audio.play().catch(error => {
      if (cinema.hidden && error.name !== "AbortError") setMuted(true);
    });
    onFinish();
  }
  // Direct links start on the map without taking over audio playback.
  selectAudio(false);
  setMuted(true);
  return {start, skip: () => finish(), toggle};
}
