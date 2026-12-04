// Change these two dates for your own event
const start = new Date("2026-12-03T16:39:00+01:00");
const end = new Date("2026-12-04T08:01:00+01:00");
const $ = id => document.getElementById(id);

function format(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const pad = n => String(n).padStart(2, "0");
  return `${pad(Math.floor(s / 3600))}h ${pad(Math.floor(s / 60) % 60)}min ${pad(s % 60)}`;
}

function tick() {
  const now = new Date();
  const before = now < start;
  $("elapsedLabel").textContent = before ? "La nuit commence dans :" : "La nuit a commencé depuis :";
  $("elapsed").textContent = format(before ? start - now : Math.min(now, end) - start);
  $("remaining").textContent = format(end - Math.max(now, start));
}
tick();
setInterval(tick, 1000);

$("fullscreen").onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

$("burger").onclick = () => $("menu").classList.toggle("open");
$("menu").onclick = () => $("menu").classList.remove("open");

// Side dots and active menu link
const sections = [...document.querySelectorAll("section")];
sections.forEach(section => {
  const dot = document.createElement("a");
  dot.href = "#" + section.id;
  dot.setAttribute("aria-label", section.id);
  $("dots").appendChild(dot);
});

function highlight() {
  const current = sections.filter(s => s.getBoundingClientRect().top <= innerHeight / 2).pop() || sections[0];
  document.querySelectorAll(".dots a, #menu a").forEach(a =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + current.id));
}
addEventListener("scroll", highlight);
highlight();

// Demo only: nothing is sent or saved
$("form").onsubmit = e => {
  e.preventDefault();
  const name = e.target.querySelector("input").value;
  $("result").textContent = `Démo : équipe « ${name} » prête ! (aucune donnée envoyée)`;
  e.target.reset();
};

