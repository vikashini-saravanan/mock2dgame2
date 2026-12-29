"use strict";

/**
 * Horology Alembic - Phase 2: Pocket Watch Background
 * Layered mechanical clockwork interior, brass gears, dial ticks, and alchemy atmosphere.
 */

const CONFIG = {
  width: 960,
  height: 540,
  maxDelta: 0.05, // Clamp dt to prevent huge jumps when tab is unfocused
  colors: {
    bgCenter: "#2a1e14",
    bgMid: "#19120d",
    bgEdge: "#0b0806",
    brass: "#c9a24b",
    brassBright: "#efd385",
    brassDark: "#6a4f1f",
    brassDim: "#473518",
    copper: "#9e663b",
    aether: "#5cc8d7",
    ruby: "#b83b4d",
    ink: "#efe4c8",
  },
};

const ROMAN_NUMERALS = [
  "XII",
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
];

const GameState = {
  TITLE: "title",
  INSTRUCTIONS: "instructions",
  PLAYING: "playing",
  PAUSED: "paused",
};

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayMessage: document.getElementById("overlayMessage"),
  titleActions: document.getElementById("titleActions"),
  instructionsPanel: document.getElementById("instructionsPanel"),
  startBtn: document.getElementById("startBtn"),
  instructionsBtn: document.getElementById("instructionsBtn"),
  backBtn: document.getElementById("backBtn"),
  hudState: document.getElementById("hudState"),
  hudFps: document.getElementById("hudFps"),
};

const input = {
  keys: new Set(),
  mouse: { x: CONFIG.width / 2, y: CONFIG.height / 2, inside: false },
};

const game = {
  state: GameState.TITLE,
  elapsed: 0,
  lastTime: 0,
  fpsTimer: 0,
  fpsFrames: 0,
  fps: 0,
  // Placeholder player/alembic vessel for Phase 1 verification
  vessel: {
    x: CONFIG.width / 2,
    y: CONFIG.height / 2,
    radius: 16,
    speed: 220,
  },
  gears: [
    // Deep background structural gears
    { x: 165, y: 120, outer: 112, inner: 98, teeth: 20, spokes: 6, speed: 0.08, phase: 0.2, style: "dark", jewel: "ruby" },
    { x: 805, y: 415, outer: 126, inner: 110, teeth: 22, spokes: 6, speed: -0.07, phase: 0.5, style: "dark", jewel: "ruby" },
    { x: 810, y: 115, outer: 78, inner: 67, teeth: 14, spokes: 5, speed: -0.14, phase: 0.1, style: "copper", jewel: "aether" },
    { x: 145, y: 425, outer: 86, inner: 74, teeth: 16, spokes: 5, speed: 0.13, phase: 0.4, style: "copper", jewel: "aether" },
    // Midground interlocking pocket-watch gears
    { x: 480, y: 270, outer: 178, inner: 160, teeth: 28, spokes: 8, speed: 0.05, phase: 0, style: "brass", jewel: null },
    { x: 480, y: 270, outer: 112, inner: 99, teeth: 18, spokes: 6, speed: -0.11, phase: 0.3, style: "bright", jewel: null },
    { x: 315, y: 182, outer: 52, inner: 43, teeth: 12, spokes: 4, speed: 0.22, phase: 0.15, style: "brass", jewel: "ruby" },
    { x: 645, y: 358, outer: 56, inner: 47, teeth: 12, spokes: 4, speed: -0.2, phase: 0.6, style: "brass", jewel: "ruby" },
    { x: 632, y: 176, outer: 40, inner: 33, teeth: 10, spokes: 4, speed: 0.3, phase: 0.25, style: "copper", jewel: "aether" },
    { x: 330, y: 368, outer: 44, inner: 36, teeth: 10, spokes: 4, speed: -0.26, phase: 0.4, style: "copper", jewel: "aether" },
  ],
  motes: [],
};

