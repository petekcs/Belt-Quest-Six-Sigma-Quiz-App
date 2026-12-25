// Belt Quest: screens, scoring and the scoreboard. Everything stays on the device.
const BELTS = {
  white: { name: "White Belt", about: "First steps and key words" },
  yellow: { name: "Yellow Belt", about: "Tools of the team member" },
  green: { name: "Green Belt", about: "Statistics and DMAIC in practice" },
  black: { name: "Black Belt", about: "DOE and advanced analysis" },
};
const ROUND = 12;
const PASS = 9;
const app = document.getElementById("app");

const load = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* play on without saving */ }
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

let game = null; // the round in progress
let screen = "home";
let boardBelt = "white";

// Days played, for the streak. A finished round or the widget's daily question counts.
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
function playedDays() {
  const fromWidget = window.AndroidHost?.widgetDays?.() || "";
  return new Set([...load("bq.days", []), ...fromWidget.split(",").filter(Boolean)]);
}
function markToday() {
  save("bq.days", [...playedDays().add(dayKey(new Date()))].sort().slice(-400));
  syncDays();
}
// Tells the Android app, so the streak widget shows rounds played here too.
function syncDays() {
  window.AndroidHost?.syncDays?.([...playedDays()].join(","));
}
function streak() {
  const days = playedDays();
  const d = new Date();
  d.setHours(12);
  const today = days.has(dayKey(d));
  if (!today) d.setDate(d.getDate() - 1); // yesterday's streak is still alive until midnight
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return { n, today };
}

// A challenge code carries the belt, the question set and the score to beat: G-3437-850.
const challengeCode = () => `${game.belt[0] === "b" ? "B" : game.belt[0].toUpperCase()}-${game.code}-${game.score}`;
function readCode(text) {
  const m = /^\s*([WYGB])[\s-]*(\d{4})(?:[\s-]+(\d{1,4}))?\s*$/i.exec(text);
  if (!m) return null;
  const belt = Object.keys(BELTS).find((id) => id[0] === m[1].toLowerCase());
  return { belt, code: Number(m[2]), target: m[3] ? Number(m[3]) : null };
}

// A small seeded generator, so a challenge code gives friends the same questions.
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function start(belt, code = 1000 + Math.floor(Math.random() * 9000), target = null) {
  const random = seeded(code * 31 + Object.keys(BELTS).indexOf(belt));
  const questions = shuffle(BANK[belt], random).slice(0, ROUND).map(([q, right, a, b, c, why]) => ({
    q, right, why, options: shuffle([right, a, b, c], random),
  }));
  game = { belt, code, target, questions, at: 0, score: 0, correct: 0, streak: 0, best: 0, picked: null, hidden: [], fifty: true, missed: [], saved: null };
  show("play");
}

function answer(i) {
  if (game.picked !== null) return;
  const item = game.questions[game.at];
  game.picked = i;
  if (item.options[i] === item.right) {
    game.streak++;
    game.correct++;
    game.best = Math.max(game.best, game.streak);
    game.gain = 100 + 10 * Math.min(game.streak - 1, 5);
    game.score += game.gain;
  } else {
    game.streak = 0;
    game.gain = 0;
    game.missed.push(game.at);
  }
  navigator.vibrate?.(game.gain ? 20 : [60, 40, 60]);
  render();
  document.getElementById("next").scrollIntoView({ block: "nearest" });
}

function next() {
  if (game.at + 1 < game.questions.length) {
    game.at++;
    game.picked = null;
    game.hidden = [];
    show("play");
  } else {
    markToday();
    show("result");
  }
}

function fifty() {
  if (!game.fifty || game.picked !== null) return;
  const item = game.questions[game.at];
  const wrong = item.options.map((o, i) => (o === item.right ? -1 : i)).filter((i) => i >= 0);
  game.hidden = shuffle(wrong, Math.random).slice(0, 2);
  game.fifty = false;
  render();
}

