const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game State
let gameLoopId;
let score = 0;
let lives = 3;
let gameActive = false;
let paused = false;
let frames = 0;
let lastTime = 0;
let shakeUntil = 0;
let dpr = 1;

// Physics & Difficulty
let spawnRate = 60;
let difficultyMultiplier = 1;
const KEY_SPEED = 9; // px per 60fps frame while an arrow key is held

// Best score survives reloads. Storage can throw (private mode, blocked
// cookies), in which case the game simply forgets between visits.
const BEST_KEY = 'dailyGrindBest';
let best = loadBest();

// Entities
let mug;
let beans = [];
let particles = [];
let width, height;
let inputX = 0;
const keys = { left: false, right: false };

class Mug {
    constructor() {
        this.resize();
        this.x = width / 2;
        this.targetX = width / 2;
        this.tilt = 0;
    }

    resize() {
        this.width = Math.min(140, Math.max(80, width * 0.18));
        this.height = this.width * 0.85;
        this.y = height - (this.height * 1.5);
    }

    update(dt) {
        this.targetX = inputX;
        this.targetX = Math.max(this.width / 2 + 10, Math.min(width - this.width / 2 - 10, this.targetX));

        const dx = this.targetX - this.x;
        this.x += dx * Math.min(1, 0.15 * dt);
        this.tilt = dx * -0.005;
        this.tilt = Math.max(-0.1, Math.min(0.1, this.tilt));
    }

    // An SZ iced coffee: clear 16 oz cup, ice, coffee over milk, whipped
    // foam on top and a straw. The open top is the catch zone.
    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        const w = this.width;
        const h = this.height * 1.25;
        const top = w / 2;
        const bottom = w * 0.36;
        // x of the cup wall at height y (0 = rim, h = base)
        const wallAt = (y) => top - (top - bottom) * (y / h);

        // Shadow
        ctx.beginPath();
        ctx.ellipse(0, h + 4, w * 0.5, 9, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fill();

        // Straw, behind the front of the cup
        ctx.save();
        ctx.rotate(0.28);
        ctx.fillStyle = '#987854';
        ctx.strokeStyle = '#FAE3A8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(w * 0.06, -h * 0.55, w * 0.11, h * 1.1, w * 0.05);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        const cupPath = () => {
            ctx.beginPath();
            ctx.moveTo(-top, 0);
            ctx.lineTo(-bottom, h - 8);
            ctx.quadraticCurveTo(-bottom, h, -bottom + 8, h);
            ctx.lineTo(bottom - 8, h);
            ctx.quadraticCurveTo(bottom, h, bottom, h - 8);
            ctx.lineTo(top, 0);
            ctx.closePath();
        };

        // Drink layers, clipped to the cup
        ctx.save();
        cupPath();
        ctx.clip();
        const layer = (y0, y1, color) => {
            ctx.fillStyle = color;
            ctx.fillRect(-top, y0, w, y1 - y0);
        };
        layer(0, h * 0.30, '#E8C98C');          // whipped foam
        layer(h * 0.30, h * 0.62, '#987854');   // coffee
        layer(h * 0.62, h, '#F3E2BF');          // milk
        // a soft wave where coffee sinks into milk
        ctx.beginPath();
        ctx.moveTo(-top, h * 0.62);
        for (let x = -top; x <= top; x += 4) {
            ctx.lineTo(x, h * 0.62 + Math.sin(x / (w * 0.08)) * 3);
        }
        ctx.lineTo(top, h * 0.70);
        ctx.lineTo(-top, h * 0.70);
        ctx.fillStyle = '#C9AE86';
        ctx.fill();
        // ice cubes
        ctx.fillStyle = 'rgba(255, 246, 224, 0.45)';
        ctx.strokeStyle = 'rgba(255, 246, 224, 0.8)';
        ctx.lineWidth = 1.5;
        for (const [cx, cy, s, r] of [[-0.18, 0.40, 0.2, -0.3], [0.12, 0.36, 0.18, 0.25], [-0.02, 0.52, 0.17, 0.1]]) {
            ctx.save();
            ctx.translate(cx * w, cy * h);
            ctx.rotate(r);
            ctx.beginPath();
            ctx.roundRect(-s * w / 2, -s * w / 2, s * w, s * w, 4);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();

        // Whipped foam mounded over the rim
        ctx.fillStyle = '#E8C98C';
        ctx.strokeStyle = '#FAE3A8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = -2; i <= 2; i++) {
            ctx.moveTo(i * w * 0.17 + w * 0.11, 0);
            ctx.arc(i * w * 0.17, 0, w * 0.11, 0, Math.PI, true);
        }
        ctx.fill();

