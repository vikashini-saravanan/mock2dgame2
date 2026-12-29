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
  hudPos: document.getElementById("hudPos"),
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
  // Playable clockwork alchemist character
  player: {
    x: CONFIG.width / 2,
    y: CONFIG.height / 2 + 30,
    vx: 0,
    vy: 0,
    radius: 22,
    maxSpeed: 240,
    accel: 1450,
    friction: 1150,
    facing: 1, // 1 = right, -1 = left
    moving: false,
    walkCycle: 0,
    bobOffset: 0,
    tilt: 0,
    trail: [],
    trailTimer: 0,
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

  // Prevent stuck keys if tab or window loses focus
  window.addEventListener("blur", () => {
    input.keys.clear();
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

  const p = game.player;
  const hasInput = moveX !== 0 || moveY !== 0;

  if (hasInput) {
    const length = Math.hypot(moveX, moveY);
    moveX /= length;
    moveY /= length;

    p.vx += moveX * p.accel * dt;
    p.vy += moveY * p.accel * dt;

    if (moveX < -0.01) p.facing = -1;
    else if (moveX > 0.01) p.facing = 1;
  } else {
    // Smooth friction deceleration when no movement keys are held
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 0) {
      const drop = p.friction * dt;
      const newSpeed = Math.max(0, speed - drop);
      const scale = newSpeed / speed;
      p.vx *= scale;
      p.vy *= scale;
    }
  }

  // Clamp velocity to maxSpeed so diagonal movement is consistent
  const currentSpeed = Math.hypot(p.vx, p.vy);
  if (currentSpeed > p.maxSpeed) {
    const clampScale = p.maxSpeed / currentSpeed;
    p.vx *= clampScale;
    p.vy *= clampScale;
  }

  const speedRatio = Math.min(1, Math.hypot(p.vx, p.vy) / p.maxSpeed);
  p.moving = speedRatio > 0.08;

  if (p.moving) {
    p.walkCycle += dt * (4 + speedRatio * 9);
    p.bobOffset = Math.abs(Math.sin(p.walkCycle)) * (1.5 + speedRatio * 3);
  } else {
    // Gentle idle breathing bob
    p.walkCycle += dt * 2.5;
    p.bobOffset = Math.sin(p.walkCycle) * 1.6;
  }

  // Subtle lean in the horizontal velocity direction
  const targetTilt = (p.vx / p.maxSpeed) * 0.1;
  p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 10);

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Keep player inside the canvas bounds and damp velocity on walls
  const padX = p.radius + 10;
  const padY = p.radius + 14;
  if (p.x < padX) {
    p.x = padX;
    p.vx = Math.max(0, p.vx);
  } else if (p.x > CONFIG.width - padX) {
    p.x = CONFIG.width - padX;
    p.vx = Math.min(0, p.vx);
  }
  if (p.y < padY) {
    p.y = padY;
    p.vy = Math.max(0, p.vy);
  } else if (p.y > CONFIG.height - padY) {
    p.y = CONFIG.height - padY;
    p.vy = Math.min(0, p.vy);
  }

  // Emit subtle aether trail while moving briskly
  if (speedRatio > 0.35) {
    p.trailTimer += dt;
    if (p.trailTimer >= 0.045) {
      p.trailTimer = 0;
      p.trail.push({
        x: p.x - p.facing * 8,
        y: p.y + 12,
        r: 2.5 + speedRatio * 2,
        life: 0.35,
        maxLife: 0.35,
      });
    }
  }
  for (let i = p.trail.length - 1; i >= 0; i--) {
    p.trail[i].life -= dt;
    if (p.trail[i].life <= 0) {
      p.trail.splice(i, 1);
    }
  }

  // Update visible position in HUD
  ui.hudPos.textContent = `${Math.round(p.x)}, ${Math.round(p.y)}`;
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

function drawPlayerTrail() {
  const trail = game.player.trail;
  for (let i = 0; i < trail.length; i++) {
    const t = trail[i];
    const alpha = (t.life / t.maxLife) * 0.4;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = CONFIG.colors.aether;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.r * (t.life / t.maxLife), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer() {
  const p = game.player;
  const stride = p.moving ? Math.sin(p.walkCycle) * 6 : 0;
  const armSwing = p.moving ? Math.sin(p.walkCycle) * 5 : Math.sin(game.elapsed * 2.5) * 1.5;

  drawPlayerTrail();

  ctx.save();
  ctx.translate(p.x, p.y);

  // Ground shadow
  const shadowScale = 1 - p.bobOffset * 0.04;
  ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
  ctx.beginPath();
  ctx.ellipse(0, 22, 18 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle brass position ring on the floor
  ctx.strokeStyle = "rgba(92, 200, 215, 0.28)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(0, 22, 24, 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Apply subtle velocity lean and flip horizontally based on facing direction
  ctx.save();
  ctx.rotate(p.tilt);
  ctx.scale(p.facing, 1);
  ctx.translate(0, -p.bobOffset);

  // Aether glow behind backpack alembic
  const aura = ctx.createRadialGradient(-10, -2, 2, -10, -2, 28);
  aura.addColorStop(0, "rgba(92, 200, 215, 0.32)");
  aura.addColorStop(1, "rgba(92, 200, 215, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(-10, -2, 28, 0, Math.PI * 2);
  ctx.fill();

  // Backpack brass alembic flask
  ctx.fillStyle = "#1d2a2e";
  ctx.strokeStyle = CONFIG.colors.brassBright;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-17, -12, 10, 18, 4);
  ctx.fill();
  ctx.stroke();

  // Glowing liquid inside the alembic flask
  const liquidLevel = 8 + Math.sin(game.elapsed * 4) * 1.5;
  ctx.fillStyle = CONFIG.colors.aether;
  ctx.beginPath();
  ctx.roundRect(-15.5, 4 - liquidLevel, 7, liquidLevel, 2);
  ctx.fill();

  // Animated legs / boots
  ctx.fillStyle = "#2b2016";
  ctx.strokeStyle = CONFIG.colors.brassDark;
  ctx.lineWidth = 1.2;
  // Back leg
  ctx.beginPath();
  ctx.roundRect(-7 - stride * 0.7, 10, 6, 12, 2);
  ctx.fill();
  ctx.stroke();
  // Front leg
  ctx.beginPath();
  ctx.roundRect(1 + stride * 0.7, 10, 6, 12, 2);
  ctx.fill();
  ctx.stroke();

  // Alchemist coat / cloak body
  ctx.fillStyle = "#3f2c1b";
  ctx.strokeStyle = CONFIG.colors.brass;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-9, -8);
  ctx.lineTo(9, -8);
  ctx.lineTo(12, 13);
  ctx.lineTo(-12, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brass chest trim / belt
  ctx.fillStyle = CONFIG.colors.brass;
  ctx.fillRect(-10, 2, 20, 3);
  ctx.fillStyle = CONFIG.colors.brassBright;
  ctx.fillRect(0, 1, 5, 5);

  // Front arm holding a tiny lantern / pointer
  ctx.strokeStyle = "#4d3520";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(6, -3);
  ctx.lineTo(13, 3 + armSwing * 0.5);
  ctx.stroke();

  // Head
  ctx.fillStyle = "#e8d2b4";
  ctx.strokeStyle = CONFIG.colors.brassDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, -17, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Clockwork alchemist cap / brim
  ctx.fillStyle = "#2b1d12";
  ctx.strokeStyle = CONFIG.colors.brass;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, -20, 10.5, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-12, -21, 24, 3);

  // Brass goggles with glowing aether lens
  ctx.fillStyle = CONFIG.colors.brassBright;
  ctx.beginPath();
  ctx.arc(4, -17, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CONFIG.colors.aether;
  ctx.beginPath();
  ctx.arc(4.5, -17, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function render() {
  drawBackground();
  drawHorologyMotif();
  drawMotes();
  drawPlayer();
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