function createMotes(count) {
  const motes = [];
  for (let i = 0; i < count; i++) {
    const isAether = i % 3 === 0;
    motes.push({
      x: Math.random() * CONFIG.width,
      y: Math.random() * CONFIG.height,
      r: 0.9 + Math.random() * 1.9,
      speedY: 8 + Math.random() * 16,
      drift: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.18 + Math.random() * 0.38,
      color: isAether ? CONFIG.colors.aether : CONFIG.colors.brassBright,
    });
  }
  return motes;
}

function setupCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = CONFIG.width * dpr;
  canvas.height = CONFIG.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function setState(nextState) {
  game.state = nextState;
  ui.hudState.textContent =
    nextState.charAt(0).toUpperCase() + nextState.slice(1);

  if (nextState === GameState.TITLE) {
    ui.overlay.classList.remove("hidden");
    ui.titleActions.classList.remove("hidden");
    ui.instructionsPanel.classList.add("hidden");
    ui.instructionsBtn.classList.remove("hidden");
    ui.overlayTitle.textContent = "Horology Alembic";
    ui.overlayMessage.textContent = "Balance the gears. Distill the aether.";
    ui.startBtn.textContent = "Start Game";
  } else if (nextState === GameState.INSTRUCTIONS) {
    ui.overlay.classList.remove("hidden");
    ui.titleActions.classList.add("hidden");
    ui.instructionsPanel.classList.remove("hidden");
    ui.overlayTitle.textContent = "Instructions";
    ui.overlayMessage.textContent = "Master the clockwork laboratory.";
  } else if (nextState === GameState.PAUSED) {
    ui.overlay.classList.remove("hidden");
    ui.titleActions.classList.remove("hidden");
    ui.instructionsPanel.classList.add("hidden");
    ui.instructionsBtn.classList.add("hidden");
    ui.overlayTitle.textContent = "Paused";
    ui.overlayMessage.textContent = "The gears hold their breath.";
    ui.startBtn.textContent = "Resume";
  } else {
    ui.overlay.classList.add("hidden");
  }
}