        // Clear plastic: a highlight down the left wall
        ctx.beginPath();
        ctx.moveTo(-wallAt(h * 0.12) + 7, h * 0.12);
        ctx.lineTo(-wallAt(h * 0.85) + 6, h * 0.85);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Cup outline, retro sticker style
        cupPath();
        ctx.lineWidth = 3.5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#FAE3A8';
        ctx.stroke();

        // Rim
        ctx.beginPath();
        ctx.ellipse(0, 0, top + 2, h * 0.06, 0, 0, Math.PI * 2);
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // SZ on the cup
        ctx.fillStyle = '#FAE3A8';
        ctx.strokeStyle = '#330E07';
        ctx.lineWidth = 4;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(w * 0.26)}px Fraunces, 'Cooper Black', Georgia, serif`;
        ctx.strokeText('SZ', 0, h * 0.47);
        ctx.fillText('SZ', 0, h * 0.47);

        ctx.restore();
    }
}

class Bean {
    constructor() {
        this.x = Math.random() * (width - 40) + 20;
        this.y = -30;
        this.size = 12 + Math.random() * 8;
        this.speedY = (Math.random() * 1.5 + 2) * difficultyMultiplier;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotationSpeed = (Math.random() - 0.5) * 0.1;
        this.color = Math.random() > 0.5 ? '#C49A6C' : '#987854';
    }

    update(dt) {
        this.y += this.speedY * dt;
        this.rotation += this.rotationSpeed * dt;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);

        ctx.beginPath();
        ctx.ellipse(0, 0, this.size, this.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();

        ctx.beginPath();
        ctx.ellipse(-this.size / 3, -this.size / 4, this.size / 4, this.size / 6, 0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,246,224,0.35)';
        ctx.fill();

        ctx.beginPath();
        ctx.strokeStyle = '#330E07';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.moveTo(-this.size * 0.7, 0);
        ctx.bezierCurveTo(-this.size / 3, -this.size / 2, this.size / 3, this.size / 2, this.size * 0.7, 0);
        ctx.stroke();

        ctx.restore();
    }
}

class Particle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.life = 1.0;
        if (type === 'splash') {
            this.vx = (Math.random() - 0.5) * 6;
            this.vy = -Math.random() * 6 - 2;
            this.gravity = 0.4;
            this.size = Math.random() * 4 + 2;
            this.color = '#FAE3A8';
        } else {
            this.vx = (Math.random() - 0.5) * 1;
            this.vy = -Math.random() * 2 - 1;
            this.gravity = -0.02;
            this.size = Math.random() * 10 + 5;
            this.color = 'rgba(250,227,168,0.18)';
        }
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vy += this.gravity * dt;
        this.life -= 0.02 * dt;
    }

    draw() {
        ctx.globalAlpha = Math.max(0, this.life);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function createExplosion(x, y) {
    for (let i = 0; i < 8; i++) particles.push(new Particle(x, y, 'splash'));
    for (let i = 0; i < 3; i++) particles.push(new Particle(x + (Math.random() - 0.5) * 20, y, 'steam'));
}

function checkCollision(bean, cup) {
    const catchY = cup.y + 10;
    const catchHeight = 20;
    const catchWidth = cup.width * 0.8;

    if (bean.y + bean.size / 2 > catchY &&
        bean.y - bean.size / 2 < catchY + catchHeight &&
        bean.x > cup.x - catchWidth / 2 &&
        bean.x < cup.x + catchWidth / 2) {
        return true;
    }
    return false;
}

// Held arrow keys move the target at a fixed speed per 60fps frame, so
// keyboard play is refresh-rate independent like everything else.
function stepKeyboard(x, dt) {
    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (!dir) return x;
    return Math.max(0, Math.min(width, x + dir * KEY_SPEED * dt));
}

function loadBest() {
    try {
        return Number(window.localStorage.getItem(BEST_KEY)) || 0;
    } catch {
        return 0;
    }
}

function saveBest(value) {
    try {
        window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
        // Storage unavailable: keep the best score for this visit only.
    }
}

function updateBestUI(isNewBest) {
    const startBest = document.getElementById('startBest');
    const overBest = document.getElementById('gameOverBest');
    startBest.textContent = best > 0 ? `Best: ${best}` : '';
    overBest.textContent = isNewBest ? 'New best!' : `Best: ${best}`;
}

function updateLivesUI() {
    const container = document.getElementById('livesDisplay');
    const beanSVG = `
        <svg viewBox="0 0 100 100" class="life-bean" aria-hidden="true">
            <ellipse cx="50" cy="50" rx="45" ry="30" fill="#C49A6C" stroke="#FAE3A8" stroke-width="4" transform="rotate(-30 50 50)"/>
            <path d="M20 60 Q 50 20 80 40" stroke="#330E07" stroke-width="6" fill="none" transform="rotate(-30 50 50)"/>
        </svg>`;
    container.innerHTML = beanSVG.repeat(lives);
    container.setAttribute('aria-label', `${lives} ${lives === 1 ? 'life' : 'lives'} left`);
}

function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (inputX === 0) inputX = width / 2;
    if (mug) mug.resize();
}
window.addEventListener('resize', resize);

// Inputs
document.addEventListener('mousemove', (e) => { if (gameActive) inputX = e.clientX; });
document.addEventListener('touchmove', (e) => {
    if (gameActive) { e.preventDefault(); inputX = e.touches[0].clientX; }
}, { passive: false });
document.addEventListener('touchstart', (e) => {
    if (gameActive) inputX = e.touches[0].clientX;
}, { passive: false });

function setKey(e, down) {
    const k = e.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') keys.left = down;
    else if (k === 'arrowright' || k === 'd') keys.right = down;
    else return false;
    return true;
}

document.addEventListener('keydown', (e) => {
    if (setKey(e, true)) {
        if (gameActive) e.preventDefault();
        return;
    }
    if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && gameActive) {
        e.preventDefault();
        setPaused(!paused);
    }
});
document.addEventListener('keyup', (e) => setKey(e, false));

// Leaving the tab or window pauses rather than letting beans fall unseen.
document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); });
window.addEventListener('blur', () => {
    keys.left = keys.right = false;
    setPaused(true);
});

function setPaused(value) {
    if (!gameActive || value === paused) return;
    paused = value;
    const pauseScreen = document.getElementById('pauseScreen');
    pauseScreen.classList.toggle('active', paused);
    document.getElementById('pauseBtn').setAttribute('aria-pressed', String(paused));
    if (paused) {
        cancelAnimationFrame(gameLoopId);
        document.getElementById('resumeBtn').focus();
    } else {
        lastTime = 0; // the paused interval must not count as one huge frame
        gameLoopId = requestAnimationFrame(gameLoop);
    }
}

function resetGame() {
    score = 0;
    lives = 3;
    difficultyMultiplier = 1;
    spawnRate = 80;
    frames = 0;
    lastTime = 0;
    shakeUntil = 0;
    paused = false;
    beans = [];
    particles = [];
    mug = new Mug();
    inputX = width / 2;
    document.getElementById('scoreDisplay').textContent = '0';
    updateLivesUI();
}

function startGame() {
    document.getElementById('startScreen').classList.remove('active');
    document.getElementById('gameOverScreen').classList.remove('active');
    document.getElementById('pauseScreen').classList.remove('active');
    resetGame();
    gameActive = true;
    gameLoopId = requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameActive = false;
    cancelAnimationFrame(gameLoopId);
    const isNewBest = score > best;
    if (isNewBest) {
        best = score;
        saveBest(best);
    }
    updateBestUI(isNewBest);
    document.getElementById('finalScore').textContent = score;
    document.getElementById('gameOverScreen').classList.add('active');
    document.getElementById('restartBtn').focus();
}

function gameLoop(timestamp) {
    if (!gameActive || paused) return;

    // Normalise movement to a 60fps baseline so the game runs at the same
    // speed on any refresh rate. Clamped so a backgrounded tab does not
    // teleport everything forward on the next frame.
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / (1000 / 60), 3);
    lastTime = timestamp;

    difficultyMultiplier = 1 + (score * 0.03);
    spawnRate = Math.max(20, 80 - (score * 1.5));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (timestamp < shakeUntil) {
        ctx.translate(Math.random() * 10 - 5, Math.random() * 10 - 5);
    }

    frames += dt;
    if (frames > spawnRate) {
        beans.push(new Bean());
        frames = 0;
    }

    inputX = stepKeyboard(inputX, dt);
    mug.update(dt);
    mug.draw();

    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        p.update(dt);
        p.draw();
        if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = beans.length - 1; i >= 0; i--) {
        let b = beans[i];
        b.update(dt);
        b.draw();

        if (checkCollision(b, mug)) {
            score++;
            document.getElementById('scoreDisplay').textContent = score;
            createExplosion(b.x, mug.y);
            beans.splice(i, 1);
            continue;
        }

        if (b.y > height) {
            beans.splice(i, 1);
            lives--;
            updateLivesUI();
            shakeUntil = timestamp + 100;

            if (lives <= 0) {
                gameOver();
                return;
            }
        }
    }
    gameLoopId = requestAnimationFrame(gameLoop);
}

document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('resumeBtn').addEventListener('click', () => setPaused(false));
document.getElementById('pauseBtn').addEventListener('click', () => setPaused(!paused));

resize();
mug = new Mug();
mug.draw();
updateLivesUI();
updateBestUI(false);
