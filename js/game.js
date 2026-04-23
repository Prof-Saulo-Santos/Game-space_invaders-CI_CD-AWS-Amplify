/* ═══════════════════════════════════════════════════════════
   SPACE INVADERS  —  game.js
   ═══════════════════════════════════════════════════════════ */

// ── Canvas Setup ────────────────────────────────────────────
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Dimensões lógicas fixas — toda a lógica usa W e H
const W = 800,
    H = 600;
canvas.width = W;
canvas.height = H;

/**
 * Calcula a escala CSS ideal para caber no viewport sem alterar
 * nenhuma coordenada interna do jogo (W/H permanecem 800/600).
 */
function calcCanvasScale() {
    const HUD_H = document.getElementById('hud').offsetHeight + 16;
    const maxW = window.innerWidth - 16;
    const maxH = window.innerHeight - HUD_H - 16;
    const scaleW = maxW / W;
    const scaleH = maxH / H;
    const scale = Math.min(1, scaleW, scaleH); // nunca maior que 1 (não ampliar)
    const wrap = document.getElementById('canvas-wrap');
    wrap.style.setProperty('--canvas-scale', scale);
    // Ajusta a altura reservada pelo wrapper para evitar scroll com transform
    wrap.style.marginBottom = `${H * (scale - 1)}px`;
}

calcCanvasScale();
window.addEventListener('resize', calcCanvasScale);

// ── Constants ───────────────────────────────────────────────
const PLAYER_W = 50;
const PLAYER_H = 32;
const PLAYER_SPEED = 5;
const BULLET_W = 4;
const BULLET_H = 14;
const BULLET_SPEED = 45;
const INVADER_ROWS = 4;
const INVADER_COLS = 11;
const INVADER_W = 36;
const INVADER_H = 28;
const INVADER_PAD_X = 14;
const INVADER_PAD_Y = 12;
const SHIELD_COUNT = 4;
const ENEMY_BULLET_SPEED = 25;

// ── State ────────────────────────────────────────────────────
let player, bullets, enemyBullets, invaders, shields;
let score, highScore, lives, level;
let invaderDir, invaderDY, invaderSpeed, invaderTimer;
let gameState; // 'start' | 'playing' | 'paused' | 'gameover' | 'win'
let explosions, stars;
let animId;
let enemyFireTimer;
let ufoActive, ufoX, ufoDir, ufoTimer;

// ── Screens ──────────────────────────────────────────────────
const overlay = document.getElementById('overlay');
const screenStart = document.getElementById('screen-start');
const screenPause = document.getElementById('screen-pause');
const screenGameOver = document.getElementById('screen-gameover');
const screenWin = document.getElementById('screen-win');

function showScreen(name) {
    overlay.classList.add('active');
    [screenStart, screenPause, screenGameOver, screenWin].forEach((s) =>
        s.classList.remove('active')
    );
    if (name === 'start') screenStart.classList.add('active');
    if (name === 'pause') screenPause.classList.add('active');
    if (name === 'gameover') screenGameOver.classList.add('active');
    if (name === 'win') screenWin.classList.add('active');
}

function hideOverlay() {
    overlay.classList.remove('active');
}

// ── Buttons ──────────────────────────────────────────────────
document.getElementById('btn-start').addEventListener('click', () => startGame(1));
document.getElementById('btn-resume').addEventListener('click', resume);
document.getElementById('btn-restart').addEventListener('click', () => startGame(1));

// ── Init Starfield ───────────────────────────────────────────
function initStars() {
    stars = Array.from({ length: 80 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: Math.random() * 1.5 + 0.3,
        alpha: Math.random() * 0.7 + 0.3,
        speed: Math.random() * 0.3 + 0.05,
    }));
}

// ── Init Player ──────────────────────────────────────────────
function initPlayer() {
    player = {
        x: W / 2 - PLAYER_W / 2,
        y: H - PLAYER_H - 16,
        w: PLAYER_W,
        h: PLAYER_H,
        cooldown: 0,
    };
}

