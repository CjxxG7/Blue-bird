// Web Audio API Synthesizer (No External Files Required)
const AudioFX = {
    ctx: null,
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
    },
    playJump() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(580, this.ctx.currentTime + 0.08);
        gain.gain.setValueAtTime(0.15, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.08);
    },
    playEat() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1040, this.ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    },
    playGameOver() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.35);
    }
};

// Canvas & Engine Elements
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('game-container');

// UI Controls
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const tutorialModal = document.getElementById('tutorial-modal');
const tutorialOverlay = document.getElementById('tutorial-overlay');

const startBtn = document.getElementById('start-btn');
const howToBtn = document.getElementById('how-to-btn');
const closeTutorialBtn = document.getElementById('close-tutorial-btn');
const restartBtn = document.getElementById('restart-btn');

const startBestScoreEl = document.getElementById('start-best-score');
const finalScoreEl = document.getElementById('final-score');
const finalBestScoreEl = document.getElementById('final-best-score');
const failReasonEl = document.getElementById('fail-reason');
const zoneIndicators = document.getElementById('zone-indicators');

let width, height;
function resizeCanvas() {
    width = container.clientWidth;
    height = container.clientHeight;
    canvas.width = width;
    canvas.height = height;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Gameplay Physics Settings
let baseGravity = 0.58;
let currentGravity = baseGravity;
let jumpForce = -8.2;
let baseScrollSpeed = 2.4;
let currentScrollSpeed = baseScrollSpeed;

const BIRD_SIZE = 28;
const TARGET_SIZE = 22;

// Game State
let gameState = 'START'; // START, PLAYING, GAMEOVER
let score = 0;
let bestScore = parseInt(localStorage.getItem('bluebox_mobile_bestScore')) || 0;
let hasJumpedOnce = false;
startBestScoreEl.textContent = bestScore;

// Lane Calculations
function getLaneX(laneIndex) {
    const laneWidth = width / 3;
    return (laneWidth * laneIndex) + (laneWidth / 2);
}

// Player Character Object
const bird = {
    x: 0,
    y: 0,
    targetX: 0,
    vy: 0,
    currentLane: 1,
    size: BIRD_SIZE,
    reset() {
        this.currentLane = 1;
        this.x = getLaneX(1) - BIRD_SIZE / 2;
        this.targetX = this.x;
        this.y = height * 0.6;
        this.vy = 0;
    },
    update() {
        this.vy += currentGravity;
        this.y += this.vy;
        this.x += (this.targetX - this.x) * 0.28;
    },
    draw() {
        ctx.save();
        ctx.shadowColor = 'rgba(59, 130, 246, 0.6)';
        ctx.shadowBlur = 12;

        ctx.fillStyle = '#3b82f6';
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.size, this.size, 6);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(this.x + this.size - 10, this.y + 6, 6, 6, 2);
        ctx.fill();
        ctx.restore();
    },
    jump(laneIndex) {
        this.vy = jumpForce;
        this.currentLane = laneIndex;
        this.targetX = getLaneX(laneIndex) - this.size / 2;
        AudioFX.playJump();
    }
};

// Targets & Hazards Manager
let targets = [];
let particles = [];

class TargetBox {
    constructor(lane, y, isRed = false) {
        this.lane = lane;
        this.x = getLaneX(lane) - TARGET_SIZE / 2;
        this.y = y;
        this.size = TARGET_SIZE;
        this.eaten = false;
        this.isRed = isRed;
        this.isMoving = (score >= 10 && !isRed && Math.random() > 0.4);
        this.moveDir = Math.random() > 0.5 ? 1 : -1;
        this.moveSpeed = 1.2;
    }

    update(scrollDelta) {
        this.y += scrollDelta;

        if (this.isMoving) {
            this.x += this.moveSpeed * this.moveDir;
            const leftBound = getLaneX(0) - TARGET_SIZE / 2;
            const rightBound = getLaneX(2) - TARGET_SIZE / 2;
            if (this.x <= leftBound || this.x >= rightBound) {
                this.moveDir *= -1;
            }
        }
    }

    draw() {
        if (this.eaten) return;
        ctx.save();

        if (this.isRed) {
            ctx.shadowColor = 'rgba(244, 63, 94, 0.8)';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#f43f5e';
        } else {
            ctx.shadowColor = 'rgba(255, 255, 255, 0.8)';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#ffffff';
        }

        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.size, this.size, 4);
        ctx.fill();
        ctx.restore();
    }
}

function createEatParticles(x, y) {
    for (let i = 0; i < 8; i++) {
        particles.push({
            x: x + TARGET_SIZE / 2,
            y: y + TARGET_SIZE / 2,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            size: Math.random() * 4 + 2,
            alpha: 1
        });
    }
}

function spawnTargets() {
    const levelMult = Math.floor(score / 5);
    const minGap = Math.max(120, 170 - levelMult * 8);
    const maxGap = Math.max(160, 220 - levelMult * 10);

    let highestY = targets.length > 0 ? Math.min(...targets.map(t => t.y)) : height;

    while (highestY > -height) {
        const gap = Math.random() * (maxGap - minGap) + minGap;
        const newY = highestY - gap;
        const randomLane = Math.floor(Math.random() * 3);

        const spawnRed = (score >= 15 && Math.random() < 0.28);
        targets.push(new TargetBox(randomLane, newY, spawnRed));

        highestY = newY;
    }
}