// ===== Casse-briques =====
(() => {
  const add = html => {
    document.body.insertAdjacentHTML("beforeend", html);
    return document.body.lastElementChild;
  };

  // ---------- Sound (generated, no audio files) ----------
  let audio, muted = false;
  function sound(freq, time = 0.12, type = "square", volume = 0.08) {
    if (muted) return;
    audio ||= new AudioContext();
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq / 3), t + time);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + time);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + time);
  }

  // ---------- Shake ----------
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function shake(power = 6, time = 220) {
    if (still) return;
    const frames = Array.from({ length: 8 }, (_, i) => ({
      translate: i === 7 ? "0 0" : `${(Math.random() - .5) * power * 2}px ${(Math.random() - .5) * power * 2}px`
    }));
    // main and nav only, so the paddle and ball stay steady
    document.querySelectorAll("main, nav, .timer").forEach(el => el.animate(frames, { duration: time }));
  }
  function tremble(el) {
    el.classList.remove("tremble");
    void el.offsetWidth;
    el.classList.add("tremble");
  }

  // ---------- Intro ----------
  const intro = add(`<div id="intro">
    <div id="grow"><div id="spinWrap"><div id="ring"></div><div id="icon">🌙</div></div></div>
    <button id="click">Click here</button><div id="clock"></div></div>`);
  document.body.style.overflow = "hidden";
  const clock = setInterval(() => {
    intro.querySelector("#clock").textContent =
      ["elapsedLabel", "elapsed"].map(i => document.getElementById(i).textContent).join(" ") + " · Plus que : " + document.getElementById("remaining").textContent;
  }, 200);

  let clicks = 0;
  intro.querySelector("#click").onclick = e => {
    clicks++;
    sound(200 + clicks * 150, 0.25, "sawtooth");
    tremble(intro);
    if (clicks <= 3) {
      intro.querySelector("#grow").style.transform = `scale(${1 + clicks * 0.35})`;
      if (clicks === 3) e.target.textContent = "Entrer 💥";
    } else { // size stops at 3, next click enters
      clearInterval(clock);
      intro.remove();
      document.body.style.overflow = "";
      scrollTo({ top: 0, behavior: "instant" });
      start();
    }
  };

  // ---------- Game ----------
  function start() {
    const paddle = add(`<div id="paddle"></div>`);
    const ball = add(`<div id="ball"></div>`);
    const hud = add(`<div id="hud"><span></span><button>Pause</button><button>Réparer</button><button>Son: ON</button></div>`);
    const [pause, repair, mute] = hud.querySelectorAll("button");
    mute.onclick = () => { muted = !muted; mute.textContent = muted ? "Son: OFF" : "Son: ON"; };
    const solid = [...document.querySelectorAll("h1,h2,.btn,nav a,.timer button,.art,summary")];
    const soft = [...document.querySelectorAll("p,li,input,.timer strong")];
    const touched = new Set();
    let x = innerWidth / 2, y = innerHeight - 80, vx = 5, vy = -6;
    let px = innerWidth / 2, score = 0, paused = false, done = false, lastScroll = 0;

    const showScore = () => hud.firstChild.textContent = `Casse : ${score}`;
    showScore();
    addEventListener("pointermove", e => px = e.clientX);
    addEventListener("pointerdown", e => px = e.clientX);
    addEventListener("keydown", e => {
      if (e.key === "ArrowLeft") px -= 60;
      if (e.key === "ArrowRight") px += 60;
      px = Math.max(0, Math.min(innerWidth, px));
    });
    pause.onclick = () => { paused = !paused; pause.textContent = paused ? "Continuer" : "Pause"; };
    repair.onclick = () => location.reload();

    // Broken glass drawn on a layer fixed over the screen
    const glass = add(`<canvas id="glass"></canvas>`);
    const ctx = glass.getContext("2d");
    const fit = () => { glass.width = innerWidth; glass.height = innerHeight; };
    fit();
    addEventListener("resize", fit);
    const rand = (a, b) => a + Math.random() * (b - a);

    function stroke(points, width) {
      // dark edge then bright edge, to give the glass some depth
      for (const [offset, color, w] of [[2, "rgba(0,0,0,.6)", width + 1], [0, "rgba(225,245,255,.85)", width]]) {
        ctx.beginPath();
        points.forEach(([x, y], i) => ctx[i ? "lineTo" : "moveTo"](x + offset, y + offset));
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.stroke();
      }
    }

    function crack(cx, cy, big = false) {
      sound(big ? 2600 : rand(1400, 2000), big ? 0.18 : 0.07, "triangle");
      shake(big ? 30 : 18, 250);
      // fade older cracks so the game stays visible
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,.12)";
      ctx.fillRect(0, 0, glass.width, glass.height);
      ctx.globalCompositeOperation = "source-over";

      const count = big ? 16 : 9, length = big ? 380 : 150;
      const rays = Array.from({ length: count }, (_, i) => {
        let angle = i / count * Math.PI * 2 + rand(-.2, .2), x = cx, y = cy;
        const points = [[x, y]], step = length * rand(.5, 1.3) / 5;
        for (let k = 0; k < 5; k++) {
          angle += rand(-.25, .25);
          x += Math.cos(angle) * step;
          y += Math.sin(angle) * step;
          points.push([x, y]);
        }
        stroke(points.slice(0, 3), big ? 2.5 : 1.8);
        stroke(points.slice(2), 1);
        return points;
      });
      // spider web between neighbouring rays, with a few reflecting shards
      rays.forEach((ray, i) => {
        const next = rays[(i + 1) % count];
        for (const k of [1, 2, 3]) if (Math.random() < .65) stroke([ray[k], next[k]], .8);
        if (Math.random() < .5) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(...ray[1]);
          ctx.lineTo(...next[1]);
          ctx.fillStyle = `rgba(200,235,255,${rand(.08, .3)})`;
          ctx.fill();
        }
      });
      // point of impact
      ctx.beginPath();
      ctx.arc(cx, cy, big ? 14 : 6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,.8)";
      ctx.fill();
    }

    // shockwave ring where something breaks
    function impact(el) {
      if (still) return;
      const r = el.getBoundingClientRect();
      const wave = add(`<i class="wave"></i>`);
      wave.style.left = r.left + r.width / 2 + "px";
      wave.style.top = r.top + r.height / 2 + "px";
      wave.animate([{ scale: .2, opacity: 1 }, { scale: 11, opacity: 0 }], { duration: 650, easing: "ease-out" })
        .onfinish = () => wave.remove();
    }

    function explode(el) {
      sound(120, 0.6, "sawtooth", 0.25);
      sound(60, 0.7, "square", 0.2);
      sound(900, 0.1);
      shake(55, 600);
      impact(el);
      touched.add(el);
      const r = el.getBoundingClientRect();
      el.classList.add("broken");
      for (let i = 0; i < 80; i++) {
        const b = add(`<i class="bit"></i>`);
        b.style.left = r.left + Math.random() * r.width + "px";
        b.style.top = r.top + Math.random() * r.height + "px";
        b.style.background = ["#efc527cc", "#22b8c8cc", "#dff4ffcc", "#ffffff88"][i % 4];
        b.animate(
          [{ transform: "none", opacity: 1 },
           { transform: `translate(${Math.random() * 500 - 250}px,${innerHeight * (.5 + Math.random())}px) rotate(1440deg) scale(.4)`, opacity: 0 }],
          { duration: 1200, easing: "cubic-bezier(.4,0,1,1)" }
        ).onfinish = () => b.remove();
      }
      score++;
      showScore();
    }

    const over = el => {
      if (touched.has(el)) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && x + 20 > r.left && x - 20 < r.right && y + 20 > r.top && y - 20 < r.bottom;
    };

    function finale() {
      done = true;
      sound(80, 1.5, "sawtooth", 0.2);
      shake(25, 1500);
      paddle.remove();
      ball.remove();
      const rest = [...solid, ...soft, ...document.querySelectorAll("details,footer,form")]
        .filter(el => !touched.has(el));
      // everything left explodes, one after another, then the final message
      rest.forEach((el, i) => setTimeout(() => explode(el), i * 80));
      setTimeout(() => {
        const end = add(`<div id="intro"><h1>💥 TOUT CASSÉ !</h1><p></p><button id="click">Reconstruire le site</button></div>`);
        end.querySelector("p").textContent = `Éléments détruits : ${score}`;
        end.querySelector("button").onclick = () => location.reload();
      }, rest.length * 80 + 1200);
    }

    let last = performance.now();
    function loop(now) {
      const dt = Math.min((now - last) / 16.7, 2);
      last = now;
      if (done) return;
      paddle.style.left = px - 75 + "px";
      if (!paused) {
        x += vx * dt;
        y += vy * dt;
        if (x < 20 || x > innerWidth - 20) {
          vx = x < 20 ? Math.abs(vx) : -Math.abs(vx);
          crack(x, y);
        }
        if (y < 20) { vy = Math.abs(vy); crack(x, y); }

        const top = innerHeight - 36;
        if (vy > 0 && y + 20 >= top && y < top + 14 && Math.abs(x - px) < 85) {
          vy = -Math.abs(vy);
          vx = (x - px) / 10;
          sound(440, 0.09);
          tremble(paddle);
        }
        // the ball reaches the bottom: scroll down
        if (y > innerHeight - 20) {
          y = innerHeight - 20;
          vy = -Math.abs(vy);
          crack(x, y);
          const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 5;
          if (atEnd) return finale();
          if (now - lastScroll > 500) {
            scrollBy({ top: innerHeight * 0.35, behavior: "smooth" });
            lastScroll = now;
          }
        }

        const hit = solid.find(over);
        if (hit) { crack(x, y, true); explode(hit); vy = -vy; }
        const text = soft.find(over);
        if (text) { touched.add(text); crack(x, y); tremble(text); }
        ball.style.transform = `translate(${x - 20}px,${y - 20}px)`;
      }
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }
})();