// ── Init Invaders ────────────────────────────────────────────
function initInvaders() {
    invaders = [];
    const startX = (W - INVADER_COLS * (INVADER_W + INVADER_PAD_X)) / 2;
    const startY = 80;

    for (let r = 0; r < INVADER_ROWS; r++) {
        for (let c = 0; c < INVADER_COLS; c++) {
            invaders.push({
                x: startX + c * (INVADER_W + INVADER_PAD_X),
                y: startY + r * (INVADER_H + INVADER_PAD_Y),
                w: INVADER_W,
                h: INVADER_H,
                row: r,
                alive: true,
                frame: 0,
            });
        }
    }

    invaderDir = 1;
    invaderDY = 0;
    invaderSpeed = 2.0 + (level - 1) * 0.6;
    invaderTimer = 0;
}

// ── Init Shields ─────────────────────────────────────────────
function initShields() {
    shields = [];
    const spacing = W / (SHIELD_COUNT + 1);
    for (let i = 0; i < SHIELD_COUNT; i++) {
        const cx = spacing * (i + 1);
        const cy = H - 110;
        // Each shield = grid of blocks
        for (let bx = -3; bx <= 3; bx++) {
            for (let by = -2; by <= 1; by++) {
                if (by === 1 && Math.abs(bx) <= 1) continue; // notch bottom center
                shields.push({ x: cx + bx * 8, y: cy + by * 8, w: 8, h: 8, hp: 3 });
            }
        }
    }
}

// ── Init UFO ─────────────────────────────────────────────────
function resetUfo() {
    ufoActive = false;
    ufoTimer = 600 + Math.random() * 600;
}

// ── Start / Restart ──────────────────────────────────────────
function startGame(lvl) {
    level = lvl;
    score = lvl === 1 ? 0 : score;
    highScore = parseInt(localStorage.getItem('siHighScore') || '0');
    lives = 3;

    bullets = [];
    enemyBullets = [];
    explosions = [];

    initStars();
    initPlayer();
    initInvaders();
    initShields();
    resetUfo();

    enemyFireTimer = 60;
    gameState = 'playing';
    hideOverlay();
    updateHUD();

    cancelAnimationFrame(animId);
    loop();
}

// ── Input ────────────────────────────────────────────────────
const keys = {};
window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    if (e.code === 'Space') e.preventDefault();
});
window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

function togglePause() {
    if (gameState === 'playing') {
        gameState = 'paused';
        showScreen('pause');
    } else if (gameState === 'paused') {
        resume();
    }
}

function resume() {
    gameState = 'playing';
    hideOverlay();
    loop();
}

// ── Player Fire ──────────────────────────────────────────────
function playerShoot() {
    if (player.cooldown > 0) return;
    const bx = player.x + PLAYER_W / 2 - BULLET_W / 2;
    bullets.push({ x: bx, y: player.y - BULLET_H, w: BULLET_W, h: BULLET_H });
    player.cooldown = 20;
    playSound('shoot');
}

// ── Enemy Fire ───────────────────────────────────────────────
function enemyShoot() {
    const alive = invaders.filter((i) => i.alive);
    if (!alive.length) return;
    const cols = {};
    alive.forEach((i) => {
        const c = i.x;
        if (!cols[c] || cols[c].y < i.y) cols[c] = i;
    });
    const shooters = Object.values(cols);
    const inv = shooters[Math.floor(Math.random() * shooters.length)];
    enemyBullets.push({
        x: inv.x + INVADER_W / 2 - 2,
        y: inv.y + INVADER_H,
        w: 4,
        h: 10,
    });
    playSound('enemyShoot');
}