function bindEvents() {
  window.addEventListener("resize", setupCanvas);

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (
      ["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)
    ) {
      event.preventDefault();
    }

    if (key === "p" || key === "escape") {
      if (game.state === GameState.PLAYING) {
        setState(GameState.PAUSED);
      } else if (game.state === GameState.PAUSED) {
        setState(GameState.PLAYING);
      }
      return;
    }

    input.keys.add(key);
  });

  window.addEventListener("keyup", (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  canvas.addEventListener("mousemove", (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = ((event.clientX - rect.left) / rect.width) * CONFIG.width;
    input.mouse.y = ((event.clientY - rect.top) / rect.height) * CONFIG.height;
    input.mouse.inside = true;
  });

  canvas.addEventListener("mouseleave", () => {
    input.mouse.inside = false;
  });

  ui.startBtn.addEventListener("click", () => {
    setState(GameState.PLAYING);
  });

  ui.instructionsBtn.addEventListener("click", () => {
    setState(GameState.INSTRUCTIONS);
  });

  ui.backBtn.addEventListener("click", () => {
    setState(GameState.TITLE);
  });
}

function update(dt) {
  game.elapsed += dt;

  // Drift alchemy laboratory dust/aether motes
  for (let i = 0; i < game.motes.length; i++) {
    const m = game.motes[i];
    m.y -= m.speedY * dt;
    m.x += Math.sin(game.elapsed * m.drift + m.phase) * 8 * dt;
    if (m.y < -6) {
      m.y = CONFIG.height + 6;
      m.x = Math.random() * CONFIG.width;
    }
  }

  if (game.state !== GameState.PLAYING) {
    return;
  }

  let moveX = 0;
  let moveY = 0;

  if (input.keys.has("w") || input.keys.has("arrowup")) moveY -= 1;
  if (input.keys.has("s") || input.keys.has("arrowdown")) moveY += 1;
  if (input.keys.has("a") || input.keys.has("arrowleft")) moveX -= 1;
  if (input.keys.has("d") || input.keys.has("arrowright")) moveX += 1;

  if (moveX !== 0 || moveY !== 0) {
    const length = Math.hypot(moveX, moveY);
    moveX /= length;
    moveY /= length;
  }

  game.vessel.x += moveX * game.vessel.speed * dt;
  game.vessel.y += moveY * game.vessel.speed * dt;

  // Keep vessel inside the canvas bounds
  const pad = game.vessel.radius + 8;
  game.vessel.x = Math.max(pad, Math.min(CONFIG.width - pad, game.vessel.x));
  game.vessel.y = Math.max(pad, Math.min(CONFIG.height - pad, game.vessel.y));
}

function drawBackground() {
  // Warm candlelit alchemy laboratory backdrop
  const grad = ctx.createRadialGradient(
    CONFIG.width / 2,
    CONFIG.height / 2,
    50,
    CONFIG.width / 2,
    CONFIG.height / 2,
    CONFIG.width * 0.65
  );
  grad.addColorStop(0, CONFIG.colors.bgCenter);
  grad.addColorStop(0.55, CONFIG.colors.bgMid);
  grad.addColorStop(1, CONFIG.colors.bgEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  // Subtle recessed aether glow behind the pocket-watch centerpiece
  const aetherGlow = ctx.createRadialGradient(
    CONFIG.width / 2,
    CONFIG.height / 2,
    12,
    CONFIG.width / 2,
    CONFIG.height / 2,
    240
  );
  aetherGlow.addColorStop(0, "rgba(92, 200, 215, 0.08)");
  aetherGlow.addColorStop(0.6, "rgba(201, 162, 75, 0.05)");
  aetherGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = aetherGlow;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  // Subtle alchemy workshop drafting grid
  ctx.strokeStyle = "rgba(201, 162, 75, 0.045)";
  ctx.lineWidth = 1;
  const step = 48;
  for (let x = step; x < CONFIG.width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CONFIG.height);
    ctx.stroke();
  }
  for (let y = step; y < CONFIG.height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CONFIG.width, y);
    ctx.stroke();
  }

  // Corner brass rivets framing the watch plate
  const rivets = [
    [28, 28],
    [CONFIG.width - 28, 28],
    [28, CONFIG.height - 28],
    [CONFIG.width - 28, CONFIG.height - 28],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = CONFIG.colors.brassDark;
    ctx.strokeStyle = "rgba(239, 211, 133, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Screw slot
    ctx.strokeStyle = "rgba(11, 8, 6, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(rx - 4, ry - 2);
    ctx.lineTo(rx + 4, ry + 2);
    ctx.stroke();
  }
}

function getGearPalette(style) {
  switch (style) {
    case "bright":
      return { fill: "rgba(196, 152, 68, 0.14)", stroke: "rgba(239, 211, 133, 0.42)" };
    case "copper":
      return { fill: "rgba(158, 102, 59, 0.14)", stroke: "rgba(196, 132, 82, 0.34)" };
    case "dark":
      return { fill: "rgba(92, 68, 28, 0.18)", stroke: "rgba(160, 126, 62, 0.24)" };
    case "brass":
    default:
      return { fill: "rgba(164, 128, 56, 0.12)", stroke: "rgba(201, 162, 75, 0.32)" };
  }
}

function drawGear(gear) {
  const { x, y, outer, inner, teeth, spokes, speed, phase, style, jewel } = gear;
  const angle = phase + game.elapsed * speed;
  const palette = getGearPalette(style);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Outer toothed profile
  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;
    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    } else {
      ctx.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    }
    ctx.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
    ctx.lineTo(Math.cos(a2) * outer, Math.sin(a2) * outer);
    ctx.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
  }
  ctx.closePath();
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner rim
  const rimRadius = inner * 0.78;
  const hubRadius = inner * 0.24;
  ctx.beginPath();
  ctx.arc(0, 0, rimRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Spokes
  for (let i = 0; i < spokes; i++) {
    const sa = (i / spokes) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(sa) * hubRadius, Math.sin(sa) * hubRadius);
    ctx.lineTo(Math.cos(sa) * rimRadius, Math.sin(sa) * rimRadius);
    ctx.stroke();
  }

  // Center hub
  ctx.beginPath();
  ctx.arc(0, 0, hubRadius, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(25, 18, 13, 0.75)";
  ctx.fill();
  ctx.stroke();

  // Optional jewel bearing (ruby or aether)
  if (jewel) {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, hubRadius * 0.45), 0, Math.PI * 2);
    ctx.fillStyle =
      jewel === "aether"
        ? "rgba(92, 200, 215, 0.65)"
        : "rgba(184, 59, 77, 0.65)";
    ctx.fill();
  }

  ctx.restore();
}