// Draw Grid Lines
let bgOffset = 0;
function drawBackground() {
    bgOffset = (bgOffset + currentScrollSpeed) % 40;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;

    const laneW = width / 3;
    ctx.beginPath();
    ctx.moveTo(laneW, 0); ctx.lineTo(laneW, height);
    ctx.moveTo(laneW * 2, 0); ctx.lineTo(laneW * 2, height);
    ctx.stroke();

    for (let y = bgOffset; y < height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
    }
    ctx.restore();
}

function startGame() {
    AudioFX.init();
    score = 0;
    currentGravity = baseGravity;
    currentScrollSpeed = baseScrollSpeed;
    targets = [];
    particles = [];
    hasJumpedOnce = false;

    bird.reset();

    let initialY = height * 0.3;
    for (let i = 0; i < 4; i++) {
        const randomLane = Math.floor(Math.random() * 3);
        targets.push(new TargetBox(randomLane, initialY, false));
        initialY -= 180;
    }

    gameState = 'PLAYING';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    tutorialOverlay.classList.remove('hidden'); // Show tutorial hint overlay on first start
}

function gameOver(reason) {
    gameState = 'GAMEOVER';
    AudioFX.playGameOver();

    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem('bluebox_mobile_bestScore', bestScore);
    }

    failReasonEl.textContent = reason;
    finalScoreEl.textContent = score;
    finalBestScoreEl.textContent = bestScore;

    gameOverScreen.classList.remove('hidden');
    tutorialOverlay.classList.add('hidden');
}

// Game Loop
function gameLoop() {
    ctx.clearRect(0, 0, width, height);

    drawBackground();

    if (gameState === 'PLAYING') {
        const levelMult = Math.floor(score / 5);
        currentScrollSpeed = baseScrollSpeed + Math.min(levelMult * 0.45, 4.0);
        currentGravity = baseGravity + Math.min(levelMult * 0.04, 0.35);

        bird.update();
        spawnTargets();

        for (let i = targets.length - 1; i >= 0; i--) {
            let t = targets[i];
            t.update(currentScrollSpeed);

            // Collision Check
            if (!t.eaten) {
                if (
                    bird.x < t.x + t.size &&
                    bird.x + bird.size > t.x &&
                    bird.y < t.y + t.size &&
                    bird.y + bird.size > t.y
                ) {
                    if (t.isRed) {
                        gameOver('Touched a dangerous Red Box!');
                        break;
                    } else {
                        t.eaten = true;
                        score++;
                        createEatParticles(t.x, t.y);
                        AudioFX.playEat();
                    }
                }
            }

            // Missed Target Check
            if (!t.eaten && !t.isRed && t.y > bird.y + bird.size + 6) {
                gameOver('Target box passed below without being collected!');
                break;
            }

            if (t.y > height + 50) {
                targets.splice(i, 1);
            }
        }

        // Bottom Screen Fall Check
        if (bird.y + bird.size >= height) {
            gameOver('Fell off the bottom of the screen!');
        }

        targets.forEach(t => t.draw());

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.x += p.vx; p.y += p.vy; p.alpha -= 0.05;
            if (p.alpha <= 0) particles.splice(i, 1);
            else {
                ctx.save();
                ctx.globalAlpha = p.alpha;
                ctx.fillStyle = '#fff';
                ctx.fillRect(p.x, p.y, p.size, p.size);
                ctx.restore();
            }
        }

        bird.draw();

        // Render On-Screen Live Score & Level Indicator
        ctx.save();
        ctx.font = '36px "Fredoka One", cursive';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 8;
        ctx.fillText(score, width / 2, 54);

        if (levelMult > 0) {
            ctx.font = '12px "Nunito", sans-serif';
            ctx.fillStyle = '#60a5fa';
            ctx.fillText(`SPEED LEVEL ${levelMult + 1}`, width / 2, 78);
        }
        ctx.restore();
    } else {
        targets.forEach(t => t.draw());
        bird.draw();
    }

    requestAnimationFrame(gameLoop);
}

// Touch Input Handler
function handleTouchInput(clientX) {
    AudioFX.init();
    if (gameState !== 'PLAYING') return;

    if (!hasJumpedOnce) {
        hasJumpedOnce = true;
        tutorialOverlay.classList.add('hidden'); // Hide hint banner after first tap
    }

    const rect = canvas.getBoundingClientRect();
    const clickX = clientX - rect.left;
    const zoneWidth = rect.width / 3;

    let selectedLane = 1;
    if (clickX < zoneWidth) selectedLane = 0;
    else if (clickX > zoneWidth * 2) selectedLane = 2;

    bird.jump(selectedLane);
}

// Events
window.addEventListener('touchstart', (e) => {
    if (e.touches.length > 0) {
        handleTouchInput(e.touches[0].clientX);
    }
}, { passive: true });

startBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    startGame();
});

howToBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tutorialModal.classList.remove('hidden');
});

closeTutorialBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    tutorialModal.classList.add('hidden');
});

restartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    startGame();
});

// Run Engine
gameLoop();