// ── Update ───────────────────────────────────────────────────
function update() {
    // -- Stars
    stars.forEach((s) => {
        s.y += s.speed;
        if (s.y > H) {
            s.y = 0;
            s.x = Math.random() * W;
        }
    });

    // -- Player movement
    if (keys['ArrowLeft'] || keys['KeyA']) player.x = Math.max(0, player.x - PLAYER_SPEED);
    if (keys['ArrowRight'] || keys['KeyD'])
        player.x = Math.min(W - PLAYER_W, player.x + PLAYER_SPEED);
    if (keys['Space']) playerShoot();
    if (player.cooldown > 0) player.cooldown--;

    // -- Player bullets
    bullets = bullets.filter((b) => b.y + b.h > 0);
    bullets.forEach((b) => (b.y -= BULLET_SPEED));

    // -- Enemy bullets
    enemyBullets = enemyBullets.filter((b) => b.y < H);
    enemyBullets.forEach((b) => (b.y += ENEMY_BULLET_SPEED));

    // -- Invader movement
    invaderTimer++;
    const alive = invaders.filter((i) => i.alive);
    if (!alive.length) {
        nextLevel();
        return;
    }

    const step = invaderSpeed;
    if (invaderDY > 0) {
        invaders.forEach((i) => (i.y += step));
        invaderDY -= step;
        if (invaderDY <= 0) {
            invaderDY = 0;
        }
    } else {
        invaders.forEach((i) => {
            i.x += invaderDir * step;
            if (invaderTimer % 20 === 0) i.frame ^= 1;
        });
        const leftmost = Math.min(...alive.map((i) => i.x));
        const rightmost = Math.max(...alive.map((i) => i.x + i.w));
        if (rightmost >= W - 4 || leftmost <= 4) {
            invaderDir *= -1;
            invaderDY = 20;
            invaderSpeed = Math.min(invaderSpeed + 0.15, 7);
        }
    }

    // -- Check invader reached player line
    if (alive.some((i) => i.y + i.h >= player.y - 10)) {
        triggerGameOver();
        return;
    }

    // -- Bullet vs Invader
    for (let b = bullets.length - 1; b >= 0; b--) {
        for (let i = invaders.length - 1; i >= 0; i--) {
            const inv = invaders[i];
            if (!inv.alive) continue;
            if (rectHit(bullets[b], inv)) {
                inv.alive = false;
                bullets.splice(b, 1);
                const pts = (INVADER_ROWS - inv.row) * 10;
                score += pts;
                spawnExplosion(inv.x + INVADER_W / 2, inv.y + INVADER_H / 2, '#00ff99');
                playSound('explode');
                updateHUD();
                break;
            }
        }
    }

    // -- Bullet vs Shield
    [...bullets, ...enemyBullets].forEach((b, idx) => {
        for (let s = shields.length - 1; s >= 0; s--) {
            if (rectHit(b, shields[s])) {
                shields[s].hp--;
                if (shields[s].hp <= 0) shields.splice(s, 1);
                if (bullets.includes(b)) bullets.splice(bullets.indexOf(b), 1);
                else enemyBullets.splice(enemyBullets.indexOf(b), 1);
                break;
            }
        }
    });

    // -- Enemy bullet vs Player
    for (let b = enemyBullets.length - 1; b >= 0; b--) {
        if (rectHit(enemyBullets[b], player)) {
            enemyBullets.splice(b, 1);
            loseLife();
            break;
        }
    }

    // -- Enemy fire timer
    enemyFireTimer--;
    if (enemyFireTimer <= 0) {
        enemyShoot();
        const minInterval = Math.max(15, 70 - alive.length * 1.2 - level * 4);
        enemyFireTimer = minInterval + Math.random() * 40;
    }

    // -- UFO
    if (!ufoActive) {
        ufoTimer--;
        if (ufoTimer <= 0) {
            ufoActive = true;
            ufoDir = Math.random() < 0.5 ? 1 : -1;
            ufoX = ufoDir === 1 ? -60 : W + 60;
        }
    } else {
        ufoX += ufoDir * 2.5;
        // UFO hit by bullet
        for (let b = bullets.length - 1; b >= 0; b--) {
            const ufoRect = { x: ufoX - 25, y: 28, w: 50, h: 18 };
            if (rectHit(bullets[b], ufoRect)) {
                bullets.splice(b, 1);
                spawnExplosion(ufoX, 37, '#ff6600');
                score += 100 + Math.floor(Math.random() * 200);
                ufoActive = false;
                resetUfo();
                playSound('explode');
                updateHUD();
                break;
            }
        }
        if (ufoX < -80 || ufoX > W + 80) {
            ufoActive = false;
            resetUfo();
        }
    }

    // -- Explosions
    explosions = explosions.filter((e) => e.life > 0);
    explosions.forEach((e) => {
        e.life--;
        e.r += 0.5;
        e.alpha = e.life / e.maxLife;
    });
}

