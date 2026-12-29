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
  hudVials: document.getElementById("hudVials"),
  hudVapour: document.getElementById("hudVapour"),
  hudFractions: document.getElementById("hudFractions"),
  hudLiquid: document.getElementById("hudLiquid"),
  hudHp: document.getElementById("hudHp"),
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
    y: 446,
    vx: 0,
    vy: 0,
    radius: 22,
    footOffset: 22,
    maxSpeed: 260,
    accel: 1600,
    friction: 1350,
    airControl: 0.72,
    gravity: 1250,
    jumpForce: 530,
    grounded: false,
    coyoteTimer: 0,
    facing: 1, // 1 = right, -1 = left
    moving: false,
    walkCycle: 0,
    bobOffset: 0,
    tilt: 0,
    hp: 3,
    maxHp: 3,
    invulnTimer: 0,
    trail: [],
    trailTimer: 0,
  },
  // Collectible aether vials & patrolling clockwork hazards
  vials: [],
  vialsCollected: 0,
  hazards: [
    { x: 260, y: 454, minX: 160, maxX: 390, r: 14, speed: 78, dir: 1, angle: 0 },
    { x: 700, y: 454, minX: 570, maxX: 800, r: 14, speed: 84, dir: -1, angle: 0 },
  ],
  particles: [],
  // Escapement-pallet alembic mechanism mounted on the apex dais
  alembic: {
    x: 480,
    y: 112,
    range: 86,
    palletAngle: 0,
    escapeAngle: 0,
    tickBoost: 0,
    fractions: 0,
    liquid: 0,
    condensing: false,
    condenseProgress: 0, // 0..1 timed condensation cycle
    storedVials: 0,
    vapourCharge: 0,
    playerInRange: false,
  },
  // Rising vapour particles flowing through the chamber into the alembic
  vapours: [],
  vapourSpawnTimer: 0,
  // Brass clockwork platforms inside the pocket watch chamber
  platforms: [
    // Main laboratory floor deck
    { x: 36, y: 470, w: 888, h: 24, type: "deck", isFloor: true },
    // Lower tier gear-supported bridges
    { x: 100, y: 380, w: 195, h: 16, type: "gearBridge", gearDir: 1 },
    { x: 665, y: 380, w: 195, h: 16, type: "gearBridge", gearDir: -1 },
    // Mid tier gently oscillating clockwork pendulum bridge
    {
      x: 365,
      y: 300,
      baseX: 365,
      w: 230,
      h: 16,
      type: "pendulum",
      amp: 58,
      speed: 0.9,
      phase: 0,
      dx: 0,
    },
    // Upper tier spring-cog perches
    { x: 138, y: 218, w: 170, h: 16, type: "springCog" },
    { x: 652, y: 218, w: 170, h: 16, type: "springCog" },
    // Top apex alembic dais
    { x: 395, y: 142, w: 170, h: 18, type: "apex" },
  ],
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

function createVials() {
  return [
    { x: 198, y: 344, r: 10, collected: false, phase: 0.2 },
    { x: 762, y: 344, r: 10, collected: false, phase: 1.1 },
    { x: 480, y: 262, r: 10, collected: false, phase: 2.0 },
    { x: 222, y: 182, r: 10, collected: false, phase: 2.9 },
    { x: 738, y: 182, r: 10, collected: false, phase: 3.7 },
    { x: 480, y: 104, r: 11, collected: false, phase: 4.5 },
  ];
}

function spawnBurst(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 45 + Math.random() * 110;
    game.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 2 + Math.random() * 2.5,
      color,
      life: 0.42,
      maxLife: 0.42,
    });
  }
}

function circleOverlap(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const sum = ar + br;
  return dx * dx + dy * dy <= sum * sum;
}

function spawnVapour() {
  const startX = 160 + Math.random() * 640;
  const isGold = Math.random() < 0.25;
  game.vapours.push({
    x: startX,
    y: 458,
    r: 6 + Math.random() * 5,
    speedY: 42 + Math.random() * 28,
    phase: Math.random() * Math.PI * 2,
    stage: "rising", // "rising" -> "condensing"
    color: isGold ? CONFIG.colors.brassBright : CONFIG.colors.aether,
  });
}

