// ============ MENU SYSTEM ============
function showGame() {
  document.getElementById('mainMenuOverlay').classList.add('hidden');
  document.getElementById('infoOverlay').classList.add('hidden');
  document.getElementById('gameScreen').classList.remove('hidden');
  
  // Initialize game if not already done
  if (!gameInitialized) {
    initializeGame();
  }
  startGame();
}

function showInfo() {
  document.getElementById('mainMenuOverlay').classList.add('hidden');
  document.getElementById('infoOverlay').classList.remove('hidden');
  document.getElementById('gameScreen').classList.add('hidden');
}

function backToMenu() {
  document.getElementById('mainMenuOverlay').classList.remove('hidden');
  document.getElementById('infoOverlay').classList.add('hidden');
  document.getElementById('gameScreen').classList.add('hidden');
  
  // Stop game if running
  if (typeof bgMusic !== 'undefined' && bgMusic) {
    bgMusic.pause();
  }
  gameOver = true; // Stop game loop
}

// ============ GAME CODE ============
let bombExplosion = null;
let bombAnimationTime = 0;
const BOMB_ANIMATION_DURATION = 250;

let clearingRows = [];
let clearAnimationTime = 0;
const CLEAR_ANIMATION_DURATION = 200;

let gameInitialized = false;
let canvas, ctx, canvasNext, ctxNext;
let board, scoreEl, startBtn, pauseBtn;
let player, dropCounter, dropInterval, lastTime;
let gameOver, nextBombThreshold, bombScoreMultiplier, expectingBomb, isPaused;
let bgMusic, explosionSound, lineClearSound, dropSound;

const SCALE = 30;
const ROWS = 20;
const COLS = 10;
const BASE_DROP_INTERVAL = 800;

const COLORS = [
  null,
  "#ffadad",
  "#ffd6a5",
  "#fdffb6",
  "#caffbf",
  "#9bf6ff",
  "#a0c4ff",
  "#bdb2ff"
];
const BOMB = 99;

const TETROMINOES = {
  'T': [[0,1,0],[1,1,1]],
  'O': [[1,1],[1,1]],
  'L': [[0,0,1],[1,1,1]],
  'J': [[1,0,0],[1,1,1]],
  'S': [[0,1,1],[1,1,0]],
  'Z': [[1,1,0],[0,1,1]],
  'I': [[1,1,1,1]],
  'B': [[BOMB]]
};

function initializeGame() {
  canvas = document.getElementById("tetris");
  ctx = canvas.getContext("2d");
  ctx.scale(SCALE, SCALE);
  ctx.imageSmoothingEnabled = false;

  canvasNext = document.getElementById("next");
  ctxNext = canvasNext.getContext("2d");
  ctxNext.scale(SCALE, SCALE);
  ctxNext.imageSmoothingEnabled = false;

  scoreEl = document.getElementById("score");
  startBtn = document.getElementById("startBtn");
  pauseBtn = document.getElementById("pauseBtn");

  bgMusic = new Audio("sounds/background.mp3");
  bgMusic.loop = true;
  bgMusic.volume = 0.2;

  explosionSound = new Audio("sounds/explosion.mp3");
  explosionSound.volume = 1;

  lineClearSound = new Audio("sounds/lineclear.mp3");
  lineClearSound.volume = 0.8;

  dropSound = new Audio("sounds/drop.mp3");

  board = createMatrix(COLS, ROWS);
  player = {
    pos: {x:0, y:0},
    matrix: null,
    next: null,
    points: 0
  };

  dropCounter = 0;
  dropInterval = 1000;
  lastTime = 0;
  gameOver = false;
  nextBombThreshold = 30;
  bombScoreMultiplier = 1;
  expectingBomb = false;
  isPaused = false;

  installPause();
  startBtn.addEventListener("click", startGame);
  document.addEventListener("keydown", handleKeyPress);

  gameInitialized = true;
}

function handleKeyPress(event) {
  // Only handle keys when game screen is visible
  if (document.getElementById('gameScreen').classList.contains('hidden')) {
    return;
  }

  if (gameOver) {
    if (event.code === "Space" || event.code === "Enter") {
      startGame();
    }
    return;
  }

  if (isPaused) return;

  if (event.key === "ArrowLeft") {
    playerMove(-1);          // Move left
  } else if (event.key === "ArrowRight") {
    playerMove(1);           // Move right
  } else if (event.key === "ArrowDown") {
    playerDrop();            // Soft drop
  } else if (event.key === "ArrowUp") {
    playerRotate();          // Rotate
  } else if (event.code === "Space") {
    hardDrop();              // Hard drop
  }
}