// ── Collision ────────────────────────────────────────────────
function rectHit(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ── Explosion Particles ──────────────────────────────────────
function spawnExplosion(x, y, color) {
    for (let i = 0; i < 8; i++) {
        const angle = ((Math.PI * 2) / 8) * i;
        explosions.push({
            x,
            y,
            vx: Math.cos(angle) * (1 + Math.random() * 2),
            vy: Math.sin(angle) * (1 + Math.random() * 2),
            r: 3,
            life: 24,
            maxLife: 24,
            alpha: 1,
            color,
        });
    }
}

// ── Life loss ────────────────────────────────────────────────
function loseLife() {
    lives--;
    spawnExplosion(player.x + PLAYER_W / 2, player.y + PLAYER_H / 2, '#ff4466');
    playSound('explode');
    updateHUD();
    if (lives <= 0) {
        triggerGameOver();
        return;
    }
    // Brief flash
    player.x = W / 2 - PLAYER_W / 2;
}

// ── Game Over ────────────────────────────────────────────────
function triggerGameOver() {
    gameState = 'gameover';
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('siHighScore', score);
    }
    document.getElementById('final-score').textContent = score;
    showScreen('gameover');
}

// ── Next Level ───────────────────────────────────────────────
function nextLevel() {
    gameState = 'win';
    document.getElementById('win-level').textContent = level;
    showScreen('win');
    level++;
    setTimeout(() => {
        startGame(level);
    }, 2500);
}

// ── HUD Update ───────────────────────────────────────────────
function updateHUD() {
    document.getElementById('score').textContent = score;
    document.getElementById('level').textContent = level;
    document.getElementById('highscore').textContent = Math.max(highScore, score);
    document.getElementById('lives').textContent = '❤️'.repeat(Math.max(lives, 0));
}

