const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const container = document.getElementById('game-container');

// Sound synthesis using Web Audio API
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

function playSound(type) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'jump') {
      osc.frequency.setValueAtTime(260, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(540, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.08);
    } else if (type === 'eat') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1040, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'die') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.25);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.25);
    }
  } catch (e) {}
}

let width, height;
function resize() {
  width = container.clientWidth;
  height = container.clientHeight;
  canvas.width = width;
  canvas.height = height;
}
resize();
window.addEventListener('resize', resize);

// Game States & Variables
let state = 'START'; // 'START', 'PLAYING', 'GAMEOVER'
let score = 0;
let bestScore = parseInt(localStorage.getItem('bluebox_best') || '0', 10);

document.getElementById('bestScore').textContent = bestScore;

// Player (Blue Box)
const bird = {
  size: 26,
  x: 0,
  y: 0,
  targetX: 0,
  velocityY: 0,
  lane: 1 // 0: Left, 1: Center, 2: Right
};

// Configurable Physics & Difficulty Settings
const baseGravity = 0.58;
const baseJumpImpulse = -8.2;
const baseScrollSpeed = 2.4;

let currentGravity = baseGravity;
let currentJumpImpulse = baseJumpImpulse;
let currentScrollSpeed = baseScrollSpeed;

let targets = [];
let nextSpawnY = 0;

function getLaneX(lane) {
  const laneWidth = width / 3;
  return lane * laneWidth + laneWidth / 2 - bird.size / 2;
}

function initGame() {
  score = 0;
  document.getElementById('score').textContent = score;
  
  currentGravity = baseGravity;
  currentJumpImpulse = baseJumpImpulse;
  currentScrollSpeed = baseScrollSpeed;
  updateLevelUI();

  bird.lane = 1;
  bird.x = getLaneX(1);
  bird.targetX = bird.x;
  bird.y = height * 0.65;
  bird.velocityY = 0;

  targets = [];
  nextSpawnY = bird.y - 220;

  // Initial targets setup
  for (let i = 0; i < 4; i++) {
    spawnTarget();
  }
}

function updateLevelUI() {
  const level = Math.floor(score / 5) + 1;
  const speedMult = (currentScrollSpeed / baseScrollSpeed).toFixed(1);
  document.getElementById('level-indicator').textContent = `LVL ${level} | ${speedMult}x SPEED`;
}

function applyProgressiveDifficulty() {
  const difficultyStep = Math.floor(score / 5);
  currentGravity = baseGravity + difficultyStep * 0.04;
  currentScrollSpeed = baseScrollSpeed + difficultyStep * 0.45;
  currentJumpImpulse = baseJumpImpulse - difficultyStep * 0.15;
  updateLevelUI();
}

function spawnTarget() {
  const lane = Math.floor(Math.random() * 3);
  const laneWidth = width / 3;
  const targetSize = 22;
  const spawnX = lane * laneWidth + laneWidth / 2 - targetSize / 2;

  // Decide if hazard (Red Box) spawns
  let isHazard = false;
  if (score >= 15) {
    isHazard = Math.random() < 0.28;
  }

  // Horizontal patrol movement
  let isMoving = false;
  let moveDir = 1;
  let moveSpeed = 0;

  if (!isHazard && score >= 10) {
    isMoving = Math.random() < 0.45;
    moveSpeed = 1.2 + Math.random() * 1.5;
    moveDir = Math.random() < 0.5 ? 1 : -1;
  }

  targets.push({
    x: spawnX,
    y: nextSpawnY,
    size: targetSize,
    lane: lane,
    isEaten: false,
    isHazard: isHazard,
    isMoving: isMoving,
    moveDir: moveDir,
    moveSpeed: moveSpeed,
    minX: lane * laneWidth + 4,
    maxX: (lane + 1) * laneWidth - targetSize - 4
  });

  // Dynamic vertical gap distance
  const gapMin = Math.max(140, 210 - Math.floor(score / 5) * 10);
  const gapMax = Math.max(180, 260 - Math.floor(score / 5) * 10);
  const gap = gapMin + Math.random() * (gapMax - gapMin);
  
  nextSpawnY -= gap;
}

function handleInput(clientX) {
  if (state !== 'PLAYING') return;

  if (!audioCtx) {
    audioCtx = new AudioCtx();
  }

  // Determine control zone based on tap X position
  const zoneWidth = width / 3;
  if (clientX < zoneWidth) {
    bird.lane = 0;
  } else if (clientX < zoneWidth * 2) {
    bird.lane = 1;
  } else {
    bird.lane = 2;
  }

  bird.targetX = getLaneX(bird.lane);
  bird.velocityY = currentJumpImpulse;
  playSound('jump');
}

// Touch / Tap events for mobile interface
window.addEventListener('touchstart', (e) => {
  if (e.touches.length > 0) {
    handleInput(e.touches[0].clientX);
  }
}, { passive: true });