function createMatrix(width, height){
  const matrix = [];
  for (let y = 0; y < height; y++){
    matrix.push(new Array(width).fill(0));
  }
  return matrix;
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

function drawBlock(context, x, y, colorCode) {
  const pad = 0.03;
  const size = 1 - pad * 2;
  const drawX = x + pad;
  const drawY = y + pad;
  const radius = 0.12;

  context.save();

  let base;
  if (colorCode === BOMB) {
    base = "#000000";
  } else {
    base = COLORS[colorCode] || COLORS[1];
  }

  function shade(hex, pct) {
    let f = parseInt(hex.slice(1), 16),
        t = pct < 0 ? 0 : 255,
        p = Math.abs(pct),
        R = f >> 16,
        G = f >> 8 & 255,
        B = f & 255;
    return "#" + (
      0x1000000 +
      (Math.round((t - R) * p) + R) * 0x10000 +
      (Math.round((t - G) * p) + G) * 0x100 +
      (Math.round((t - B) * p) + B)
    ).toString(16).slice(1);
  }

  const topLight  = shade(base, 0.4);
  const leftDark  = shade(base, -0.25);
  const rightDark = shade(base, -0.4);
  const bottomMid = shade(base, 0.15);

  context.fillStyle = base;
  roundRectPath(context, drawX, drawY, size, size, radius);
  context.fill();

  context.fillStyle = topLight;
  context.beginPath();
  context.moveTo(drawX + radius, drawY);
  context.lineTo(drawX + size - radius, drawY);
  context.lineTo(drawX + size * 0.85, drawY + size * 0.22);
  context.lineTo(drawX + size * 0.15, drawY + size * 0.22);
  context.closePath();
  context.fill();

  context.fillStyle = leftDark;
  context.beginPath();
  context.moveTo(drawX, drawY + radius);
  context.lineTo(drawX + size * 0.22, drawY + size * 0.20);
  context.lineTo(drawX + size * 0.22, drawY + size * 0.80);
  context.lineTo(drawX, drawY + size - radius);
  context.closePath();
  context.fill();

  context.fillStyle = rightDark;
  context.beginPath();
  context.moveTo(drawX + size, drawY + radius);
  context.lineTo(drawX + size - size * 0.22, drawY + size * 0.20);
  context.lineTo(drawX + size - size * 0.22, drawY + size * 0.80);
  context.lineTo(drawX + size, drawY + size - radius);
  context.closePath();
  context.fill();

  context.fillStyle = bottomMid;
  context.beginPath();
  context.moveTo(drawX + size * 0.15, drawY + size * 0.78);
  context.lineTo(drawX + size * 0.85, drawY + size * 0.78);
  context.lineTo(drawX + size - radius, drawY + size);
  context.lineTo(drawX + radius, drawY + size);
  context.closePath();
  context.fill();

  context.lineWidth = 0.04;
  context.strokeStyle = shade(base, -0.45);
  roundRectPath(context, drawX, drawY, size, size, radius);
  context.stroke();

  context.restore();
}

function drawMatrix(context, matrix, offset) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        const drawX = x + offset.x;
        const drawY = y + offset.y;
        drawBlock(context, drawX, drawY, value);
      }
    });
  });
}

function clearCanvas(context, canvasEl){
  context.save();
  context.setTransform(1,0,0,1,0,0);
  context.clearRect(0,0,canvasEl.width, canvasEl.height);
  context.restore();
}

function rotate(matrix){
  const N = matrix.length;
  const M = matrix[0].length;
  const result = Array.from({length: M}, () => new Array(N).fill(0));
  for (let r = 0; r < N; r++){
    for (let c = 0; c < M; c++){
      result[c][N - 1 - r] = matrix[r][c];
    }
  }
  return result;
}

function collide(board, piece, pos){
  for (let y = 0; y < piece.length; y++){
    for (let x = 0; x < piece[y].length; x++){
      if (piece[y][x] !== 0){
        let boardX = pos.x + x;
        let boardY = pos.y + y;
        if (boardY >= ROWS || boardX < 0 || boardX >= COLS) return true;
        if (board[boardY][boardX] !== 0) return true;
      }
    }
  }
  return false;
}

function merge(board, piece, pos){
  for (let y = 0; y < piece.length; y++){
    for (let x = 0; x < piece[y].length; x++){
      if (piece[y][x] !== 0){
        board[pos.y + y][pos.x + x] = piece[y][x];
      }
    }
  }
}

function clearRows() {
  clearingRows = [];
  
  // detect full rows
  outer: for (let y = ROWS - 1; y >= 0; y--) {
    for (let x = 0; x < COLS; x++) {
      if (board[y][x] === 0) continue outer;
    }
    clearingRows.push(y);
  }

  if (clearingRows.length > 0) {
    clearAnimationTime = performance.now();

    // scoring
    player.points += clearingRows.length * 10;
    scoreEl.innerText = player.points;

    // 💣 CHECK BOMB THRESHOLD
    if (player.points >= nextBombThreshold) {
      expectingBomb = true;
      bombScoreMultiplier *= 2;
      nextBombThreshold = 30 * bombScoreMultiplier;
    }

    try { 
      lineClearSound.currentTime = 0;  
      lineClearSound.play(); 
    } catch(e){}
  }
}