function drawPocketWatchDial() {
  const cx = CONFIG.width / 2;
  const cy = CONFIG.height / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer brass bezel rings
  ctx.strokeStyle = "rgba(201, 162, 75, 0.42)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(239, 211, 133, 0.2)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 224, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(201, 162, 75, 0.26)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 194, 0, Math.PI * 2);
  ctx.stroke();

  // Minute and hour tick marks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = isHour ? 210 : 216;
    const r1 = 223;
    ctx.strokeStyle = isHour
      ? "rgba(239, 211, 133, 0.52)"
      : "rgba(201, 162, 75, 0.24)";
    ctx.lineWidth = isHour ? 1.8 : 0.9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Roman numerals around chapter ring
  ctx.fillStyle = "rgba(239, 211, 133, 0.48)";
  ctx.font = "13px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const nr = 204;
    ctx.fillText(ROMAN_NUMERALS[i], Math.cos(a) * nr, Math.sin(a) * nr);
  }

  // Subtle decorative sweeping clock hands
  const sweepAngle = game.elapsed * 0.22 - Math.PI / 2;
  const hourAngle = game.elapsed * 0.03 - Math.PI / 3;

  ctx.strokeStyle = "rgba(239, 211, 133, 0.26)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(hourAngle) * 112, Math.sin(hourAngle) * 112);
  ctx.stroke();

  ctx.strokeStyle = "rgba(92, 200, 215, 0.28)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(Math.cos(sweepAngle + Math.PI) * 28, Math.sin(sweepAngle + Math.PI) * 28);
  ctx.lineTo(Math.cos(sweepAngle) * 176, Math.sin(sweepAngle) * 176);
  ctx.stroke();

  // Center filigree ring
  ctx.strokeStyle = "rgba(201, 162, 75, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawMotes() {
  for (let i = 0; i < game.motes.length; i++) {
    const m = game.motes[i];
    ctx.save();
    ctx.globalAlpha = m.alpha;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHorologyMotif() {
  for (let i = 0; i < game.gears.length; i++) {
    drawGear(game.gears[i]);
  }
  drawPocketWatchDial();
}

function drawVessel() {
  const { x, y, radius } = game.vessel;

  // Soft aether glow
  const glow = ctx.createRadialGradient(x, y, 2, x, y, radius * 2.2);
  glow.addColorStop(0, "rgba(92, 200, 215, 0.45)");
  glow.addColorStop(1, "rgba(92, 200, 215, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Brass flask outline
  ctx.fillStyle = "rgba(92, 200, 215, 0.35)";
  ctx.strokeStyle = CONFIG.colors.brassBright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner core
  ctx.fillStyle = CONFIG.colors.aether;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
}

function render() {
  drawBackground();
  drawHorologyMotif();
  drawMotes();
  drawVessel();
}

function loop(timestamp) {
  if (!game.lastTime) {
    game.lastTime = timestamp;
  }

  const rawDt = (timestamp - game.lastTime) / 1000;
  const dt = Math.min(rawDt, CONFIG.maxDelta);
  game.lastTime = timestamp;

  // FPS counter
  game.fpsFrames += 1;
  game.fpsTimer += rawDt;
  if (game.fpsTimer >= 0.5) {
    game.fps = Math.round(game.fpsFrames / game.fpsTimer);
    ui.hudFps.textContent = String(game.fps);
    game.fpsFrames = 0;
    game.fpsTimer = 0;
  }

  update(dt);
  render();

  requestAnimationFrame(loop);
}

function init() {
  game.motes = createMotes(36);
  setupCanvas();
  bindEvents();
  setState(GameState.TITLE);
  requestAnimationFrame(loop);
}

init();