window.addEventListener('mousedown', (e) => {
  handleInput(e.clientX);
});

function gameOver(reason) {
  state = 'GAMEOVER';
  playSound('die');

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('bluebox_best', bestScore);
  }

  document.getElementById('final-score').textContent = score;
  document.getElementById('final-best').textContent = bestScore;
  document.getElementById('bestScore').textContent = bestScore;
  document.getElementById('death-reason').textContent = reason;

  document.getElementById('game-over-overlay').classList.remove('hidden');
}

// Main Game Loop
let lastTime = performance.now();
function update() {
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  if (state === 'PLAYING') {
    // Apply gravity
    bird.velocityY += currentGravity;
    bird.y += bird.velocityY;

    // Smooth horizontal position interpolation
    bird.x += (bird.targetX - bird.x) * 0.25;

    // Camera scrolling logic
    const scrollAmount = currentScrollSpeed;
    bird.y += scrollAmount * 0.35;

    // Update targets position & logic
    for (let i = 0; i < targets.length; i++) {
      const t = targets[i];
      t.y += scrollAmount;

      // Handle horizontal patrol
      if (t.isMoving && !t.isEaten) {
        t.x += t.moveSpeed * t.moveDir;
        if (t.x <= t.minX) {
          t.x = t.minX;
          t.moveDir = 1;
        } else if (t.x >= t.maxX) {
          t.x = t.maxX;
          t.moveDir = -1;
        }
      }

      // Check collision with bird
      if (!t.isEaten) {
        const overlap = (
          bird.x < t.x + t.size &&
          bird.x + bird.size > t.x &&
          bird.y < t.y + t.size &&
          bird.y + bird.size > t.y
        );

        if (overlap) {
          if (t.isHazard) {
            gameOver("You hit a RED hazard box!");
            return;
          } else {
            t.isEaten = true;
            score++;
            document.getElementById('score').textContent = score;
            playSound('eat');
            applyProgressiveDifficulty();
          }
        }
      }

      // Check strict miss condition for white boxes
      if (!t.isEaten && !t.isHazard) {
        if (t.y > bird.y + bird.size + 15) {
          gameOver("You passed a white box without eating it!");
          return;
        }
      }
    }

    nextSpawnY += scrollAmount;

    // Spawn new targets as needed
    while (targets.length < 6) {
      spawnTarget();
    }

    // Clean up off-screen targets
    targets = targets.filter(t => t.y < height + 50);

    // Bottom screen limit check
    if (bird.y + bird.size > height - 10) {
      gameOver("You fell off the screen!");
      return;
    }
  }

  render();
  requestAnimationFrame(update);
}

function render() {
  ctx.clearRect(0, 0, width, height);

  // Background Grid / Lane dividers
  ctx.strokeStyle = '#21262d';
  ctx.lineWidth = 1;
  const laneW = width / 3;
  ctx.beginPath();
  ctx.moveTo(laneW, 0); ctx.lineTo(laneW, height);
  ctx.moveTo(laneW * 2, 0); ctx.lineTo(laneW * 2, height);
  ctx.stroke();

  if (state === 'PLAYING' || state === 'GAMEOVER') {
    // Render Targets
    for (let t of targets) {
      if (t.isEaten) continue;

      if (t.isHazard) {
        // Red Hazard Box
        ctx.fillStyle = '#ff4a4a';
        ctx.shadowColor = '#ff4a4a';
        ctx.shadowBlur = 10;
        ctx.fillRect(t.x, t.y, t.size, t.size);
        ctx.shadowBlur = 0;

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(t.x + 4, t.y + 4);
        ctx.lineTo(t.x + t.size - 4, t.y + t.size - 4);
        ctx.moveTo(t.x + t.size - 4, t.y + 4);
        ctx.lineTo(t.x + 4, t.y + t.size - 4);
        ctx.stroke();
      } else {
        // White Target Box
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 8;
        ctx.fillRect(t.x, t.y, t.size, t.size);
        ctx.shadowBlur = 0;
      }
    }

    // Render Blue Bird
    ctx.fillStyle = '#58a6ff';
    ctx.shadowColor = '#58a6ff';
    ctx.shadowBlur = 12;
    ctx.fillRect(bird.x, bird.y, bird.size, bird.size);
    ctx.shadowBlur = 0;

    // Blue Bird Inner Accent
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bird.x + 5, bird.y + 5, bird.size - 10, bird.size - 10);
  }
}

// UI Button Handlers
document.getElementById('start-btn').addEventListener('click', () => {
  document.getElementById('start-overlay').classList.add('hidden');
  initGame();
  state = 'PLAYING';
});

document.getElementById('restart-btn').addEventListener('click', () => {
  document.getElementById('game-over-overlay').classList.add('hidden');
  initGame();
  state = 'PLAYING';
});

// Start loop
requestAnimationFrame(update);