function explodeBomb(cx, cy){
  bombExplosion = { x: cx, y: cy };
  bombAnimationTime = performance.now();

  for (let r = -1; r <= 1; r++){
    for (let c = -1; c <= 1; c++){
      let nx = cx + c;
      let ny = cy + r;
      if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS){
        board[ny][nx] = 0;
      }
    }
  }

  player.points += 20;
  scoreEl.innerText = player.points;
  expectingBomb = false;

  try { 
    explosionSound.currentTime = 0; 
    explosionSound.play(); 
  } catch(e){}
}

function randomPiece(){
  if (expectingBomb){
    expectingBomb = false;
    return TETROMINOES['B'];
  }
  const keys = Object.keys(TETROMINOES).filter(k => k !== 'B');
  const t = keys[Math.floor(Math.random() * keys.length)];
  return TETROMINOES[t].map(row => row.slice());
}

function spawnPiece(){
  if (!player.next) player.next = randomPiece();
  player.matrix = player.next.map(row => row.slice());

  if (player.matrix.length === 1 && player.matrix[0].length === 1 && player.matrix[0][0] === BOMB) {
    // bomb already
  } else {
    const colorIdx = Math.max(1, Math.floor(Math.random() * (COLORS.length - 1)) + 1);
    for (let y = 0; y < player.matrix.length; y++) {
      for (let x = 0; x < player.matrix[y].length; x++) {
        if (player.matrix[y][x] === 1) player.matrix[y][x] = colorIdx;
      }
    }
  }

  player.next = expectingBomb ? TETROMINOES['B'] : randomPiece();

  player.pos.x = Math.floor((COLS - player.matrix[0].length) / 2);
  player.pos.y = 0;

  if (collide(board, player.matrix, player.pos)){
    gameOver = true;
  }
  drawNext();
}

function playerDrop(){
  player.pos.y++;
  if (collide(board, player.matrix, player.pos)){
    player.pos.y--;
    merge(board, player.matrix, player.pos);

    try { 
        dropSound.currentTime = 0;  
        dropSound.play();  
    } catch(e){}

    for (let y = 0; y < player.matrix.length; y++){
      for (let x = 0; x < player.matrix[y].length; x++){
        if (player.matrix[y][x] === BOMB){
          const bx = player.pos.x + x;
          const by = player.pos.y + y;
          explodeBomb(bx, by);
        }
      }
    }

    clearRows();
    
    // Only spawn new piece if no animation is running
    if (clearingRows.length === 0) {
      spawnPiece();
    }
  }
  dropCounter = 0;
}

function hardDrop(){
  while (!collide(board, player.matrix, {x:player.pos.x, y:player.pos.y + 1})){
    player.pos.y++;
  }
  playerDrop();
}

function playerMove(dir){
  player.pos.x += dir;
  if (collide(board, player.matrix, player.pos)){
    player.pos.x -= dir;
  }
}

function playerRotate(){
  const rotated = rotate(player.matrix);
  let offset = 0;
  while (collide(board, rotated, {x: player.pos.x + offset, y: player.pos.y})){
    offset = offset > 0 ? -offset : -(offset) + 1;
    if (Math.abs(offset) > rotated[0].length) {
      return;
    }
  }
  player.matrix = rotated;
  player.pos.x += offset;
}