function record() {
  if (game.saved) return;
  const name = document.getElementById("name").value.trim().slice(0, 16) || "Player";
  save("bq.name", name);
  const boards = load("bq.boards", {});
  const entry = { name, score: game.score, correct: game.correct, at: Date.now() };
  boards[game.belt] = [...(boards[game.belt] || []), entry].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, 10);
  save("bq.boards", boards);
  game.saved = entry.at;
  boardBelt = game.belt;
  show("board");
}

function shareText() {
  return `Belt Quest 🥋 ${BELTS[game.belt].name}: ${game.score} points, ${game.correct}/${ROUND} right.\nCan you beat me? Challenge code ${challengeCode()}`;
}
async function share() {
  if (window.AndroidHost) return window.AndroidHost.share(shareText());
  try {
    await navigator.clipboard.writeText(shareText());
    toast("Result copied");
  } catch {
    toast("Copy is blocked here");
  }
}
let toastTimer;
function toast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), 1800);
}

const views = {
  home() {
    const boards = load("bq.boards", {});
    const s = streak();
    return `<div class="top"><button class="flame ${s.today ? "lit" : ""}" data-do="flame" aria-label="Streak: ${s.n} days">🔥 ${s.n}</button></div>
      <h1>Belt Quest</h1><p class="sub">Choose your belt. ${ROUND} questions. Beat your best.</p>
      <div class="stack">${Object.entries(BELTS).map(([id, b]) => `
        <button class="belt ${id}" data-do="start" data-belt="${id}"><span class="knot"></span>
          <span><b>${b.name}</b><small>${b.about}</small></span>
          <em>${boards[id]?.length ? `Best<br>${boards[id][0].score}` : "New"}</em></button>`).join("")}
        <button data-do="board">🏆 Scoreboard</button>
      </div>
      <h2 class="gap">Got a challenge?</h2>
      <input id="code" maxlength="14" autocapitalize="characters" autocomplete="off" placeholder="Code, e.g. G-3437-850" aria-label="Challenge code">
      <button class="gap" data-do="challenge">Play challenge</button>`;
  },
  play() {
    const item = game.questions[game.at];
    const done = game.picked !== null;
    const ok = done && item.options[game.picked] === item.right;
    return `<div class="hud"><button data-do="quit">✕ Quit</button><span>${game.at + 1} / ${ROUND}</span><span>⭐ ${game.score}</span></div>
      ${game.target === null ? "" : `<p class="target">🎯 Score to beat: ${game.target}</p>`}
      <div class="bar"><i style="width:${((game.at + (done ? 1 : 0)) / ROUND) * 100}%"></i></div>
      <div class="streak">${game.streak > 1 ? `🔥 ${game.streak} in a row` : ""}</div>
      <div class="q">${esc(item.q)}</div>
      <div class="stack">${item.options.map((o, i) => {
        const cls = done ? (o === item.right ? "right" : i === game.picked ? "wrong" : "") : game.hidden.includes(i) ? "gone" : "";
        return `<button class="opt ${cls}" data-do="answer" data-i="${i}" ${done || game.hidden.includes(i) ? "disabled" : ""}>${esc(o)}</button>`;
      }).join("")}</div>
      ${done
        ? `<div class="why"><b>${ok ? `✅ Correct +${game.gain}` : "❌ Not quite"}</b>${esc(item.why)}</div>
           <button id="next" class="primary" data-do="next">${game.at + 1 < ROUND ? "Next question" : "See my score"}</button>`
        : `<button class="gap" data-do="fifty" ${game.fifty ? "" : "disabled"}>${game.fifty ? "⚡ 50:50 (once per game)" : "50:50 used"}</button>`}`;
  },
  result() {
    const passed = game.correct >= PASS;
    const stars = game.correct === ROUND ? 3 : passed ? 2 : game.correct >= ROUND / 2 ? 1 : 0;
    return `<h2 class="gap">${passed ? `${BELTS[game.belt].name} cleared!` : "Keep training"}</h2>
      <div class="stars" aria-label="${stars} of 3 stars">${"★".repeat(stars)}${"☆".repeat(3 - stars)}</div>
      <div class="score">${game.score}</div>
      <p class="sub">${game.correct} of ${ROUND} right · best run ${game.best}<br>Challenge code ${challengeCode()}</p>
      ${game.target === null ? "" : `<p class="target">${game.score > game.target ? "🏆 You beat" : game.score === game.target ? "🤝 You tied" : "🎯 You did not beat"} ${game.target}</p>`}
      <div class="stack">
        ${game.saved ? "" : `<input id="name" maxlength="16" placeholder="Your name" aria-label="Your name" value="${esc(load("bq.name", ""))}">
        <button class="primary" data-do="record">Save to scoreboard</button>`}
        <button data-do="share">📤 ${window.AndroidHost ? "Share result" : "Copy result to share"}</button>
        ${game.missed.length ? `<button data-do="review">Review ${game.missed.length} missed</button>` : ""}
        <div class="pair"><button data-do="again">Play again</button><button data-do="home">Menu</button></div>
      </div>`;
  },
  review() {
    return `<h2>Missed questions</h2>${game.missed.map((i) => {
      const m = game.questions[i];
      return `<div class="miss"><b>${esc(m.q)}</b><p>${esc(m.right)}</p><small>${esc(m.why)}</small></div>`;
    }).join("")}<button class="primary" data-do="result">Back to score</button>`;
  },
  board() {
    const rows = load("bq.boards", {})[boardBelt] || [];
    return `<h2>🏆 Scoreboard</h2>
      <div class="tabs">${Object.entries(BELTS).map(([id, b]) => `<button data-do="tab" data-belt="${id}" aria-pressed="${id === boardBelt}">${b.name.split(" ")[0]}</button>`).join("")}</div>
      ${rows.length
        ? `<ol>${rows.map((r, i) => `<li class="${game && r.at === game.saved ? "me" : ""}"><span>${["🥇", "🥈", "🥉"][i] || `${i + 1}.`} ${esc(r.name)}</span><b>${esc(r.score)}</b></li>`).join("")}</ol>`
        : `<p class="sub">No scores yet. Play a round!</p>`}
      <div class="stack">${game?.saved ? `<button data-do="result">Back to my result</button>` : ""}<button class="primary" data-do="home">Menu</button></div>`;
  },
};

