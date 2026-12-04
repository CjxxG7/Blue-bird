const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const tutorialOverlay = document.getElementById('tutorial-overlay');
const gameOverScreen = document.getElementById('game-over-screen');
const scoreDisplay = document.getElementById('score-display');
const bestDisplay = document.getElementById('best-display');
const levelDisplay = document.getElementById('level-display');
const finalScore = document.getElementById('final-score');
const finalBest = document.getElementById('final-best');
const restartBtn = document.getElementById('restart-btn');

let width, height, laneWidth;
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'jump') {
      osc.frequency.setValueAtTime(280, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(520, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.08);
    } else if (type === 'eat') {
      osc.frequency.setValueAtTime(600, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1100, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.12);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.12);
    } else if (type === 'die') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(180, audioCtx.currentTime);
      osc.frequency.linearRampToValueAtTime(50, audioCtx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    }
  } catch (e) {}
}

function resize() {
  const container = document.getElementById('game-container');
  width = container.clientWidth;
  height = container.clientHeight;
  canvas.width = width;
  canvas.height = height;
  laneWidth = width / 3;
}

window.addEventListener('resize', resize);
resize();

// Game State Variables
let gameState = 'START'; // 'START', 'PLAYING', 'GAMEOVER'
let score = 0;
let bestScore = localStorage.getItem('blue_box_best') || 0;
bestDisplay.innerText = `BEST: ${bestScore}`;

let baseGravity = 0.58;
let baseScrollSpeed = 3.2;
let currentGravity = baseGravity;
let currentScrollSpeed = baseScrollSpeed;
let jumpImpulse = -8.2;

let player = {
  x: 0,
  y: 0,
  targetX: 0,
  size: 24,
  velocityY: 0,
  currentLane: 1
};

let targets = [];
let particles = [];
let spawnDistanceCounter = 0;
let targetSpacingY = 170;

function getLaneX(laneIndex) {
  return laneIndex * laneWidth + (laneWidth - player.size) / 2;
}

function resetGame() {
  score = 0;
  currentGravity = baseGravity;
  currentScrollSpeed = baseScrollSpeed;
  targetSpacingY = 170;
  
  scoreDisplay.innerText = '0';
  levelDisplay.innerText = 'LVL 1';

  player.currentLane = 1;
  player.x = getLaneX(1);
  player.targetX = player.x;
  player.y = height * 0.6;
  player.velocityY = 0;

  targets = [];
  particles = [];
  spawnDistanceCounter = 0;

  // Pre-spawn initial white target
  spawnTarget(height * 0.25);
}

function spawnTarget(forcedY) {
  const lane = Math.floor(Math.random() * 3);
  const spawnY = forcedY !== undefined ? forcedY : -30;
  
  let isHazard = false;
  if (score >= 15 && Math.random() < 0.28) {
    isHazard = true;
  }

  let isMoving = false;
  let moveSpeed = 0;
  let moveDir = Math.random() < 0.5 ? 1 : -1;
  if (!isHazard && score >= 10 && Math.random() < 0.4) {
    isMoving = true;
    moveSpeed = 1.2 + Math.min(2.0, (score - 10) * 0.05);
  }

  targets.push({
    x: getLaneX(lane),
    y: spawnY,
    lane: lane,
    size: 22,
    isEaten: false,
    isHazard: isHazard,
    isMoving: isMoving,
    moveSpeed: moveSpeed,
    moveDir: moveDir
  });
}

function updateDifficulty() {
  const level = Math.floor(score / 5) + 1;
  levelDisplay.innerText = `LVL ${level}`;
  currentGravity = baseGravity + (level - 1) * 0.04;
  currentScrollSpeed = baseScrollSpeed + (level - 1) * 0.35;
  targetSpacingY = Math.max(120, 170 - (level - 1) * 5);
}

function handleTap(clientTouchX) {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const tapX = clientTouchX - rect.left;

  if (gameState === 'START') {
    gameState = 'PLAYING';
    tutorialOverlay.classList.add('hidden');
    resetGame();
  }

  if (gameState === 'PLAYING') {
    player.velocityY = jumpImpulse;
    playSound('jump');

    if (tapX < laneWidth) {
      player.currentLane = 0;
    } else if (tapX < laneWidth * 2) {
      player.currentLane = 1;
    } else {
      player.currentLane = 2;
    }
    player.targetX = getLaneX(player.currentLane);
  }
}