function draw(){
  clearCanvas(ctx, canvas);
  drawMatrix(ctx, board, {x:0, y:0});
  
  // Flash animation for clearing rows
  if (clearingRows.length > 0) {
    const t = (performance.now() - clearAnimationTime) / CLEAR_ANIMATION_DURATION;
    const alpha = 1 - Math.min(t, 1);

    ctx.fillStyle = `rgba(255,255,255,${alpha})`;

    for (let r of clearingRows) {
      ctx.fillRect(0, r, COLS, 1);
    }
  }

  // Bomb explosion animation
  if (bombExplosion) {
    const elapsed = performance.now() - bombAnimationTime;
    const t = elapsed / BOMB_ANIMATION_DURATION;

    if (t < 1) {
      const alpha = 1 - t;
      ctx.fillStyle = `rgba(255, 200, 0, ${alpha})`;

      for (let r = -1; r <= 1; r++) {
        for (let c = -1; c <= 1; c++) {
          const x = bombExplosion.x + c;
          const y = bombExplosion.y + r;
          if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    } else {
      bombExplosion = null;
    }
  }

  if (player.matrix){
    drawMatrix(ctx, player.matrix, player.pos);
  }
}

function drawNext(){
  clearCanvas(ctxNext, canvasNext);
  if (!player.next) return;

  const m = player.next;
  let w = m[0].length;
  let h = m.length;

  const areaW = 4, areaH = 4;
  const offsetX = Math.floor((areaW - w)/2);
  const offsetY = Math.floor((areaH - h)/2);
  drawMatrix(ctxNext, m, {x:offsetX + 0.5, y:offsetY + 0.5});
}

function installPause() {
  let pauseOverlay = document.getElementById("pauseOverlay");
  if (!pauseOverlay) {
    pauseOverlay = document.createElement("div");
    pauseOverlay.id = "pauseOverlay";
    Object.assign(pauseOverlay.style, {
      position: "absolute",
      left: `${canvas.getBoundingClientRect().left}px`,
      top: `${canvas.getBoundingClientRect().top}px`,
      width: `${canvas.width}px`,
      height: `${canvas.height}px`,
      display: "none",
      alignItems: "center",
      justifyContent: "center",
      pointerEvents: "none",
      zIndex: 9999,
    });
    const label = document.createElement("div");
    label.textContent = "PAUSED";
    Object.assign(label.style, {
      fontSize: "20px",
      fontWeight: "800",
      color: "#5a4d8f",
      background: "rgba(243,237,255,0.85)",
      padding: "8px 16px",
      borderRadius: "10px",
      boxShadow: "0 6px 20px rgba(160,196,255,0.18)",
    });
    pauseOverlay.appendChild(label);
    document.body.appendChild(pauseOverlay);
  }

  function positionOverlay() {
    const rect = canvas.getBoundingClientRect();
    pauseOverlay.style.left = `${rect.left}px`;
    pauseOverlay.style.top  = `${rect.top}px`;
    pauseOverlay.style.width = `${rect.width}px`;
    pauseOverlay.style.height = `${rect.height}px`;
  }
  window.addEventListener("resize", positionOverlay);
  positionOverlay();

  let pauseSavedDropInterval = null;

  function setPaused(p) {
    isPaused = !!p;
    if (isPaused) {
      pauseSavedDropInterval = dropInterval;
      dropInterval = Number.POSITIVE_INFINITY;
      dropCounter = 0;
      pauseBtn.textContent = "Resume";
      pauseOverlay.style.display = "flex";
    } else {
      dropInterval = (pauseSavedDropInterval == null) ? BASE_DROP_INTERVAL : pauseSavedDropInterval;
      pauseBtn.textContent = "Pause";
      pauseOverlay.style.display = "none";
    }
  }

  function togglePauseHandler() {
    setPaused(!isPaused);
  }

  pauseBtn.addEventListener("click", togglePauseHandler);
}

function update(time = 0){
  const delta = time - lastTime;
  lastTime = time;
  dropCounter += delta;
  if (dropCounter > dropInterval){
    playerDrop();
  }
  draw();
  
  // Animate line clear and remove rows when done
  if (clearingRows.length > 0) {
    const t = (performance.now() - clearAnimationTime) / CLEAR_ANIMATION_DURATION;

    if (t >= 1) {
      clearingRows.sort((a, b) => a - b);
      for (let r of clearingRows) {
        board.splice(r, 1);
        board.unshift(new Array(COLS).fill(0));
      }
      clearingRows = [];
      spawnPiece(); // Spawn new piece after animation
    }
  }

  if (!gameOver){
    requestAnimationFrame(update);
  } else {
    ctx.save();
    ctx.fillStyle = "#cce7ff";
    ctx.fillRect(0, 0, COLS, ROWS);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "1.2px 'Arial Black', sans-serif";
    ctx.fillStyle = "#bdb2ff";
    ctx.shadowColor = "#999";
    ctx.shadowBlur = 0.1;
    ctx.shadowOffsetX = 0.03;
    ctx.shadowOffsetY = 0.03;
    ctx.fillText("GAME OVER", COLS / 2, ROWS / 2);
    ctx.font = "0.6px Arial, sans-serif";
    ctx.fillStyle = "#bdb2ff";
    ctx.fillText("Press SPACE or ENTER to restart", COLS / 2, ROWS / 2 + 1.2);
    ctx.restore();
    bgMusic.pause();
  }
}

function startGame(){
  board = createMatrix(COLS, ROWS);
  player.points = 0;
  scoreEl.innerText = player.points;
  player.next = null;
  expectingBomb = false;
  nextBombThreshold = 30;
  bombScoreMultiplier = 1;
  gameOver = false;
  dropInterval = BASE_DROP_INTERVAL;
  clearingRows = [];
  bombExplosion = null;
  
  try {
    bgMusic.currentTime = 0;
    bgMusic.play().catch(() => {
      console.log("🔇 Music will start after user interaction.");
    });
  } catch(e){}
  
  spawnPiece();
  lastTime = 0;
  dropCounter = 0;
  update();
}