function updateHudStats() {
  ui.hudVials.textContent = `${game.vialsCollected}/${game.vials.length}`;
  ui.hudVapour.textContent = `${game.alembic.vapourCharge}/3`;
  ui.hudFractions.textContent = String(game.alembic.fractions);
  ui.hudLiquid.textContent = String(game.alembic.liquid);
  ui.hudHp.textContent = String(game.player.hp);
}

function tryCondenseFraction() {
  const a = game.alembic;
  if (!a.playerInRange || a.storedVials <= 0 || a.condensing) {
    return;
  }
  a.storedVials -= 1;
  a.fractions += 1;
  a.condensing = true;
  a.condenseProgress = 0;
  a.tickBoost = 1.6;
  // Pull nearby vapour particles into the alembic dome
  for (let i = 0; i < game.vapours.length; i++) {
    const v = game.vapours[i];
    if (circleOverlap(a.x, a.y, 170, v.x, v.y, v.r)) {
      v.stage = "condensing";
    }
  }
  spawnBurst(a.x, a.y - 10, CONFIG.colors.brassBright, 12);
  updateHudStats();
}

function resetRun() {
  const p = game.player;
  p.x = CONFIG.width / 2;
  p.y = 446;
  p.vx = 0;
  p.vy = 0;
  p.hp = p.maxHp;
  p.invulnTimer = 0;
  p.trail.length = 0;
  game.vials = createVials();
  game.vialsCollected = 0;
  game.alembic.fractions = 0;
  game.alembic.liquid = 0;
  game.alembic.condensing = false;
  game.alembic.condenseProgress = 0;
  game.alembic.storedVials = 0;
  game.alembic.vapourCharge = 0;
  game.alembic.tickBoost = 0;
  game.vapours.length = 0;
  game.vapourSpawnTimer = 0;
  game.particles.length = 0;
  updateHudStats();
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

    if (key === "e" && game.state === GameState.PLAYING && !event.repeat) {
      tryCondenseFraction();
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

  // Update moving clockwork platforms
  for (let i = 0; i < game.platforms.length; i++) {
    const plat = game.platforms[i];
    if (plat.type === "pendulum") {
      const nextX = plat.baseX + Math.sin(game.elapsed * plat.speed + plat.phase) * plat.amp;
      plat.dx = nextX - plat.x;
      plat.x = nextX;
    } else {
      plat.dx = 0;
    }
  }

  // Update patrolling clockwork hazard cogs
  for (let i = 0; i < game.hazards.length; i++) {
    const h = game.hazards[i];
    h.x += h.speed * h.dir * dt;
    h.angle += h.dir * dt * 4.5;
    if (h.x <= h.minX) {
      h.x = h.minX;
      h.dir = 1;
    } else if (h.x >= h.maxX) {
      h.x = h.maxX;
      h.dir = -1;
    }
  }

  // Update escapement-pallet alembic mechanism
  const alb = game.alembic;
  if (alb.tickBoost > 0) {
    alb.tickBoost = Math.max(0, alb.tickBoost - dt);
  }
  if (alb.condensing) {
    alb.condenseProgress += dt * 0.85;
    if (alb.condenseProgress >= 1) {
      alb.condensing = false;
      alb.condenseProgress = 0;
      alb.liquid += 1;
      spawnBurst(alb.x + 38, alb.y + 16, CONFIG.colors.aether, 16);
      spawnBurst(alb.x, alb.y + 6, CONFIG.colors.brassBright, 10);
      updateHudStats();
    }
  }
  const tickRate = alb.tickBoost > 0 || alb.condensing ? 11 : 4.2;
  alb.palletAngle = Math.sin(game.elapsed * tickRate) * 0.28;
  alb.escapeAngle += dt * (alb.tickBoost > 0 || alb.condensing ? 4.2 : 1.1);

  // Spawn and update vapour particles flowing into the alembic
  game.vapourSpawnTimer += dt;
  if (game.vapourSpawnTimer >= 0.85 && game.vapours.length < 10) {
    game.vapourSpawnTimer = 0;
    spawnVapour();
  }
  for (let i = game.vapours.length - 1; i >= 0; i--) {
    const v = game.vapours[i];
    if (v.stage === "condensing") {
      // Spiral smoothly toward the alembic dome
      const dx = alb.x - v.x;
      const dy = alb.y - v.y;
      v.x += dx * Math.min(1, dt * 6);
      v.y += dy * Math.min(1, dt * 6);
      if (Math.hypot(dx, dy) < 18) {
        spawnBurst(alb.x, alb.y, v.color, 6);
        game.vapours.splice(i, 1);
      }
      continue;
    }

    // Gentle rising drift steering softly toward the alembic X position
    v.y -= v.speedY * dt;
    const pullToAlembic = (alb.x - v.x) * 0.28 * dt;
    v.x += pullToAlembic + Math.sin(game.elapsed * 2.2 + v.phase) * 18 * dt;

    if (v.y <= alb.y + 22) {
      v.stage = "condensing";
      continue;
    }

    // Player can capture/condense rising vapour directly while playing
    if (
      game.state === GameState.PLAYING &&
      circleOverlap(game.player.x, game.player.y, game.player.radius, v.x, v.y, v.r + 3)
    ) {
      spawnBurst(v.x, v.y, v.color, 7);
      game.vapours.splice(i, 1);
      alb.vapourCharge += 1;
      if (alb.vapourCharge >= 3) {
        alb.vapourCharge = 0;
        alb.storedVials += 1;
      }
      updateHudStats();
    }
  }

  // Update burst particles
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const pt = game.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.94;
    pt.vy *= 0.94;
    pt.life -= dt;
    if (pt.life <= 0) {
      game.particles.splice(i, 1);
    }
  }

  if (game.state !== GameState.PLAYING) {
    return;
  }

  let moveX = 0;

  if (input.keys.has("a") || input.keys.has("arrowleft")) moveX -= 1;
  if (input.keys.has("d") || input.keys.has("arrowright")) moveX += 1;

  const jumpPressed =
    input.keys.has(" ") || input.keys.has("w") || input.keys.has("arrowup");

  const p = game.player;
  const accelFactor = p.grounded ? 1 : p.airControl;

  if (moveX !== 0) {
    p.vx += moveX * p.accel * accelFactor * dt;
    p.facing = moveX < 0 ? -1 : 1;
  } else {
    // Smooth friction deceleration (slightly softer in mid-air)
    const speedX = Math.abs(p.vx);
    if (speedX > 0) {
      const drop = p.friction * (p.grounded ? 1 : 0.45) * dt;
      const newSpeed = Math.max(0, speedX - drop);
      p.vx = Math.sign(p.vx) * newSpeed;
    }
  }

  // Clamp horizontal speed
  p.vx = Math.max(-p.maxSpeed, Math.min(p.maxSpeed, p.vx));

  // Coyote time allows jumping briefly after walking off a platform edge
  if (p.grounded) {
    p.coyoteTimer = 0.1;
  } else {
    p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  }

  if (jumpPressed && p.coyoteTimer > 0) {
    p.vy = -p.jumpForce;
    p.grounded = false;
    p.coyoteTimer = 0;
  }

  // Apply gravity
  p.vy += p.gravity * dt;

  const prevBottom = p.y + p.footOffset;
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Keep player inside horizontal canvas bounds
  const padX = p.radius + 10;
  if (p.x < padX) {
    p.x = padX;
    p.vx = Math.max(0, p.vx);
  } else if (p.x > CONFIG.width - padX) {
    p.x = CONFIG.width - padX;
    p.vx = Math.min(0, p.vx);
  }

  // Resolve top-surface landing collisions with clockwork platforms
  p.grounded = false;
  const newBottom = p.y + p.footOffset;
  if (p.vy >= 0) {
    for (let i = 0; i < game.platforms.length; i++) {
      const plat = game.platforms[i];
      const withinX = p.x + 12 > plat.x && p.x - 12 < plat.x + plat.w;
      const crossedTop = prevBottom <= plat.y + 8 && newBottom >= plat.y;
      if (withinX && crossedTop) {
        p.y = plat.y - p.footOffset;
        p.x += plat.dx || 0;
        p.vy = 0;
        p.grounded = true;
        break;
      }
    }
  }

  // Fallback floor clamp
  const floorY = CONFIG.height - p.footOffset - 8;
  if (p.y > floorY) {
    p.y = floorY;
    p.vy = 0;
    p.grounded = true;
  }

  // Top ceiling clamp
  if (p.y < p.radius + 12) {
    p.y = p.radius + 12;
    p.vy = Math.max(0, p.vy);
  }

  const speedRatio = Math.min(1, Math.abs(p.vx) / p.maxSpeed);
  p.moving = p.grounded && speedRatio > 0.08;

  if (p.moving) {
    p.walkCycle += dt * (4 + speedRatio * 9);
    p.bobOffset = Math.abs(Math.sin(p.walkCycle)) * (1.5 + speedRatio * 3);
  } else if (p.grounded) {
    // Gentle idle breathing bob
    p.walkCycle += dt * 2.5;
    p.bobOffset = Math.sin(p.walkCycle) * 1.6;
  } else {
    // Slight tuck while airborne
    p.bobOffset = 0;
  }

  // Subtle lean in the horizontal velocity direction
  const targetTilt = (p.vx / p.maxSpeed) * 0.1;
  p.tilt += (targetTilt - p.tilt) * Math.min(1, dt * 10);

  // Emit subtle aether trail while moving briskly or jumping
  if (speedRatio > 0.35 || !p.grounded) {
    p.trailTimer += dt;
    if (p.trailTimer >= 0.045) {
      p.trailTimer = 0;
      p.trail.push({
        x: p.x - p.facing * 6,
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

  // Invulnerability countdown after hazard hit
  if (p.invulnTimer > 0) {
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  }

  // Collision check: player vs collectible aether vials
  for (let i = 0; i < game.vials.length; i++) {
    const v = game.vials[i];
    if (v.collected) continue;
    const vy = v.y + Math.sin(game.elapsed * 3.2 + v.phase) * 5;
    if (circleOverlap(p.x, p.y - 2, p.radius, v.x, vy, v.r + 2)) {
      v.collected = true;
      game.vialsCollected += 1;
      game.alembic.storedVials += 1;
      spawnBurst(v.x, vy, CONFIG.colors.aether, 12);
      updateHudStats();
    }
  }

  // Collision check: player vs patrolling saw-cog hazards
  if (p.invulnTimer <= 0) {
    for (let i = 0; i < game.hazards.length; i++) {
      const h = game.hazards[i];
      if (circleOverlap(p.x, p.y, p.radius - 3, h.x, h.y, h.r)) {
        p.hp = Math.max(0, p.hp - 1);
        p.invulnTimer = 1.1;
        // Knockback impulse away from hazard
        const pushDir = p.x < h.x ? -1 : 1;
        p.vx = pushDir * 240;
        p.vy = -290;
        p.grounded = false;
        spawnBurst(p.x, p.y, CONFIG.colors.ruby, 14);
        updateHudStats();
        if (p.hp <= 0) {
          resetRun();
        }
        break;
      }
    }
  }

  // Check if player is within range of the escapement-pallet alembic
  alb.playerInRange = circleOverlap(
    p.x,
    p.y,
    p.radius,
    alb.x,
    alb.y,
    alb.range
  );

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

function drawMiniGear(cx, cy, radius, teeth, angle, strokeColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  const inner = radius * 0.78;
  const step = (Math.PI * 2) / teeth;

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    if (i === 0) ctx.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    else ctx.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    ctx.lineTo(Math.cos(a2) * radius, Math.sin(a2) * radius);
    ctx.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
  }
  ctx.closePath();
  ctx.fillStyle = "#2b1f13";
  ctx.fill();
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = CONFIG.colors.brassBright;
  ctx.fill();
  ctx.restore();
}

function drawPlatforms() {
  for (let i = 0; i < game.platforms.length; i++) {
    const plat = game.platforms[i];
    ctx.save();

    // Draw underside mechanical structures based on platform type
    if (plat.type === "gearBridge") {
      const angle = game.elapsed * 0.9 * (plat.gearDir || 1);
      drawMiniGear(plat.x + 18, plat.y + plat.h + 4, 14, 10, angle, CONFIG.colors.brass);
      drawMiniGear(plat.x + plat.w - 18, plat.y + plat.h + 4, 14, 10, -angle, CONFIG.colors.brass);
      // Cross-truss struts
      ctx.strokeStyle = "rgba(201, 162, 75, 0.32)";
      ctx.lineWidth = 1.4;
      for (let tx = plat.x + 34; tx < plat.x + plat.w - 34; tx += 28) {
        ctx.beginPath();
        ctx.moveTo(tx, plat.y + plat.h);
        ctx.lineTo(tx + 14, plat.y + plat.h + 9);
        ctx.lineTo(tx + 28, plat.y + plat.h);
        ctx.stroke();
      }
    } else if (plat.type === "pendulum") {
      // Guide rail track showing oscillation path
      const railStart = plat.baseX - plat.amp + 10;
      const railEnd = plat.baseX + plat.amp + plat.w - 10;
      ctx.strokeStyle = "rgba(201, 162, 75, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(railStart, plat.y + plat.h / 2);
      ctx.lineTo(railEnd, plat.y + plat.h / 2);
      ctx.stroke();

      // End pulley cogs on the track
      drawMiniGear(railStart, plat.y + plat.h / 2, 7, 8, -game.elapsed * 1.4, CONFIG.colors.brassDark);
      drawMiniGear(railEnd, plat.y + plat.h / 2, 7, 8, game.elapsed * 1.4, CONFIG.colors.brassDark);
    } else if (plat.type === "springCog") {
      // Twin coiled brass springs beneath perch
      const sxPositions = [plat.x + 36, plat.x + plat.w - 36];
      ctx.strokeStyle = CONFIG.colors.brass;
      ctx.lineWidth = 1.6;
      for (const sx of sxPositions) {
        ctx.beginPath();
        ctx.moveTo(sx - 6, plat.y + plat.h);
        ctx.lineTo(sx + 6, plat.y + plat.h + 5);
        ctx.lineTo(sx - 6, plat.y + plat.h + 10);
        ctx.lineTo(sx + 6, plat.y + plat.h + 15);
        ctx.stroke();
      }
      drawMiniGear(plat.x + plat.w / 2, plat.y + plat.h + 6, 11, 8, game.elapsed * 1.2, CONFIG.colors.copper);
    } else if (plat.type === "apex") {
      // Glowing aether conduit underneath the apex dais
      const glow = ctx.createRadialGradient(
        plat.x + plat.w / 2,
        plat.y + plat.h + 2,
        4,
        plat.x + plat.w / 2,
        plat.y + plat.h + 2,
        58
      );
      glow.addColorStop(0, "rgba(92, 200, 215, 0.35)");
      glow.addColorStop(1, "rgba(92, 200, 215, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(plat.x + plat.w / 2, plat.y + plat.h + 2, 58, 0, Math.PI * 2);
      ctx.fill();
      drawMiniGear(plat.x + plat.w / 2, plat.y + plat.h + 6, 12, 10, game.elapsed * 0.8, CONFIG.colors.aether);
    }

    // Platform drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
    ctx.beginPath();
    ctx.roundRect(plat.x + 2, plat.y + 4, plat.w, plat.h, 4);
    ctx.fill();

    // Main mahogany & brass body gradient
    const grad = ctx.createLinearGradient(0, plat.y, 0, plat.y + plat.h);
    if (plat.type === "apex") {
      grad.addColorStop(0, "#7a5b28");
      grad.addColorStop(0.45, "#3d2c16");
      grad.addColorStop(1, "#1e160d");
    } else if (plat.type === "pendulum") {
      grad.addColorStop(0, "#5c4a2b");
      grad.addColorStop(0.45, "#2f2416");
      grad.addColorStop(1, "#1a130b");
    } else {
      grad.addColorStop(0, plat.isFloor ? "#4f3a1d" : "#5e4621");
      grad.addColorStop(0.35, "#332515");
      grad.addColorStop(1, "#1e150c");
    }
    ctx.fillStyle = grad;
    ctx.strokeStyle =
      plat.type === "apex" ? CONFIG.colors.brassBright : CONFIG.colors.brass;
    ctx.lineWidth = plat.type === "apex" ? 2 : 1.6;
    ctx.beginPath();
    ctx.roundRect(plat.x, plat.y, plat.w, plat.h, 4);
    ctx.fill();
    ctx.stroke();

    // Deck grating lines on the main floor
    if (plat.type === "deck") {
      ctx.strokeStyle = "rgba(239, 211, 133, 0.16)";
      ctx.lineWidth = 1;
      for (let gx = plat.x + 36; gx < plat.x + plat.w - 20; gx += 44) {
        ctx.beginPath();
        ctx.moveTo(gx, plat.y + 4);
        ctx.lineTo(gx, plat.y + plat.h - 4);
        ctx.stroke();
      }
    }

    // Bright top brass trim highlight
    ctx.strokeStyle =
      plat.type === "apex"
        ? "rgba(92, 200, 215, 0.65)"
        : "rgba(239, 211, 133, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(plat.x + 4, plat.y + 1.5);
    ctx.lineTo(plat.x + plat.w - 4, plat.y + 1.5);
    ctx.stroke();

    // Rivets at platform ends
    ctx.fillStyle =
      plat.type === "pendulum" ? CONFIG.colors.aether : CONFIG.colors.brassBright;
    ctx.beginPath();
    ctx.arc(plat.x + 10, plat.y + plat.h / 2, 2.3, 0, Math.PI * 2);
    ctx.arc(plat.x + plat.w - 10, plat.y + plat.h / 2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawVials() {
  for (let i = 0; i < game.vials.length; i++) {
    const v = game.vials[i];
    if (v.collected) continue;
    const bobY = v.y + Math.sin(game.elapsed * 3.2 + v.phase) * 5;

    ctx.save();
    ctx.translate(v.x, bobY);

    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
    glow.addColorStop(0, "rgba(92, 200, 215, 0.5)");
    glow.addColorStop(1, "rgba(92, 200, 215, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    // Cork & neck
    ctx.fillStyle = CONFIG.colors.brassBright;
    ctx.fillRect(-3.5, -12, 7, 5);

    // Glass bulb
    ctx.fillStyle = "rgba(92, 200, 215, 0.85)";
    ctx.strokeStyle = CONFIG.colors.brassBright;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 1, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glass highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(-2.5, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawHazards() {
  for (let i = 0; i < game.hazards.length; i++) {
    const h = game.hazards[i];
    ctx.save();

    const glow = ctx.createRadialGradient(h.x, h.y, 2, h.x, h.y, h.r + 14);
    glow.addColorStop(0, "rgba(184, 59, 77, 0.42)");
    glow.addColorStop(1, "rgba(184, 59, 77, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r + 14, 0, Math.PI * 2);
    ctx.fill();

    drawMiniGear(h.x, h.y, h.r, 10, h.angle, CONFIG.colors.ruby);
    ctx.restore();
  }
}

function drawVapours() {
  for (let i = 0; i < game.vapours.length; i++) {
    const v = game.vapours[i];
    ctx.save();
    ctx.translate(v.x, v.y);

    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, v.r * 2.4);
    glow.addColorStop(0, v.color === CONFIG.colors.brassBright
      ? "rgba(239, 211, 133, 0.52)"
      : "rgba(92, 200, 215, 0.48)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, v.r * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = v.color;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, v.r * 0.75, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.beginPath();
    ctx.arc(-v.r * 0.22, -v.r * 0.22, v.r * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawParticles() {
  for (let i = 0; i < game.particles.length; i++) {
    const pt = game.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawAlembic() {
  const a = game.alembic;
  ctx.save();
  ctx.translate(a.x, a.y);

  // Ambient condensation glow
  const glowRadius = a.tickBoost > 0 ? 74 : 52;
  const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, glowRadius);
  glow.addColorStop(
    0,
    a.tickBoost > 0 ? "rgba(239, 211, 133, 0.45)" : "rgba(92, 200, 215, 0.3)"
  );
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Escapement wheel behind the retort dome
  drawMiniGear(0, -24, 18, 12, a.escapeAngle, CONFIG.colors.brassBright);

  // Oscillating anchor pallet arm
  ctx.save();
  ctx.translate(0, -44);
  ctx.rotate(a.palletAngle);
  ctx.strokeStyle = CONFIG.colors.brassBright;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-18, 8);
  ctx.lineTo(0, 0);
  ctx.lineTo(18, 8);
  ctx.stroke();
  ctx.fillStyle = CONFIG.colors.ruby;
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glass alembic dome
  ctx.fillStyle = "rgba(92, 200, 215, 0.24)";
  ctx.strokeStyle = CONFIG.colors.brassBright;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 8, 22, Math.PI, 0);
  ctx.lineTo(22, 28);
  ctx.lineTo(-22, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rising vapour inside the dome
  for (let i = 0; i < 3; i++) {
    const wy = 22 - ((game.elapsed * 22 + i * 11) % 28);
    const wx = Math.sin(game.elapsed * 3 + i * 2) * 8;
    ctx.fillStyle = "rgba(92, 200, 215, 0.55)";
    ctx.beginPath();
    ctx.arc(wx, wy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Condensation pressure progress arc when converting fraction -> liquid
  if (a.condensing) {
    ctx.strokeStyle = CONFIG.colors.aether;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 8, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * a.condenseProgress);
    ctx.stroke();

    // Falling liquid droplet down the condenser spout
    const dropY = 14 + ((game.elapsed * 90) % 16);
    ctx.fillStyle = CONFIG.colors.aether;
    ctx.beginPath();
    ctx.arc(38, dropY, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Condenser coil pipe connecting dome to liquid collector flask
  ctx.strokeStyle = CONFIG.colors.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 14);
  ctx.lineTo(38, 14);
  ctx.lineTo(38, 22);
  ctx.stroke();

  // Liquid collector flask next to the alembic dome
  ctx.fillStyle = "#192528";
  ctx.strokeStyle = CONFIG.colors.brassBright;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(30, 12, 16, 18, 4);
  ctx.fill();
  ctx.stroke();
  const liquidFill = Math.min(14, a.liquid * 3 + (a.condensing ? a.condenseProgress * 3 : 0));
  if (liquidFill > 0) {
    ctx.fillStyle = CONFIG.colors.aether;
    ctx.beginPath();
    ctx.roundRect(32, 28 - liquidFill, 12, liquidFill, 2);
    ctx.fill();
  }

  // Interactive prompt when player is near the apex alembic
  if (a.playerInRange && game.state === GameState.PLAYING) {
    ctx.font = "12px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillStyle = a.storedVials > 0 ? CONFIG.colors.brassBright : CONFIG.colors.ink;
    let label;
    if (a.condensing) {
      label = `Condensing Liquid... ${Math.round(a.condenseProgress * 100)}%`;
    } else if (a.storedVials > 0) {
      label = `[E] Condense Vapour (${a.storedVials} ready)`;
    } else {
      label = "Collect Aether Vials to Condense";
    }
    ctx.fillText(label, 0, -58);
  }

  ctx.restore();
}

function render() {
  drawBackground();
  drawHorologyMotif();
  drawMotes();
  drawPlatforms();
  drawVapours();
  drawAlembic();
  drawVials();
  drawHazards();
  drawParticles();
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
  resetRun();
  setupCanvas();
  bindEvents();
  setState(GameState.TITLE);
  requestAnimationFrame(loop);
}

init();
