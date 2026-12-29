"use strict";

/**
 * Horology Alembic - Phase 1: Project Setup
 * Core HTML5 Canvas, game loop, input handling, and state structure.
 */

const CONFIG = {
  width: 960,
  height: 540,
  maxDelta: 0.05, // Clamp dt to prevent huge jumps when tab is unfocused
  colors: {
    bgCenter: "#211913",
    bgEdge: "#0f0c09",
    brass: "#c9a24b",
    brassBright: "#e8c978",
    brassDim: "#5d4822",
    aether: "#5cc8d7",
    ink: "#efe4c8",
  },
};

const GameState = {
  TITLE: "title",
  PLAYING: "playing",
  PAUSED: "paused",
};

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  overlay: document.getElementById("overlay"),
  overlayTitle: document.getElementById("overlayTitle"),
  overlayMessage: document.getElementById("overlayMessage"),
  startBtn: document.getElementById("startBtn"),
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
};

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
    ui.overlayTitle.textContent = "Horology Alembic";
    ui.overlayMessage.textContent = "Press Start to enter the clockwork workshop.";
    ui.startBtn.textContent = "Start";
  } else if (nextState === GameState.PAUSED) {
    ui.overlay.classList.remove("hidden");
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
}

function update(dt) {
  game.elapsed += dt;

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
  const grad = ctx.createRadialGradient(
    CONFIG.width / 2,
    CONFIG.height / 2,
    40,
    CONFIG.width / 2,
    CONFIG.height / 2,
    CONFIG.width * 0.62
  );
  grad.addColorStop(0, CONFIG.colors.bgCenter);
  grad.addColorStop(1, CONFIG.colors.bgEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

  // Subtle workshop grid
  ctx.strokeStyle = "rgba(201, 162, 75, 0.06)";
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
}

function drawGear(cx, cy, outerRadius, innerRadius, teeth, angle, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    } else {
      ctx.lineTo(Math.cos(a0) * innerRadius, Math.sin(a0) * innerRadius);
    }
    ctx.lineTo(Math.cos(a1) * outerRadius, Math.sin(a1) * outerRadius);
    ctx.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    ctx.lineTo(Math.cos(a3) * innerRadius, Math.sin(a3) * innerRadius);
  }
  ctx.closePath();
  ctx.stroke();

  // Inner ring
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawHorologyMotif() {
  const cx = CONFIG.width / 2;
  const cy = CONFIG.height / 2;

  drawGear(cx, cy, 170, 154, 24, game.elapsed * 0.12, "rgba(201, 162, 75, 0.22)");
  drawGear(cx, cy, 118, 106, 16, -game.elapsed * 0.2, "rgba(232, 201, 120, 0.18)");

  // Outer astrolabe ring
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(201, 162, 75, 0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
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
  setupCanvas();
  bindEvents();
  setState(GameState.TITLE);
  requestAnimationFrame(loop);
}

init();