function render() {
  app.innerHTML = views[screen]();
}
function show(name) {
  screen = name;
  render();
  window.scrollTo(0, 0);
}

let quitArmed = 0;
function quit() {
  // Two taps, so a bumpy bus ride does not throw a round away.
  if (Date.now() - quitArmed < 2500) return show("home");
  quitArmed = Date.now();
  toast("Tap again to quit");
}

app.addEventListener("click", (event) => {
  const b = event.target.closest("[data-do]");
  if (!b) return;
  const { do: action, belt, i } = b.dataset;
  if (action === "start") start(belt);
  else if (action === "answer") answer(Number(i));
  else if (action === "tab") { boardBelt = belt; render(); }
  else if (action === "again") start(game.belt);
  else if (action === "challenge") {
    const c = readCode(document.getElementById("code").value);
    if (c) start(c.belt, c.code, c.target);
    else toast("Code looks like G-3437-850");
  } else if (action === "flame") {
    const s = streak();
    toast(s.today ? `${s.n}-day streak. Done for today!` : s.n ? `Play today to keep your ${s.n}-day streak` : "Play a round to start a streak");
  } else if (action === "home" || action === "board" || action === "review" || action === "result") show(action);
  else ({ next, fifty, record, share, quit })[action]?.();
});

// The Android back button: returns true when the game handled it.
window.appBack = () => {
  if (screen === "home") return false;
  if (screen === "play") quit();
  else show(screen === "review" ? "result" : "home");
  return true;
};

// Back in the app: the widget may have added to the streak.
window.appResume = () => { if (screen === "home") render(); };

// Keeps a round going if a new version of the page is published while it is open.
window.claude?.hot?.snapshot(() => ({ game, screen, boardBelt }));
const boot = (data) => {
  if (data?.game) ({ game, screen, boardBelt } = data);
  render();
  syncDays();
};
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
