// The flash follows the attack of the edited soundtrack. Travel is measured
// in seconds so the camera and particles stay in sync at different frame rates.
function createFlight({canvas, galaxy, motion, projection, onFinish, trackEvent}) {
  const cinema = canvas.parentElement;
  const world = document.querySelector("#world");
  const sound = document.querySelector("#sound");
  const play = document.querySelector("#launch");
  const ctx = canvas.getContext("2d", {alpha:false});
  const track = new Audio("flight.mp3");
  const theme = new Audio("orbit.mp3");
  theme.loop = true;
  theme.volume = .45;
  track.volume = .66;
  let muted = true, userMuted = false, frame, startTime, elapsed = 0;
  let w, h, unit, scale, fly, orbitTop;
  const tau = 2*Math.PI;
  const clamp = t => Math.max(0, Math.min(1, t));
  const ease = t => clamp(t)**2*(3-2*clamp(t));
  const burst = 1.24;
  const intake = 1.76;
  const collapse = 5.56;
  const duration = 8.6;
  function setSound(on) {
    muted = !on;
    sound.ariaLabel = sound.title = on ? "Выключить звук" : "Включить звук";
    sound.setAttribute("aria-pressed", String(on));
    sound.querySelector("use").setAttribute("href", on ? "#volume" : "#silent");
    play.title = userMuted ? "Посмотреть заставку без звука" : "Посмотреть заставку со звуком";
    if (!on || cinema.hidden) track.pause();
    if (!on || !cinema.hidden) theme.pause();
    if (!on || document.hidden) return;
    const audio = cinema.hidden ? theme : track;
    // A user may unlock sound midway through an otherwise silent flight.
    if (audio === track) track.currentTime = elapsed + (performance.now()-startTime)/1000;
    audio.play().catch(error => {
      if (error.name !== "AbortError" && audio === (cinema.hidden ? theme : track)) setSound(false);
    });
  }
  function toggle() {
    userMuted = !muted;
    setSound(!userMuted);
    trackEvent(userMuted ? "sound-off" : "sound-on", userMuted ? "Галактика · Звук выключен" : "Галактика · Звук включён");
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
  function explosion(t) {
    const charge = ease(1+t/burst);
    const wave = clamp(t/.86);
    const flash = ease((t+.03)/.12)*(1-ease((t-.18)/.77));
    const radius = unit*(.024+.065*charge+.64*flash);
    ctx.save();
    ctx.globalAlpha = 1-ease(t/1.26);
    glow(radius*2.7,"#1041bf");
    glow(radius,"#58bbff");
    glow(radius*.7,"#e7faff");
    glow(radius*.52,"#ffffff");
    glow(radius*3,"#90eeff",.015);
    ctx.rotate(.72);
    glow(radius*.95,"#bbfaff",.02);
    ctx.rotate(1.57);
    glow(radius*.95,"#bbfaff",.02);
    if (wave > 0 && wave < 1) {
      const r = unit * (1-(1-wave)**2)*.94;
      ctx.globalAlpha = 1-wave;
      const gradient = ctx.createRadialGradient(0,0,.7*r,0,0,r);
      gradient.addColorStop(0,"#327aff00");
      gradient.addColorStop(.68,"#408aff6b");
      gradient.addColorStop(.8,"#9debff");
      gradient.addColorStop(1,"#5daaff00");
      ctx.fillStyle=gradient;
      ctx.fillRect(-r,-r,2*r,2*r);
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
      const fade = far ? .78 : ease(age/.16);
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
    const opening = ease(progress/.12)*(1-ease((progress-.88)/.12));
    const radius = unit*.13*opening;
    if (radius > 0) {
      const rim = ctx.createRadialGradient(0,0,0,0,0,radius);
      rim.addColorStop(0, "#010216");
      rim.addColorStop(.38, "#071449");
      rim.addColorStop(.45, "#377bdb");
      rim.addColorStop(.5, "#f7ffff");
      rim.addColorStop(.58, "#76deffce");
      rim.addColorStop(1, "#3876ff00");
      ctx.fillStyle = rim;
      ctx.fillRect(-radius,-radius,2*radius,2*radius);
    }
    // Map the full symbol sequence from the main intro to the time between
    // the blast and the camera pulling away from the vortex.
    fly ??= createIntroPictograms(ctx, {spaced: true});
    fly(.15 + progress*.67, w, h, unit <= 600, orbitTop);
  }
  function draw(t) {
    const age = t-burst;
    const end = projection();
    const approach = ease((t-5.22)/2.62);
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#010313";
    ctx.fillRect(0,0,w,h);
    ctx.translate(w/2+(end.cx-w/2)*approach,h/2+(end.cy-h/2)*approach);
    ctx.globalCompositeOperation = "lighter";
    if (motion.matches) {
      drawDisc(end.diameter,end.tilt,0,.4+.6*ease(t/4));
      cinema.style.opacity = 1-ease((t-7.66)/.94);
      return;
    }
    const pullback = ease((t-4.6)/1.08);
    if (age > 0 && pullback < 1) {
      const vortex = ease(age/.59)*(1-pullback);
      const size = Math.hypot(w,h)*(.22+ease(age/1.5)*1.22)*(1-.92*pullback);
      drawDisc(size,1,age*.98,vortex*.54);
      drawDisc(size*1.25,1,age*.72,.28*vortex);
      ctx.globalAlpha = vortex*.78;
      glow(size*.22,"#388eff");
      glow(size*.47,"#0a409f");
      ctx.globalAlpha = 1;
    }
    if (pullback > 0) {
      const size = end.diameter * (.047+.953*approach**2);
      const flatten = .83-.66*ease((t-5.3)/.95)+(end.tilt-.17)*ease((t-6.25)/1.59);
      drawDisc(size,flatten,-1.85*(1-approach),pullback);
    }
    dust(t);
    if (age<1.26) explosion(age);
    ctx.globalCompositeOperation = "source-over";
    drawIntake(t);
    cinema.style.opacity = 1-ease((t-7.66)/.94);
  }
  function tick(now) {
    const clock = elapsed+Math.max(0,now-startTime)/1000;
    const t = !track.paused && track.currentTime > clock-.45 ? track.currentTime : clock;
    if (t >= duration) return finish(true);
    draw(t);
    frame = requestAnimationFrame(tick);
  }
  function resume() {
    if (document.hidden) return;
    startTime = performance.now();
    setSound(!muted);
    frame = requestAnimationFrame(tick);
  }
  function visibility() {
    if (document.hidden) {
      theme.pause();
      if (!cinema.hidden) {
        track.pause();
        cancelAnimationFrame(frame);
        elapsed += (performance.now()-startTime)/1000;
      }
    } else if (!cinema.hidden) resume();
    else if (!muted) setSound(true);
  }
  document.addEventListener("visibilitychange", visibility);
  addEventListener("keydown", e => {
    if (cinema.hidden) return;
    if (e.key === "Escape") finish();
    if (e.key.toLowerCase() === "m") toggle();
  });
  function start() {
    if (!cinema.hidden) return;
    trackEvent("intro-start", "Галактика · Начало интро");
    cinema.hidden = false;
    cinema.append(sound);
    world.inert = true;
    cinema.style.opacity = 1;
    document.querySelector("#skip").focus();
    muted = userMuted;
    elapsed = 0;
    resize();
    addEventListener("resize", resize);
    resume();
  }
  function finish(completed = false) {
    if (cinema.hidden) return;
    trackEvent(completed ? "intro-complete" : "intro-skip", completed ? "Галактика · Интро досмотрено" : "Галактика · Интро пропущено");
    cancelAnimationFrame(frame);
    removeEventListener("resize", resize);
    track.pause();
    document.querySelector(".tools").prepend(sound);
    cinema.hidden = true;
    world.inert = false;
    canvas.width = canvas.height = 1;
    fly = null;
    setSound(!muted);
    onFinish();
  }
  return {start, skip: () => finish(), toggle};
}