// Touch Event Handling
window.addEventListener('touchstart', (e) => {
  if (e.target === restartBtn) return;
  e.preventDefault();
  if (e.touches.length > 0) {
    handleTap(e.touches[0].clientX);
  }
}, { passive: false });

restartBtn.addEventListener('click', () => {
  gameOverScreen.classList.add('hidden');
  gameState = 'PLAYING';
  resetGame();
});

function createParticles(x, y, color) {
  for (let i = 0; i < 10; i++) {
    particles.push({
      x: x + 11,
      y: y + 11,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      life: 1.0,
      color: color
    });
  }
}

function gameOver() {
  if (gameState === 'GAMEOVER') return;
  gameState = 'GAMEOVER';
  playSound('die');

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem('blue_box_best', bestScore);
    bestDisplay.innerText = `BEST: ${bestScore}`;
  }

  finalScore.innerText = score;
  finalBest.innerText = bestScore;
  gameOverScreen.classList.remove('hidden');
}

function update() {
  if (gameState !== 'PLAYING') return;

  // Physics Updates
  player.velocityY += currentGravity;
  player.y += player.velocityY;

  // Smooth Horizontal Movement
  player.x += (player.targetX - player.x) * 0.25;

  // Bottom bounds check (Death by falling)
  if (player.y + player.size > height + 20) {
    gameOver();
    return;
  }

  // Spawning logic based on downward movement
  spawnDistanceCounter += currentScrollSpeed;
  if (spawnDistanceCounter >= targetSpacingY) {
    spawnTarget();
    spawnDistanceCounter = 0;
  }

  // Target Updates
  for (let i = targets.length - 1; i >= 0; i--) {
    let t = targets[i];
    t.y += currentScrollSpeed;

    // Moving target mechanics
    if (t.isMoving) {
      t.x += t.moveSpeed * t.moveDir;
      const minX = 10;
      const maxX = width - t.size - 10;
      if (t.x <= minX || t.x >= maxX) {
        t.moveDir *= -1;
      }
    }

    // Collision Check
    const pRect = { x: player.x, y: player.y, w: player.size, h: player.size };
    const tRect = { x: t.x, y: t.y, w: t.size, h: t.size };

    if (!t.isEaten &&
        pRect.x < tRect.x + tRect.w &&
        pRect.x + pRect.w > tRect.x &&
        pRect.y < tRect.y + tRect.h &&
        pRect.y + pRect.h > tRect.y) {
      
      if (t.isHazard) {
        createParticles(t.x, t.y, '#ff4e50');
        gameOver();
        return;
      } else {
        t.isEaten = true;
        score++;
        scoreDisplay.innerText = score;
        playSound('eat');
        createParticles(t.x, t.y, '#ffffff');
        updateDifficulty();
        targets.splice(i, 1);
        continue;
      }
    }

    // Missed Target Check (Passing White Box without eating)
    if (!t.isEaten && !t.isHazard && t.y > player.y + player.size + 15) {
      gameOver();
      return;
    }

    // Clean up off-screen targets
    if (t.y > height + 40) {
      targets.splice(i, 1);
    }
  }

  // Particles
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.04;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function draw() {
  ctx.fillStyle = '#0a111e';
  ctx.fillRect(0, 0, width, height);

  // Background Grid Lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
  ctx.lineWidth = 1;
  for (let x = laneWidth; x < width; x += laneWidth) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  // Draw Particles
  particles.forEach(p => {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.life;
    ctx.fillRect(p.x, p.y, 4, 4);
    ctx.globalAlpha = 1.0;
  });

  // Draw Targets
  targets.forEach(t => {
    if (t.isHazard) {
      ctx.fillStyle = '#ff4e50';
      ctx.shadowColor = '#ff4e50';
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#ffffff';
    }
    ctx.shadowBlur = 8;
    ctx.fillRect(t.x, t.y, t.size, t.size);
    ctx.shadowBlur = 0;
  });

  // Draw Player (Blue Box)
  ctx.fillStyle = '#00f2fe';
  ctx.shadowColor = '#00f2fe';
  ctx.shadowBlur = 12;
  ctx.fillRect(player.x, player.y, player.size, player.size);
  
  // Inner Core Design for Player
  ctx.fillStyle = '#ffffff';
  ctx.shadowBlur = 0;
  ctx.fillRect(player.x + 6, player.y + 6, player.size - 12, player.size - 12);
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);