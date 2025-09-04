(() => {
  'use strict';

  // Canvas setup with HiDPI support
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const playBtn = document.getElementById('playBtn');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');

  const DPR = Math.max(1, Math.floor(window.devicePixelRatio || 1));

  function resizeCanvas() {
    // Use intrinsic width/height as base, scale by DPR for crispness
    const w = canvas.getAttribute('width')|0; // default 480
    const h = canvas.getAttribute('height')|0; // default 720
    canvas.width = w * DPR;
    canvas.height = h * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Game constants
  const GRAVITY = 1400; // px/s^2
  const FLAP_VELOCITY = -420; // px/s upward
  const PIPE_GAP_MIN = 150;
  const PIPE_GAP_MAX = 220;
  const PIPE_WIDTH = 80;
  const PIPE_INTERVAL = 1400; // ms
  const SCROLL_SPEED = 180; // px/s
  const GROUND_HEIGHT = 90;
  const BAT_RADIUS = 18; // for collision circle

  const WORLD = {
    w: canvas.width / DPR,
    h: canvas.height / DPR,
  };

  // Utility
  const rand = (a, b) => a + Math.random() * (b - a);

  // State
  let state = 'menu'; // menu | playing | dead
  let score = 0;
  let best = +localStorage.getItem('flappy-bat-best') || 0;
  bestEl.textContent = `Best: ${best}`;

  // Soft clouds for a bright sky
  const clouds = Array.from({ length: 12 }, () => ({
    x: Math.random() * WORLD.w,
    y: rand(20, WORLD.h - GROUND_HEIGHT - 220),
    s: rand(0.7, 1.5), // scale
    z: rand(0.3, 0.7), // parallax factor
  }));

  // Bat player
  class Bat {
    constructor() {
      this.reset();
    }
    reset() {
      this.x = WORLD.w * 0.28;
      this.y = WORLD.h * 0.45;
      this.vy = 0;
      this.rot = 0;
      this.flapPhase = 0; // 0..1 for wing animation
    }
    flap() {
      this.vy = FLAP_VELOCITY;
      this.flapPhase = 1; // trigger wing-up
    }
    update(dt) {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      // rotation tilt based on vy
      this.rot = Math.atan2(this.vy, 300);
      // wing phase decay
      this.flapPhase = Math.max(0, this.flapPhase - dt * 2.4);
    }
    get collider() {
      return { x: this.x, y: this.y, r: BAT_RADIUS };
    }
    draw(g) {
      const { x, y } = this;
      g.save();
      g.translate(x, y);
      g.rotate(this.rot * 0.6);

      // Bat silhouette (black)
      const t = this.flapPhase;
      const wingUp = 1 - t; // 0..1
      const wingAngle = -0.9 + wingUp * 1.0; // flap between up/down

      // Body (oval)
      g.fillStyle = '#000000';
      g.beginPath();
      g.ellipse(0, 0, 14, 18, 0, 0, Math.PI * 2);
      g.fill();

      // Ears
      g.beginPath();
      g.moveTo(-5, -14);
      g.lineTo(-1, -22);
      g.lineTo(3, -14);
      g.closePath();
      g.fill();

      // Wings (left/right)
      drawWing(g, -1, wingAngle);
      drawWing(g, +1, wingAngle);

      // Small eye glint for visibility
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.arc(4, -4, 1.4, 0, Math.PI * 2);
      g.fill();

      g.restore();
    }
  }

  function drawWing(g, dir, angle) {
    g.save();
    g.scale(dir, 1);
    g.rotate(angle);
    g.fillStyle = '#000000';
    g.beginPath();
    g.moveTo(0, -2);
    g.quadraticCurveTo(28, -14, 46, -4);
    g.quadraticCurveTo(34, 4, 22, 2);
    g.quadraticCurveTo(30, 16, 12, 12);
    g.quadraticCurveTo(16, 8, 0, 6);
    g.closePath();
    g.fill();
    g.restore();
  }

  // Pipes
  class PipePair {
    constructor(x) {
      this.x = x;
      this.w = PIPE_WIDTH;
      this.gap = rand(PIPE_GAP_MIN, PIPE_GAP_MAX);
      // ensure gap leaves ground area clear
      const margin = 40;
      const usable = WORLD.h - GROUND_HEIGHT - this.gap - margin * 2;
      const topHeight = margin + Math.random() * Math.max(usable, 0);
      this.top = topHeight;
      this.passed = false;
    }
    update(dt) {
      this.x -= SCROLL_SPEED * dt;
    }
    offscreen() {
      return this.x + this.w < -20;
    }
    collides(circle) {
      const { x, y, r } = circle;
      // AABB vs circle for top rect
      const hitTop = circleRect(x, y, r, this.x, 0, this.w, this.top);
      const bottomY = this.top + this.gap;
      const hitBottom = circleRect(
        x, y, r, this.x, bottomY, this.w, WORLD.h - GROUND_HEIGHT - bottomY
      );
      return hitTop || hitBottom;
    }
    draw(g) {
      const topH = this.top;
      const bottomY = this.top + this.gap;
      // Pipe style
      g.fillStyle = '#16a34a';
      g.strokeStyle = '#065f46';
      g.lineWidth = 3;

      // Top pipe
      g.beginPath();
      g.rect(this.x, 0, this.w, topH);
      g.fill();
      g.stroke();
      // Bottom pipe
      g.beginPath();
      g.rect(this.x, bottomY, this.w, WORLD.h - GROUND_HEIGHT - bottomY);
      g.fill();
      g.stroke();

      // Lips/top caps
      g.fillStyle = '#22c55e';
      g.fillRect(this.x - 6, topH - 10, this.w + 12, 10);
      g.fillRect(this.x - 6, bottomY, this.w + 12, 10);
    }
  }

  function circleRect(cx, cy, r, rx, ry, rw, rh) {
    const nx = Math.max(rx, Math.min(cx, rx + rw));
    const ny = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - nx;
    const dy = cy - ny;
    return dx * dx + dy * dy <= r * r;
  }

  // Ground tiles for visual baseline
  function drawGround(g, t) {
    const y = WORLD.h - GROUND_HEIGHT;
    // dirt
    g.fillStyle = '#111827';
    g.fillRect(0, y, WORLD.w, GROUND_HEIGHT);
    // repeating pattern
    g.save();
    g.beginPath();
    g.rect(0, y, WORLD.w, 14);
    g.clip();
    const stripeW = 30;
    const offset = -((t * SCROLL_SPEED) % stripeW);
    for (let x = offset - stripeW; x < WORLD.w + stripeW; x += stripeW) {
      g.fillStyle = '#0ea5e9';
      g.fillRect(x, y, 14, 14);
      g.fillStyle = '#38bdf8';
      g.fillRect(x + 14, y, 14, 14);
    }
    g.restore();
  }

  // Sky background with clouds
  function drawSky(g, t) {
    const grad = g.createLinearGradient(0, 0, 0, WORLD.h);
    grad.addColorStop(0, '#87CEEB'); // sky blue
    grad.addColorStop(1, '#E0F7FF'); // light at horizon
    g.fillStyle = grad;
    g.fillRect(0, 0, WORLD.w, WORLD.h);

    // clouds parallax
    for (const c of clouds) {
      let x = c.x - t * (SCROLL_SPEED * 0.25 * c.z);
      const w = 120 * c.s;
      if (x < -w) x += WORLD.w + w * 1.5;
      drawCloud(g, x, c.y, c.s);
    }
  }

  function drawCloud(g, x, y, s) {
    g.save();
    g.translate(x, y);
    g.scale(s, s);
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.shadowColor = 'rgba(0,0,0,0.08)';
    g.shadowBlur = 10;
    g.shadowOffsetY = 2;
    g.beginPath();
    g.arc(-28, -2, 18, 0, Math.PI * 2);
    g.arc(-8, -10, 24, 0, Math.PI * 2);
    g.arc(16, -4, 18, 0, Math.PI * 2);
    g.arc(36, 4, 12, 0, Math.PI * 2);
    g.rect(-44, 0, 96, 22);
    g.fill();
    g.restore();
  }

  // Game objects
  const bat = new Bat();
  let pipes = [];
  let pipeTimer = 0;

  function resetGame() {
    score = 0;
    updateScore();
    bat.reset();
    pipes = [];
    pipeTimer = 0;
  }

  function updateScore() {
    scoreEl.textContent = score.toString();
  }

  function spawnPipe(x = WORLD.w + 40) {
    pipes.push(new PipePair(x));
  }

  // Input
  function onFlap() {
    if (state === 'menu') {
      start();
      return;
    }
    if (state === 'dead') {
      start();
      return;
    }
    bat.flap();
  }

  function start() {
    overlay.style.display = 'none';
    resetGame();
    last = performance.now();
    state = 'playing';
    rafId = requestAnimationFrame(loop);
  }

  function gameOver() {
    state = 'dead';
    // update best
    if (score > best) {
      best = score;
      localStorage.setItem('flappy-bat-best', String(best));
      bestEl.textContent = `Best: ${best}`;
    }
    overlay.style.display = 'grid';
    playBtn.textContent = 'Restart';
  }

  // Handlers
  playBtn.addEventListener('click', onFlap);
  window.addEventListener('pointerdown', (e) => {
    // Ignore clicks on the overlay button (handled above)
    if (e.target === playBtn) return;
    onFlap();
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      onFlap();
    }
  });

  // Main loop
  let last = performance.now();
  let rafId = 0;
  let timeSinceStart = 0; // for parallax

  function loop(now) {
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    timeSinceStart += dt;

    update(dt);
    render(timeSinceStart);

    if (state !== 'dead') rafId = requestAnimationFrame(loop);
  }

  function update(dt) {
    if (state !== 'playing') return;

    // Update bat
    bat.update(dt);

    // Floor/ceiling collision
    if (bat.y - BAT_RADIUS < 0) {
      bat.y = BAT_RADIUS;
      bat.vy = 0;
    }
    const floorY = WORLD.h - GROUND_HEIGHT;
    if (bat.y + BAT_RADIUS > floorY) {
      bat.y = floorY - BAT_RADIUS;
      gameOver();
      return;
    }

    // Pipes
    pipeTimer += dt * 1000;
    if (pipeTimer >= PIPE_INTERVAL) {
      pipeTimer = 0;
      spawnPipe();
    }
    for (const p of pipes) p.update(dt);
    // Score and collisions
    for (const p of pipes) {
      if (!p.passed && p.x + p.w < bat.x - 6) {
        p.passed = true;
        score += 1;
        updateScore();
      }
      if (p.collides(bat.collider)) {
        gameOver();
        return;
      }
    }
    // Cleanup
    pipes = pipes.filter(p => !p.offscreen());
  }

  function render(t) {
    drawSky(ctx, t);

    // Pipes
    for (const p of pipes) p.draw(ctx);

    // Bat
    bat.draw(ctx);

    // Foreground ground
    drawGround(ctx, t);

    if (state !== 'playing') {
      // Dim effect when paused or dead
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, 0, WORLD.w, WORLD.h);
    }

    // In-game score (HUD also shows it)
  }

  // Initial render for menu
  render(0);
})();
