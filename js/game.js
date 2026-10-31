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

    draw() {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        const w = this.width;
        const h = this.height;
        const hw = w / 2;

        // Shadow
        ctx.beginPath();
        ctx.ellipse(0, h - 5, w * 0.6, 15, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(60, 40, 30, 0.2)';
        ctx.fill();

        // Handle
        ctx.beginPath();
        ctx.strokeStyle = '#e0e0e0';
        ctx.lineWidth = w * 0.12;
        ctx.lineCap = 'round';
        ctx.moveTo(hw - 5, h * 0.2);
        ctx.bezierCurveTo(hw + w * 0.35, h * 0.1, hw + w * 0.35, h * 0.7, hw - 5, h * 0.65);
        ctx.stroke();

        ctx.beginPath();
        ctx.strokeStyle = '#bdbdbd';
        ctx.lineWidth = w * 0.12;
        ctx.moveTo(hw - 5, h * 0.65);
        ctx.stroke();

        // Cup Body
        const grad = ctx.createLinearGradient(-hw, 0, hw, 0);
        grad.addColorStop(0, '#d6d6d6');
        grad.addColorStop(0.15, '#ffffff');
        grad.addColorStop(0.5, '#f0f0f0');
        grad.addColorStop(0.85, '#dcdcdc');
        grad.addColorStop(1, '#a0a0a0');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-hw, 0);
        ctx.lineTo(-hw * 0.85, h - 15);
        ctx.bezierCurveTo(-hw * 0.85, h + 10, hw * 0.85, h + 10, hw * 0.85, h - 15);
        ctx.lineTo(hw, 0);
        ctx.fill();

        // Coffee Liquid
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, h * 0.15, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#3e2723';
        ctx.fill();

        const liquidGrad = ctx.createRadialGradient(0, 5, 2, 0, 0, hw);
        liquidGrad.addColorStop(0, '#5d4037');
        liquidGrad.addColorStop(0.8, '#281a16');
        ctx.fillStyle = liquidGrad;
        ctx.fill();

        // Rim
        ctx.beginPath();
        ctx.ellipse(0, 0, hw, h * 0.15, 0, 0, Math.PI * 2);
        ctx.lineWidth = w * 0.04;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 0, hw - 2, h * 0.15 - 1, 0, 0, Math.PI * 2);
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.stroke();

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
        this.color = Math.random() > 0.5 ? '#4a3728' : '#3e2723';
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
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.fill();

        ctx.beginPath();
        ctx.strokeStyle = '#251610';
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
            this.color = '#6f4e37';
        } else {
            this.vx = (Math.random() - 0.5) * 1;
            this.vy = -Math.random() * 2 - 1;
            this.gravity = -0.02;
            this.size = Math.random() * 10 + 5;
            this.color = 'rgba(100,100,100,0.1)';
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
            <ellipse cx="50" cy="50" rx="45" ry="30" fill="#c68c42" transform="rotate(-30 50 50)"/>
            <path d="M20 60 Q 50 20 80 40" stroke="#5d4037" stroke-width="5" fill="none" transform="rotate(-30 50 50)"/>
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
