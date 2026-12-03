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