// ── Draw ─────────────────────────────────────────────────────
function draw() {
    ctx.fillStyle = '#020510';
    ctx.fillRect(0, 0, W, H);

    // Stars
    stars.forEach((s) => {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;

    // Ground line
    ctx.strokeStyle = 'rgba(0,255,153,0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H - 10);
    ctx.lineTo(W, H - 10);
    ctx.stroke();

    // Shields
    shields.forEach((s) => {
        const colors = ['#00ff99', '#00cc77', '#008844'];
        ctx.fillStyle = colors[3 - s.hp] || colors[0];
        ctx.fillRect(s.x, s.y, s.w, s.h);
    });

    // Player bullets
    bullets.forEach((b) => {
        ctx.shadowColor = '#00ffff';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#00ffff';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.shadowBlur = 0;
    });

    // Enemy bullets
    enemyBullets.forEach((b) => {
        ctx.shadowColor = '#ff4466';
        ctx.shadowBlur = 6;
        ctx.fillStyle = '#ff4466';
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.shadowBlur = 0;
    });

    // Invaders
    invaders.forEach((inv) => {
        if (!inv.alive) return;
        drawInvader(inv);
    });

    // UFO
    if (ufoActive) drawUFO(ufoX, 37);

    // Player
    drawPlayer();

    // Explosions
    explosions.forEach((e) => {
        e.x += e.vx;
        e.y += e.vy;
        ctx.globalAlpha = e.alpha;
        ctx.fillStyle = e.color;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
}

// ── Draw Player (pixel ship) ─────────────────────────────────
function drawPlayer() {
    const x = player.x,
        y = player.y;
    ctx.shadowColor = '#00ff99';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#00ff99';

    // Base
    ctx.fillRect(x, y + 14, PLAYER_W, 12);
    // Middle
    ctx.fillRect(x + 8, y + 6, PLAYER_W - 16, 10);
    // Tip
    ctx.fillRect(x + 20, y, 10, 8);
    // Cannons
    ctx.fillRect(x + 2, y + 24, 6, 8);
    ctx.fillRect(x + PLAYER_W - 8, y + 24, 6, 8);

    ctx.shadowBlur = 0;
}

// ── Draw Invader (pixel art by row type) ─────────────────────
function drawInvader(inv) {
    const x = inv.x,
        y = inv.y,
        f = inv.frame;
    const colors = ['#ff6699', '#ff9933', '#ffcc00', '#33ccff'];
    ctx.fillStyle = colors[inv.row] || '#fff';
    ctx.shadowColor = colors[inv.row] || '#fff';
    ctx.shadowBlur = 6;

    if (inv.row === 0) {
        // Crab
        const p =
            f === 0
                ? [
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [0, 0, 1, 0, 0, 1, 0, 0],
                      [0, 1, 0, 0, 0, 0, 1, 0],
                  ]
                : [
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                      [1, 0, 0, 0, 0, 0, 0, 1],
                  ];
        drawPixels(p, x, y, INVADER_W / 8, INVADER_H / 7);
    } else if (inv.row === 1) {
        // Squid
        const p =
            f === 0
                ? [
                      [0, 1, 0, 0, 0, 0, 1, 0],
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [1, 1, 0, 1, 1, 0, 1, 1],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 0, 1, 0, 0, 1, 0, 0],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                  ]
                : [
                      [0, 1, 0, 0, 0, 0, 1, 0],
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [1, 1, 0, 1, 1, 0, 1, 1],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                      [1, 0, 1, 0, 0, 1, 0, 1],
                  ];
        drawPixels(p, x, y, INVADER_W / 8, INVADER_H / 7);
    } else {
        // Generic
        const p =
            f === 0
                ? [
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [1, 1, 0, 1, 1, 0, 1, 1],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 1, 0, 1, 1, 0, 1, 0],
                      [1, 0, 1, 0, 0, 1, 0, 1],
                  ]
                : [
                      [0, 0, 1, 1, 1, 1, 0, 0],
                      [0, 1, 1, 1, 1, 1, 1, 0],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [1, 0, 0, 1, 1, 0, 0, 1],
                      [1, 1, 1, 1, 1, 1, 1, 1],
                      [0, 0, 1, 0, 0, 1, 0, 0],
                      [0, 1, 0, 0, 0, 0, 1, 0],
                  ];
        drawPixels(p, x, y, INVADER_W / 8, INVADER_H / 7);
    }

    ctx.shadowBlur = 0;
}

function drawPixels(grid, ox, oy, pw, ph) {
    grid.forEach((row, r) => {
        row.forEach((cell, c) => {
            if (cell) ctx.fillRect(ox + c * pw, oy + r * ph, pw, ph);
        });
    });
}

// ── Draw UFO ─────────────────────────────────────────────────
function drawUFO(x, y) {
    ctx.fillStyle = '#ff6600';
    ctx.shadowColor = '#ff6600';
    ctx.shadowBlur = 16;
    // Body
    ctx.beginPath();
    ctx.ellipse(x, y, 25, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dome
    ctx.beginPath();
    ctx.ellipse(x, y - 5, 14, 8, 0, Math.PI, 0);
    ctx.fill();
    // Lights
    const lc = ['#fff', '#ff0', '#f0f'];
    for (let i = 0; i < 3; i++) {
        ctx.fillStyle = lc[i];
        ctx.shadowColor = lc[i];
        ctx.beginPath();
        ctx.arc(x - 12 + i * 12, y + 2, 3, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.shadowBlur = 0;
}

// ── Sound (Web Audio API) ─────────────────────────────────────
let audioCtx;
function getAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    return audioCtx;
}

function playSound(type) {
    try {
        const ac = getAudio();
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.connect(gain);
        gain.connect(ac.destination);

        if (type === 'shoot') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(880, ac.currentTime);
            osc.frequency.exponentialRampToValueAtTime(220, ac.currentTime + 0.12);
            gain.gain.setValueAtTime(0.15, ac.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
            osc.start();
            osc.stop(ac.currentTime + 0.12);
        } else if (type === 'explode') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(180, ac.currentTime);
            osc.frequency.exponentialRampToValueAtTime(40, ac.currentTime + 0.25);
            gain.gain.setValueAtTime(0.3, ac.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.25);
            osc.start();
            osc.stop(ac.currentTime + 0.25);
        } else if (type === 'enemyShoot') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(300, ac.currentTime);
            osc.frequency.exponentialRampToValueAtTime(100, ac.currentTime + 0.1);
            gain.gain.setValueAtTime(0.08, ac.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.1);
            osc.start();
            osc.stop(ac.currentTime + 0.1);
        }
    } catch (e) {
        /* silent fail */
    }
}

// ── Game Loop ────────────────────────────────────────────────
function loop() {
    if (gameState !== 'playing') return;
    update();
    draw();
    animId = requestAnimationFrame(loop);
}

// ── Initial Setup ────────────────────────────────────────────
highScore = parseInt(localStorage.getItem('siHighScore') || '0');
document.getElementById('highscore').textContent = highScore;
showScreen('start');
initStars();
stars.forEach(() => {});
// Draw static starfield on start
(function drawStartStars() {
    initStars();
    ctx.fillStyle = '#020510';
    ctx.fillRect(0, 0, W, H);
    stars.forEach((s) => {
        ctx.globalAlpha = s.alpha;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.globalAlpha = 1;
})();
