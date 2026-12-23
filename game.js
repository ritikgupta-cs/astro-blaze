/* Astro Blaze — Arcade Space Shooter Engine */
(function () {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // UI refs
  const hud = document.getElementById('hud');
  const hudScore = document.getElementById('hudScore');
  const hudBest = document.getElementById('hudBest');
  const comboChip = document.getElementById('comboChip');
  const hudCombo = document.getElementById('hudCombo');
  const hudLevel = document.getElementById('hudLevel');
  const levelProgressBar = document.getElementById('levelProgressBar');
  const levelProgressFill = document.getElementById('levelProgressFill');
  const hudRate = document.getElementById('hudRate');
  const hudSpeed = document.getElementById('hudSpeed');
  const hudLives = document.getElementById('hudLives');
  const powerupTray = document.getElementById('powerupTray');
  const waveBanner = document.getElementById('waveBanner');
  const waveBannerTitle = document.getElementById('waveBannerTitle');
  const waveBannerSub = document.getElementById('waveBannerSub');
  const liveAnnouncer = document.getElementById('liveAnnouncer');
  const touchHint = document.getElementById('touchHint');

  const btnAutoFire = document.getElementById('btnAutoFire');
  const btnMute = document.getElementById('btnMute');
  const btnPause = document.getElementById('btnPause');

  const startOverlay = document.getElementById('startOverlay');
  const btnStart = document.getElementById('btnStart');
  const startBestPill = document.getElementById('startBestPill');
  const startBestScore = document.getElementById('startBestScore');

  const pauseOverlay = document.getElementById('pauseOverlay');
  const pauseLevel = document.getElementById('pauseLevel');
  const pauseScore = document.getElementById('pauseScore');
  const btnResume = document.getElementById('btnResume');
  const btnRestartPause = document.getElementById('btnRestartPause');

  const gameOverOverlay = document.getElementById('gameOverOverlay');
  const newRecordBadge = document.getElementById('newRecordBadge');
  const finalScore = document.getElementById('finalScore');
  const finalBest = document.getElementById('finalBest');
  const finalLevel = document.getElementById('finalLevel');
  const finalAsteroids = document.getElementById('finalAsteroids');
  const finalEnemies = document.getElementById('finalEnemies');
  const finalSpeed = document.getElementById('finalSpeed');
  const finalRate = document.getElementById('finalRate');
  const btnRestart = document.getElementById('btnRestart');
  const btnMenu = document.getElementById('btnMenu');

  const sound = new window.SoundEngine();
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', (e) => {
      reducedMotion = e.matches;
    });
  }

  // Constants
  const STORAGE_KEY = 'astroBlazeBestScore_v1';
  const MAX_LIVES = 5;
  const START_LIVES = 3;
  const POWERUP_META = {
    triple: { label: 'Triple Fire', short: 'TRIPLE', icon: '///', color: '#44e5ff', duration: 10, max: 18 },
    stealth: { label: 'Stealth Shield', short: 'STEALTH', icon: '◈', color: '#b67cff', duration: 8, max: 14 },
    bomb: { label: 'Bomb Clear', short: 'BOMB', icon: '✹', color: '#ffba42', duration: 0, max: 0 },
    rapid: { label: 'Overdrive', short: 'RATE+', icon: '⚡', color: '#4dffb8', duration: 7, max: 14 },
    repair: { label: 'Hull Repair', short: '+1 HP', icon: '✚', color: '#ff5b6e', duration: 0, max: 0 },
  };

  const ASTEROID_PALETTES = [
    { base: '#6f7388', light: '#a7afc4', dark: '#3c3f50', rim: '#c4cce0', crater: '#464a5d' },
    { base: '#8c6d5a', light: '#c39e86', dark: '#4d382c', rim: '#dcbca6', crater: '#5a4335' },
    { base: '#57738a', light: '#8eb1c9', dark: '#2d4152', rim: '#b2d4ea', crater: '#395266' },
    { base: '#78687e', light: '#b19fb8', dark: '#413547', rim: '#cdb9d4', crater: '#4f4156' },
  ];

  // Viewport sizing
  let width = 1280;
  let height = 720;
  let dpr = 1;

  function resize() {
    width = Math.max(320, window.innerWidth);
    height = Math.max(360, window.innerHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Keep player inside bounds after resize
    if (player) {
      player.x = clamp(player.x, player.r + 12, width - player.r - 12);
      player.y = clamp(player.y, height * 0.48, height - Math.max(54, height * 0.08));
    }
    initBackdrop();
  }

  // Helpers
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

  function levelThreshold(lvl) {
    // Cumulative score required to reach next level `lvl + 1`
    // L1->2: 180, L2->3: 460 (Satellites!), L3->4: 860 (Rockets!), L4->5: 1380, etc.
    if (lvl <= 1) return 180;
    let total = 0;
    for (let i = 1; i <= lvl; i++) {
      total += 180 + (i - 1) * 110 + Math.floor((i - 1) * (i - 1) * 15);
    }
    return total;
  }

  function levelStartScore(lvl) {
    return lvl <= 1 ? 0 : levelThreshold(lvl - 1);
  }

  function getBestScore() {
    try {
      const n = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveBestScore(val) {
    try {
      localStorage.setItem(STORAGE_KEY, String(val));
    } catch (_) {}
  }

  function announce(msg) {
    liveAnnouncer.textContent = '';
    setTimeout(() => {
      liveAnnouncer.textContent = msg;
    }, 40);
  }

  // Game state
  let mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
  let bestScore = getBestScore();
  let autoFire = true;
  let score = 0;
  let level = 1;
  let elapsedTime = 0;
  let lives = START_LIVES;
  let maxSpeedSeen = 1.0;
  let maxRateSeen = 4.0;
  let asteroidsDestroyed = 0;
  let enemiesDestroyed = 0;
  let comboCount = 0;
  let comboTimer = 0;
  let shakeTime = 0;
  let shakeIntensity = 0;
  let flashAlpha = 0;
  let flashColor = '#ffffff';
  let hitstopTimer = 0;
  let bannerTimer = 0;
  let lastHudTick = 0;

  // Timers & shuffled power-up bag
  let asteroidSpawnTimer = 0.8;
  let enemySpawnTimer = 4.0;
  let powerupSpawnTimer = 8.0;
  let powerupBag = [];
  let starShootTimer = 4.5;

  // Entities
  let stars = [];
  let nebulae = [];
  let shootingStars = [];
  let asteroids = [];
  let enemies = [];
  let playerBullets = [];
  let enemyBullets = [];
  let powerups = [];
  let particles = [];
  let shockwaves = [];
  let floatingTexts = [];
  let spawnWarnings = [];
  let player = null;

  // Input state
  const keys = Object.create(null);
  let pointerActive = false;
  let pointerId = null;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerWasMouse = false;

  function createPlayer() {
    return {
      x: width / 2,
      y: height - Math.max(76, height * 0.11),
      r: 20,
      vx: 0,
      tilt: 0,
      fireCooldown: 0,
      recoil: 0,
      invulnTimer: 0,
      tripleTimer: 0,
      stealthTimer: 0,
      rapidTimer: 0,
      thrusterPhase: 0,
    };
  }

  function initBackdrop() {
    const count = Math.min(180, Math.max(85, Math.floor((width * height) / 7600)));
    stars = [];
    for (let i = 0; i < count; i++) {
      const layer = Math.random() < 0.52 ? 0 : Math.random() < 0.78 ? 1 : 2;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        size: layer === 0 ? rand(0.7, 1.3) : layer === 1 ? rand(1.1, 1.9) : rand(1.6, 2.7),
        speed: layer === 0 ? rand(14, 28) : layer === 1 ? rand(36, 62) : rand(78, 122),
        alpha: layer === 0 ? rand(0.28, 0.56) : layer === 1 ? rand(0.5, 0.85) : rand(0.75, 1),
        twinkle: rand(0, Math.PI * 2),
        tint: Math.random() < 0.2 ? '#9ce8ff' : Math.random() < 0.18 ? '#ffd6a1' : '#f1f5ff',
      });
    }

    nebulae = [
      { x: width * 0.22, y: height * 0.28, r: Math.max(width, height) * 0.34, color: 'rgba(56, 114, 255, 0.10)', speed: 5 },
      { x: width * 0.78, y: height * 0.22, r: Math.max(width, height) * 0.32, color: 'rgba(155, 76, 255, 0.09)', speed: 7 },
      { x: width * 0.52, y: height * 0.72, r: Math.max(width, height) * 0.36, color: 'rgba(32, 206, 224, 0.065)', speed: 4 },
    ];
  }

  // Progression curves
  function getTimeSpeedMultiplier() {
    // Smoothly ramps both spaceship and asteroid speeds as elapsed time increases
    return 1 + Math.min(1.65, elapsedTime * 0.0115);
  }

  function getPlayerSpeedMultiplier() {
    // Spaceship accelerates alongside asteroids so dodging stays responsive and thrilling
    return 1 + Math.min(1.15, elapsedTime * 0.0085);
  }

  function getBaseFireRate() {
    // Shots per second strictly increases with level
    return Math.min(12.5, 4.0 + (level - 1) * 0.85);
  }

  function getActiveFireRate() {
    const base = getBaseFireRate();
    return player && player.rapidTimer > 0 ? Math.min(18, base * 1.72) : base;
  }

  // Procedural unique asteroid generator
  function createAsteroid(tier, xOverride, yOverride, vxOverride, vyOverride) {
    const t = tier || chooseAsteroidTier();
    let r;
    let hp;
    let baseSpeed;
    let points;
    if (t === 1) {
      r = rand(16, 24);
      hp = 1;
      baseSpeed = rand(115, 165);
      points = 25;
    } else if (t === 2) {
      r = rand(28, 40);
      hp = level >= 5 ? 3 : 2;
      baseSpeed = rand(84, 128);
      points = 55;
    } else {
      r = rand(44, 62);
      hp = level >= 5 ? 5 : 4;
      baseSpeed = rand(60, 94);
      points = 110;
    }

    // Irregular unique silhouette (9–14 vertices with random lobes + jitter)
    const vertexCount = randInt(9, 14);
    const phaseA = rand(0, Math.PI * 2);
    const phaseB = rand(0, Math.PI * 2);
    const lobeAmp = rand(0.08, 0.22);
    const vertices = [];
    for (let i = 0; i < vertexCount; i++) {
      const a = (i / vertexCount) * Math.PI * 2;
      const harmonic = 1 + Math.sin(a * 2 + phaseA) * lobeAmp * 0.55 + Math.cos(a * 3 + phaseB) * lobeAmp * 0.45;
      const jitter = rand(0.84, 1.12);
      const vr = r * clamp(harmonic * jitter, 0.72, 1.24);
      vertices.push({ x: Math.cos(a) * vr, y: Math.sin(a) * vr });
    }

    // Unique surface craters
    const craters = [];
    const craterCount = t === 1 ? randInt(1, 2) : t === 2 ? randInt(2, 4) : randInt(3, 5);
    for (let i = 0; i < craterCount; i++) {
      const ang = rand(0, Math.PI * 2);
      const dist = rand(0.12, 0.54) * r;
      craters.push({
        x: Math.cos(ang) * dist,
        y: Math.sin(ang) * dist,
        r: rand(0.12, 0.24) * r,
      });
    }

    // Unique facet ridge line for depth
    const ridgeAngle = rand(0, Math.PI * 2);
    const ridge = {
      x1: Math.cos(ridgeAngle) * r * 0.55,
      y1: Math.sin(ridgeAngle) * r * 0.55,
      x2: Math.cos(ridgeAngle + Math.PI * rand(0.65, 1.15)) * r * 0.5,
      y2: Math.sin(ridgeAngle + Math.PI * rand(0.65, 1.15)) * r * 0.5,
    };

    const timeSpd = getTimeSpeedMultiplier();
    const levelBoost = 1 + Math.min(0.65, (level - 1) * 0.06);
    const x = xOverride !== undefined ? xOverride : rand(r + 16, Math.max(r + 18, width - r - 16));
    const y = yOverride !== undefined ? yOverride : -r - rand(16, 48);
    const vx = vxOverride !== undefined ? vxOverride : rand(-36, 36) * (0.85 + timeSpd * 0.2);
    const vy = vyOverride !== undefined ? vyOverride : baseSpeed * timeSpd * levelBoost;

    return {
      tier: t,
      x,
      y,
      vx,
      vy,
      r,
      hp,
      maxHp: hp,
      points,
      angle: rand(0, Math.PI * 2),
      spin: rand(-1.9, 1.9) * (t === 1 ? 1.35 : t === 2 ? 0.9 : 0.58),
      vertices,
      craters,
      ridge,
      palette: ASTEROID_PALETTES[randInt(0, ASTEROID_PALETTES.length - 1)],
      flash: 0,
    };
  }

  function chooseAsteroidTier() {
    const roll = Math.random();
    if (level === 1) {
      return roll < 0.45 ? 1 : roll < 0.85 ? 2 : 3;
    }
    return roll < 0.36 ? 1 : roll < 0.74 ? 2 : 3;
  }

  function spawnAsteroidWave() {
    const extraChance = Math.min(0.75, (level - 1) * 0.1 + elapsedTime * 0.0022);
    const count = Math.random() < extraChance ? 2 : 1;
    for (let i = 0; i < count; i++) {
      asteroids.push(createAsteroid());
    }
  }

  // Villain satellites & rockets (start at Level 3+)
  function spawnEnemy(typeOverride) {
    let type = typeOverride;
    if (!type) {
      if (level === 3) {
        type = 'satellite';
      } else if (level >= 6 && Math.random() < 0.22 && enemies.filter((e) => e.type === 'dreadsat').length === 0) {
        type = 'dreadsat';
      } else {
        type = Math.random() < 0.54 ? 'satellite' : 'rocket';
      }
    }

    const timeSpd = getTimeSpeedMultiplier();
    const x = rand(68, Math.max(72, width - 68));

    if (type === 'satellite' || type === 'dreadsat') {
      const isDread = type === 'dreadsat';
      const targetY = isDread ? rand(95, Math.min(185, height * 0.26)) : rand(92, Math.min(250, height * 0.34));
      const hp = isDread ? 9 + Math.floor(level * 0.8) : 4 + Math.floor((level - 2) * 0.75);
      enemies.push({
        type,
        x,
        y: -58,
        targetY,
        vx: (Math.random() < 0.5 ? -1 : 1) * rand(68, 108) * (0.85 + (timeSpd - 1) * 0.45),
        vy: isDread ? 82 : 108,
        r: isDread ? 36 : 25,
        hp,
        maxHp: hp,
        points: isDread ? 360 : 180,
        fireTimer: rand(1.1, 1.9),
        fireInterval: isDread ? Math.max(1.35, 2.2 - level * 0.06) : Math.max(1.5, 2.55 - level * 0.07),
        telegraph: 0,
        phase: rand(0, Math.PI * 2),
        lifeTimer: isDread ? 26 : 19,
        flash: 0,
        spin: 0,
      });
      return;
    }

    // Viper Attack Rocket with warning indicator
    spawnWarnings.push({
      x,
      timer: 0.9,
      maxTimer: 0.9,
      type: 'rocket',
      speedScale: timeSpd,
    });
    sound.playWarning();
  }

  function materializeRocket(x, speedScale) {
    const hp = 3 + Math.floor(Math.max(0, level - 3) * 0.55);
    enemies.push({
      type: 'rocket',
      x,
      y: -42,
      vx: 0,
      vy: (175 + level * 11) * Math.min(1.55, 0.85 + speedScale * 0.25),
      r: 20,
      hp,
      maxHp: hp,
      points: 150,
      fireTimer: rand(0.45, 0.8),
      fireInterval: Math.max(0.85, 1.45 - level * 0.05),
      telegraph: 0,
      phase: rand(0, Math.PI * 2),
      flash: 0,
    });
  }

  // Power-ups (shuffled bag guarantees variety!)
  function nextPowerupType() {
    if (powerupBag.length === 0) {
      powerupBag = ['triple', 'stealth', 'bomb', 'rapid'];
      if (lives < MAX_LIVES) powerupBag.push('repair');
      for (let i = powerupBag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [powerupBag[i], powerupBag[j]] = [powerupBag[j], powerupBag[i]];
      }
    }
    return powerupBag.pop();
  }

  function spawnPowerup(xOverride, yOverride, typeOverride) {
    const type = typeOverride || nextPowerupType();
    const x = xOverride !== undefined ? clamp(xOverride, 36, width - 36) : rand(42, Math.max(46, width - 42));
    const y = yOverride !== undefined ? yOverride : -28;
    powerups.push({
      type,
      x,
      baseX: x,
      y,
      r: 20,
      vy: rand(78, 102) * (0.9 + (getTimeSpeedMultiplier() - 1) * 0.25),
      phase: rand(0, Math.PI * 2),
      life: 14,
    });
  }

  // Particle & FX helpers
  function burst(x, y, color, count, speedMin, speedMax, sizeMin, sizeMax, lifeMin, lifeMax) {
    const mult = reducedMotion ? 0.55 : 1;
    const total = Math.max(3, Math.round(count * mult));
    for (let i = 0; i < total; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = rand(speedMin, speedMax);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: rand(sizeMin, sizeMax),
        color,
        life: rand(lifeMin, lifeMax),
        maxLife: lifeMax,
        glow: Math.random() < 0.55,
      });
    }
  }

  function addFloatingText(x, y, text, color = '#ffffff', size = 16) {
    floatingTexts.push({
      x: clamp(x, 48, width - 48),
      y,
      text,
      color,
      size,
      life: 1.0,
      maxLife: 1.0,
      vy: -56,
    });
  }

  function triggerShake(intensity, duration) {
    if (reducedMotion) return;
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTime = Math.max(shakeTime, duration);
  }

  function triggerFlash(color, alpha) {
    if (reducedMotion) {
      flashAlpha = Math.max(flashAlpha, alpha * 0.25);
    } else {
      flashAlpha = Math.max(flashAlpha, alpha);
    }
    flashColor = color;
  }

  function showWaveBanner(title, sub, isDanger = false, duration = 2.6) {
    waveBannerTitle.textContent = title;
    waveBannerSub.textContent = sub;
    waveBanner.classList.toggle('danger', isDanger);
    waveBanner.classList.add('visible');
    bannerTimer = duration;
    announce(`${title}. ${sub}`);
  }

  // Score & Leveling
  function addScore(rawPoints, x, y, showPopup = true, color = '#fff2c2') {
    const multiplier = Math.min(5, Math.max(1, Math.floor(comboCount / 3) + 1));
    const gained = rawPoints * multiplier;
    score += gained;
    if (showPopup && x !== undefined) {
      const label = multiplier > 1 ? `+${gained} x${multiplier}` : `+${gained}`;
      addFloatingText(x, y, label, multiplier >= 3 ? '#44e5ff' : color, multiplier >= 3 ? 18 : 15);
    }
    if (score > bestScore) {
      bestScore = score;
    }
    checkLevelUp();
    return gained;
  }

  function registerKillCombo() {
    comboCount += 1;
    comboTimer = 2.75;
  }

  function checkLevelUp() {
    while (score >= levelThreshold(level)) {
      level += 1;
      const newRate = getBaseFireRate();
      if (newRate > maxRateSeen) maxRateSeen = newRate;
      sound.playLevelUp();
      triggerFlash('#44e5ff', 0.16);
      shockwaves.push({
        x: player.x,
        y: player.y,
        r: 18,
        maxR: Math.min(width, height) * 0.42,
        color: '#44e5ff',
        alpha: 0.55,
        width: 4,
      });

      if (level === 3) {
        showWaveBanner('LEVEL 3 — DANGER!', 'HOSTILE SATELLITES INBOUND · FIRE RATE UP', true, 3.2);
        enemySpawnTimer = 1.4;
      } else if (level === 4) {
        showWaveBanner('LEVEL 4 — ROCKET SQUAD!', 'ATTACK ROCKETS LOCKING ON · FIRE RATE UP', true, 3.0);
        enemySpawnTimer = 1.2;
      } else if (level === 6) {
        showWaveBanner('LEVEL 6 — DREAD SAT!', 'HEAVY SATELLITE DETECTED · MAX BONUS DROP', true, 3.0);
        enemySpawnTimer = 1.0;
      } else {
        showWaveBanner(`LEVEL ${level}`, `FIRE RATE UP → ${newRate.toFixed(1)}/s`, false, 2.2);
      }
    }
  }

  // Player shooting
  function firePlayerWeapons() {
    const isTriple = player.tripleTimer > 0;
    const isRapid = player.rapidTimer > 0;
    const bulletSpeed = (isRapid ? 840 : 720) + Math.min(200, level * 16);
    const dmg = 1;
    const color = isRapid ? '#4dffb8' : level >= 5 ? '#ffe169' : level >= 3 ? '#76f7ff' : '#44e5ff';

    if (isTriple) {
      const angles = [-0.21, 0, 0.21];
      angles.forEach((ang, idx) => {
        playerBullets.push({
          x: player.x + (idx - 1) * 10,
          y: player.y - player.r + 4,
          vx: Math.sin(ang) * bulletSpeed,
          vy: -Math.cos(ang) * bulletSpeed,
          r: 5,
          dmg,
          color: idx === 1 ? color : '#7cf3ff',
        });
      });
    } else {
      playerBullets.push({
        x: player.x,
        y: player.y - player.r - 2,
        vx: 0,
        vy: -bulletSpeed,
        r: level >= 4 ? 5.5 : 4.5,
        dmg,
        color,
      });
    }

    player.recoil = 5;
    sound.playShoot(isTriple, isRapid);
  }

  // Power-up activation
  function collectPowerup(pu) {
    const meta = POWERUP_META[pu.type];
    sound.playPowerup(pu.type);

    if (pu.type === 'triple') {
      player.tripleTimer = Math.min(meta.max, player.tripleTimer + meta.duration);
      addFloatingText(pu.x, pu.y, 'TRIPLE FIRE!', meta.color, 20);
      burst(pu.x, pu.y, meta.color, 18, 70, 220, 2, 5, 0.25, 0.55);
      announce('Triple Fire power-up collected');
    } else if (pu.type === 'stealth') {
      player.stealthTimer = Math.min(meta.max, player.stealthTimer + meta.duration);
      addFloatingText(pu.x, pu.y, 'STEALTH SHIELD!', meta.color, 20);
      burst(pu.x, pu.y, meta.color, 22, 80, 240, 2, 5, 0.3, 0.6);
      announce('Stealth invincible mode activated');
    } else if (pu.type === 'rapid') {
      player.rapidTimer = Math.min(meta.max, player.rapidTimer + meta.duration);
      addFloatingText(pu.x, pu.y, 'OVERDRIVE RATE+!', meta.color, 20);
      burst(pu.x, pu.y, meta.color, 18, 80, 230, 2, 5, 0.25, 0.55);
      announce('Overdrive fire rate boost activated');
    } else if (pu.type === 'repair') {
      if (lives < MAX_LIVES) {
        lives += 1;
        updateLivesUI();
        addFloatingText(pu.x, pu.y, '+1 HULL LIFE!', meta.color, 20);
        announce(`Hull repaired. ${lives} lives remaining`);
      } else {
        const gained = addScore(250, pu.x, pu.y, false);
        addFloatingText(pu.x, pu.y, `FULL HULL +${gained}!`, '#ffe08a', 19);
      }
      burst(pu.x, pu.y, meta.color, 18, 70, 210, 2, 4.5, 0.25, 0.55);
    } else if (pu.type === 'bomb') {
      activateBombClear(pu.x, pu.y);
    }
  }

  function activateBombClear(x, y) {
    const cleared = asteroids.length + enemies.length + enemyBullets.length + spawnWarnings.length;
    let totalPts = 0;

    asteroids.forEach((a) => {
      totalPts += a.points;
      asteroidsDestroyed += 1;
      burst(a.x, a.y, a.palette.light, 10, 60, 240, 2, 5.5, 0.28, 0.62);
    });
    enemies.forEach((e) => {
      totalPts += e.points;
      enemiesDestroyed += 1;
      burst(e.x, e.y, '#ff7b89', 22, 80, 300, 2.5, 6, 0.35, 0.72);
    });

    asteroids = [];
    enemies = [];
    enemyBullets = [];
    spawnWarnings = [];

    const bonusScore = Math.max(150, totalPts);
    const gainedScore = addScore(bonusScore, x, y, false);

    shockwaves.push({
      x,
      y,
      r: 20,
      maxR: Math.hypot(width, height),
      color: '#ffba42',
      alpha: 0.95,
      width: 10,
    });
    shockwaves.push({
      x,
      y,
      r: 10,
      maxR: Math.hypot(width, height) * 0.85,
      color: '#44e5ff',
      alpha: 0.7,
      width: 5,
    });

    triggerFlash('#ffe2a8', 0.48);
    triggerShake(16, 0.42);
    hitstopTimer = reducedMotion ? 0 : 0.055;
    addFloatingText(width / 2, height * 0.42, `BOMB CLEAR! x${cleared} (+${gainedScore})`, '#ffcf6b', 26);
    announce(`Bomb Clear! Cleared ${cleared} hazards`);
  }

  // Damage handling
  function damagePlayer() {
    if (player.stealthTimer > 0 || player.invulnTimer > 0 || mode !== 'playing') return;

    lives -= 1;
    comboCount = 0;
    comboTimer = 0;
    player.invulnTimer = 2.0;
    updateLivesUI();
    sound.playPlayerHit();
    triggerShake(14, 0.35);
    triggerFlash('#ff4b62', 0.35);
    burst(player.x, player.y, '#ff7b89', 28, 90, 310, 2, 6, 0.3, 0.7);
    burst(player.x, player.y, '#44e5ff', 14, 70, 220, 2, 4, 0.2, 0.5);

    if (lives <= 0) {
      endGame();
    } else {
      addFloatingText(player.x, player.y - 36, 'HULL HIT!', '#ff8594', 20);
      announce(`Hull hit! ${lives} ${lives === 1 ? 'life' : 'lives'} remaining`);
    }
  }

  // Split large asteroid on destruction
  function destroyAsteroid(a, index, fromShield = false) {
    asteroids.splice(index, 1);
    asteroidsDestroyed += 1;
    registerKillCombo();
    const pts = fromShield ? Math.round(a.points * 0.6) : a.points;
    addScore(pts, a.x, a.y);
    sound.playAsteroidBreak(a.tier);
    burst(a.x, a.y, a.palette.light, a.tier === 3 ? 22 : a.tier === 2 ? 15 : 10, 50, 220, 2, a.tier === 3 ? 6 : 4.2, 0.25, 0.65);
    burst(a.x, a.y, a.palette.rim, 6, 30, 140, 1.5, 3, 0.2, 0.45);
    if (a.tier === 3) {
      triggerShake(6, 0.16);
      // Split into two unique smaller rocks!
      if (!fromShield && asteroids.length < 24) {
        const s1 = createAsteroid(2, a.x - 16, a.y, -rand(48, 88), Math.max(70, a.vy * 0.92));
        const s2 = createAsteroid(1, a.x + 16, a.y, rand(48, 88), Math.max(85, a.vy * 1.08));
        asteroids.push(s1, s2);
      }
      // Small chance to drop a bonus power-up
      if (Math.random() < 0.22 && powerups.length < 3) {
        spawnPowerup(a.x, a.y);
      }
    } else if (a.tier === 2 && Math.random() < 0.08 && powerups.length < 3) {
      spawnPowerup(a.x, a.y);
    }
  }

  function destroyEnemy(e, index) {
    enemies.splice(index, 1);
    enemiesDestroyed += 1;
    registerKillCombo();
    addScore(e.points, e.x, e.y, true, '#ffcf6b');
    sound.playEnemyBreak();
    triggerShake(e.type === 'dreadsat' ? 12 : 8, 0.24);
    burst(e.x, e.y, '#ff6a7b', e.type === 'dreadsat' ? 38 : 24, 70, 290, 2.5, 6.5, 0.3, 0.78);
    burst(e.x, e.y, '#ffba42', 16, 40, 210, 2, 5, 0.22, 0.55);
    shockwaves.push({
      x: e.x,
      y: e.y,
      r: 10,
      maxR: e.type === 'dreadsat' ? 140 : 90,
      color: '#ff7b89',
      alpha: 0.75,
      width: 4,
    });
    if (e.type === 'dreadsat') {
      hitstopTimer = reducedMotion ? 0 : 0.04;
      spawnPowerup(e.x, e.y, Math.random() < 0.45 ? 'bomb' : 'triple');
    } else if (Math.random() < 0.34 && powerups.length < 3) {
      spawnPowerup(e.x, e.y);
    }
  }

  // Lifecycle controls
  function resetRun() {
    score = 0;
    level = 1;
    elapsedTime = 0;
    lives = START_LIVES;
    maxSpeedSeen = 1.0;
    maxRateSeen = getBaseFireRate();
    asteroidsDestroyed = 0;
    enemiesDestroyed = 0;
    comboCount = 0;
    comboTimer = 0;
    shakeTime = 0;
    shakeIntensity = 0;
    flashAlpha = 0;
    hitstopTimer = 0;
    asteroidSpawnTimer = 0.65;
    enemySpawnTimer = 3.0;
    powerupSpawnTimer = 7.0;
    powerupBag = [];
    asteroids = [];
    enemies = [];
    playerBullets = [];
    enemyBullets = [];
    powerups = [];
    particles = [];
    shockwaves = [];
    floatingTexts = [];
    spawnWarnings = [];
    player = createPlayer();
    updateLivesUI();
    updateAutoFireUI();
    updateHUD(true);
    powerupTray.innerHTML = '';
    waveBanner.classList.remove('visible');
    bannerTimer = 0;
  }

  function startGame() {
    sound.unlock();
    resetRun();
    mode = 'playing';
    startOverlay.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    hud.hidden = false;
    touchHint.classList.add('visible');
    setTimeout(() => touchHint.classList.remove('visible'), 4200);
    showWaveBanner('MISSION START', 'DODGE · BLAST · COLLECT POWER-UPS', false, 1.9);
  }

  function pauseGame() {
    if (mode !== 'playing') return;
    mode = 'paused';
    pauseLevel.textContent = String(level);
    pauseScore.textContent = score.toLocaleString();
    pauseOverlay.hidden = false;
    btnPause.setAttribute('aria-pressed', 'true');
    btnPause.setAttribute('aria-label', 'Resume game');
    btnResume.focus();
  }

  function resumeGame() {
    if (mode !== 'paused') return;
    mode = 'playing';
    pauseOverlay.hidden = true;
    btnPause.setAttribute('aria-pressed', 'false');
    btnPause.setAttribute('aria-label', 'Pause game');
    lastFrameTime = performance.now();
  }

  function returnToMenu() {
    mode = 'menu';
    hud.hidden = true;
    pauseOverlay.hidden = true;
    gameOverOverlay.hidden = true;
    startOverlay.hidden = false;
    btnPause.setAttribute('aria-pressed', 'false');
    refreshStartBest();
    btnStart.focus();
  }

  function endGame() {
    mode = 'gameover';
    sound.playGameOver();
    const prevBest = getBestScore();
    const isRecord = score > prevBest && score > 0;
    if (score > prevBest) {
      bestScore = score;
      saveBestScore(bestScore);
    }
    newRecordBadge.hidden = !isRecord;
    finalScore.textContent = score.toLocaleString();
    finalBest.textContent = bestScore.toLocaleString();
    finalLevel.textContent = String(level);
    finalAsteroids.textContent = String(asteroidsDestroyed);
    finalEnemies.textContent = String(enemiesDestroyed);
    finalSpeed.textContent = `${maxSpeedSeen.toFixed(1)}x`;
    finalRate.textContent = `${maxRateSeen.toFixed(1)}/s`;
    hud.hidden = true;
    gameOverOverlay.hidden = false;
    announce(`Game over. Final score ${score}, level ${level}.`);
    btnRestart.focus();
  }

  function refreshStartBest() {
    if (bestScore > 0) {
      startBestPill.hidden = false;
      startBestScore.textContent = bestScore.toLocaleString();
    } else {
      startBestPill.hidden = true;
    }
  }

  function updateLivesUI() {
    hudLives.innerHTML = '';
    for (let i = 0; i < MAX_LIVES; i++) {
      if (i >= START_LIVES && i >= lives) continue;
      const pip = document.createElement('span');
      pip.className = `life-pip${i < lives ? '' : ' lost'}`;
      pip.setAttribute('aria-hidden', 'true');
      pip.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
      hudLives.appendChild(pip);
    }
    hudLives.setAttribute('aria-label', `Hull integrity: ${lives} ${lives === 1 ? 'life' : 'lives'} remaining`);
  }

  function updateAutoFireUI() {
    btnAutoFire.setAttribute('aria-pressed', String(autoFire));
  }

  function updateMuteUI() {
    btnMute.setAttribute('aria-pressed', String(sound.muted));
    btnMute.setAttribute('aria-label', sound.muted ? 'Unmute sound effects' : 'Mute sound effects');
  }

  function updateHUD(force = false) {
    const now = performance.now();
    if (!force && now - lastHudTick < 65) return;
    lastHudTick = now;

    hudScore.textContent = score.toLocaleString();
    hudBest.textContent = bestScore.toLocaleString();
    hudLevel.textContent = `LVL ${level}`;

    const start = levelStartScore(level);
    const next = levelThreshold(level);
    const pct = clamp(((score - start) / Math.max(1, next - start)) * 100, 0, 100);
    levelProgressFill.style.width = `${pct.toFixed(1)}%`;
    levelProgressBar.setAttribute('aria-valuenow', String(Math.round(pct)));

    const spd = getTimeSpeedMultiplier();
    const rate = getActiveFireRate();
    if (spd > maxSpeedSeen) maxSpeedSeen = spd;
    if (rate > maxRateSeen) maxRateSeen = rate;

    hudSpeed.textContent = `${spd.toFixed(1)}x`;
    hudRate.textContent = `${rate.toFixed(1)}/s`;

    const mult = Math.min(5, Math.max(1, Math.floor(comboCount / 3) + 1));
    if (mult > 1 && comboTimer > 0) {
      comboChip.hidden = false;
      hudCombo.textContent = `x${mult}`;
    } else {
      comboChip.hidden = true;
    }

    // Active power-up pills
    const active = [];
    if (player.tripleTimer > 0) active.push({ key: 'triple', t: player.tripleTimer });
    if (player.stealthTimer > 0) active.push({ key: 'stealth', t: player.stealthTimer });
    if (player.rapidTimer > 0) active.push({ key: 'rapid', t: player.rapidTimer });

    if (active.length === 0) {
      if (powerupTray.childElementCount > 0) powerupTray.innerHTML = '';
    } else {
      powerupTray.innerHTML = active
        .map(({ key, t }) => {
          const meta = POWERUP_META[key];
          const fill = clamp((t / meta.duration) * 100, 0, 100);
          return `
            <div class="pu-pill" style="--pu-color:${meta.color}">
              <span class="pu-pill-icon" aria-hidden="true">${meta.icon}</span>
              <div class="pu-pill-body">
                <div class="pu-pill-head">
                  <span>${meta.short}</span>
                  <span class="pu-pill-time">${t.toFixed(1)}s</span>
                </div>
                <div class="pu-pill-bar"><span style="width:${fill.toFixed(0)}%"></span></div>
              </div>
            </div>`;
        })
        .join('');
    }
  }

  // Update simulation
  function updateBackdrop(dt) {
    const warpBoost = mode === 'playing' ? getTimeSpeedMultiplier() * 1.15 : 0.65;
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.speed * warpBoost * dt;
      s.twinkle += dt * (1.8 + (i % 5) * 0.4);
      if (s.y > height + 4) {
        s.y = -4;
        s.x = Math.random() * width;
      }
    }

    for (const n of nebulae) {
      n.y += n.speed * (mode === 'playing' ? 1 : 0.5) * dt;
      if (n.y - n.r > height) {
        n.y = -n.r;
        n.x = rand(width * 0.15, width * 0.85);
      }
    }

    starShootTimer -= dt;
    if (starShootTimer <= 0 && !reducedMotion) {
      starShootTimer = rand(3.5, 8.5);
      shootingStars.push({
        x: rand(width * 0.1, width * 0.9),
        y: -10,
        vx: rand(-260, -140) * (Math.random() < 0.5 ? -1 : 1),
        vy: rand(260, 420),
        life: 0.75,
        maxLife: 0.75,
      });
    }

    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= dt;
      if (st.life <= 0) shootingStars.splice(i, 1);
    }

    // Gentle showcase asteroids on menu screen
    if (mode === 'menu') {
      asteroidSpawnTimer -= dt;
      if (asteroidSpawnTimer <= 0 && asteroids.length < 7) {
        asteroidSpawnTimer = rand(1.1, 2.1);
        const demo = createAsteroid(undefined, undefined, undefined, rand(-24, 24), rand(42, 78));
        asteroids.push(demo);
      }
      for (let i = asteroids.length - 1; i >= 0; i--) {
        const a = asteroids[i];
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.angle += a.spin * dt * 0.6;
        if (a.y - a.r > height + 40) asteroids.splice(i, 1);
      }
    }
  }

  function updateGame(dt) {
    if (hitstopTimer > 0) {
      hitstopTimer -= dt;
      return;
    }

    elapsedTime += dt;
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) waveBanner.classList.remove('visible');
    }
    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) comboCount = 0;
    }
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeIntensity = 0;
    }
    if (flashAlpha > 0) {
      flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
    }

    // Player timers
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.tripleTimer > 0) player.tripleTimer = Math.max(0, player.tripleTimer - dt);
    if (player.stealthTimer > 0) player.stealthTimer = Math.max(0, player.stealthTimer - dt);
    if (player.rapidTimer > 0) player.rapidTimer = Math.max(0, player.rapidTimer - dt);
    if (player.recoil > 0) player.recoil = Math.max(0, player.recoil - dt * 28);
    player.thrusterPhase += dt * 24;

    // Player movement — scales faster over time along with asteroids!
    const baseSpeed = Math.min(540, Math.max(360, width * 0.42));
    const playerMoveSpeed = baseSpeed * getPlayerSpeedMultiplier();

    let ix = 0;
    let iy = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) ix -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) ix += 1;
    if (keys['ArrowUp'] || keys['KeyW']) iy -= 1;
    if (keys['ArrowDown'] || keys['KeyS']) iy += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      player.vx = (ix / len) * playerMoveSpeed;
      player.x += player.vx * dt;
      player.y += (iy / len) * playerMoveSpeed * 0.72 * dt;
    } else if (pointerActive) {
      const dx = pointerTargetX - player.x;
      const dy = pointerTargetY - player.y;
      const followRate = 14 + getPlayerSpeedMultiplier() * 4;
      player.vx = dx * followRate;
      player.x += dx * Math.min(1, dt * followRate);
      player.y += dy * Math.min(1, dt * followRate);
    } else {
      player.vx *= Math.pow(0.001, dt);
    }

    const minY = height * 0.48;
    const maxY = height - Math.max(46, height * 0.065);
    player.x = clamp(player.x, player.r + 12, width - player.r - 12);
    player.y = clamp(player.y, minY, maxY);
    const targetTilt = clamp(player.vx / 480, -0.34, 0.34);
    player.tilt += (targetTilt - player.tilt) * Math.min(1, dt * 12);

    // Firing (auto-fire ON by default or hold Space/Click)
    const manualFire = Boolean(keys['Space'] || (pointerActive && !pointerWasMouse) || pointerActive);
    player.fireCooldown -= dt;
    if ((autoFire || manualFire) && player.fireCooldown <= 0) {
      firePlayerWeapons();
      player.fireCooldown = 1 / getActiveFireRate();
    }

    // Spawners
    const timeSpd = getTimeSpeedMultiplier();
    asteroidSpawnTimer -= dt;
    if (asteroidSpawnTimer <= 0) {
      spawnAsteroidWave();
      const baseInterval = Math.max(0.46, 1.38 - (level - 1) * 0.08 - (timeSpd - 1) * 0.28);
      asteroidSpawnTimer = baseInterval * rand(0.76, 1.18);
    }

    if (level >= 3) {
      enemySpawnTimer -= dt;
      const maxEnemies = Math.min(5, 1 + Math.floor((level - 1) / 2));
      if (enemySpawnTimer <= 0 && enemies.length + spawnWarnings.length < maxEnemies) {
        spawnEnemy();
        enemySpawnTimer = Math.max(2.1, 5.2 - (level - 3) * 0.38) * rand(0.85, 1.15);
      }
    }

    powerupSpawnTimer -= dt;
    if (powerupSpawnTimer <= 0) {
      if (powerups.length < 3) {
        spawnPowerup();
      }
      powerupSpawnTimer = rand(8.5, 12.5);
    }

    // Spawn warnings (rockets incoming)
    for (let i = spawnWarnings.length - 1; i >= 0; i--) {
      const w = spawnWarnings[i];
      w.timer -= dt;
      if (w.timer <= 0) {
        spawnWarnings.splice(i, 1);
        materializeRocket(w.x, w.speedScale);
      }
    }

    // Player bullets
    for (let i = playerBullets.length - 1; i >= 0; i--) {
      const b = playerBullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y < -20 || b.x < -20 || b.x > width + 20) {
        playerBullets.splice(i, 1);
      }
    }

    // Asteroids update & collisions
    for (let i = asteroids.length - 1; i >= 0; i--) {
      const a = asteroids[i];
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.angle += a.spin * dt;
      if (a.flash > 0) a.flash = Math.max(0, a.flash - dt * 6);

      // Gentle bounce off side walls
      if (a.x < a.r + 6) {
        a.x = a.r + 6;
        a.vx = Math.abs(a.vx);
      } else if (a.x > width - a.r - 6) {
        a.x = width - a.r - 6;
        a.vx = -Math.abs(a.vx);
      }

      if (a.y - a.r > height + 50) {
        asteroids.splice(i, 1);
        continue;
      }

      // Bullet hits
      let destroyed = false;
      for (let j = playerBullets.length - 1; j >= 0; j--) {
        const b = playerBullets[j];
        const hitR = a.r * 0.9 + b.r;
        if (Math.hypot(a.x - b.x, a.y - b.y) <= hitR) {
          playerBullets.splice(j, 1);
          a.hp -= b.dmg;
          a.flash = 1;
          burst(b.x, b.y, a.palette.rim, 5, 45, 145, 1.5, 3, 0.14, 0.3);
          if (a.hp <= 0) {
            destroyAsteroid(a, i);
            destroyed = true;
            break;
          } else {
            sound.playRockHit();
          }
        }
      }
      if (destroyed) continue;

      // Player collision
      const playerDist = Math.hypot(a.x - player.x, a.y - player.y);
      if (playerDist < a.r * 0.8 + player.r * 0.78) {
        if (player.stealthTimer > 0) {
          sound.playShieldDeflect();
          destroyAsteroid(a, i, true);
        } else {
          destroyAsteroid(a, i, true);
          damagePlayer();
        }
      }
    }

    // Villain satellites & rockets
    for (let i = enemies.length - 1; i >= 0; i--) {
      const e = enemies[i];
      e.phase += dt * 2.4;
      if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 6);

      if (e.type === 'satellite' || e.type === 'dreadsat') {
        e.lifeTimer -= dt;
        e.spin += dt * (e.type === 'dreadsat' ? 0.9 : 0.4);
        if (e.y < e.targetY) {
          e.y = Math.min(e.targetY, e.y + e.vy * dt);
        } else if (e.lifeTimer <= 0) {
          e.y -= 90 * dt;
          if (e.y < -80) {
            enemies.splice(i, 1);
            continue;
          }
        } else {
          e.x += e.vx * dt;
          e.y = e.targetY + Math.sin(e.phase) * 14;
          if (e.x < e.r + 22) {
            e.x = e.r + 22;
            e.vx = Math.abs(e.vx);
          } else if (e.x > width - e.r - 22) {
            e.x = width - e.r - 22;
            e.vx = -Math.abs(e.vx);
          }
        }

        // Fire aimed plasma bolts with visible telegraph
        if (e.y >= e.targetY - 12 && e.lifeTimer > 0) {
          e.fireTimer -= dt;
          e.telegraph = e.fireTimer < 0.55 ? 1 - e.fireTimer / 0.55 : 0;
          if (e.fireTimer <= 0) {
            e.fireTimer = e.fireInterval;
            e.telegraph = 0;
            const aim = Math.atan2(player.y - e.y, player.x - e.x);
            const boltSpd = (e.type === 'dreadsat' ? 230 : 255) + Math.min(115, level * 12);
            if (e.type === 'dreadsat') {
              [-0.28, 0, 0.28].forEach((offset) => {
                enemyBullets.push({
                  x: e.x,
                  y: e.y + 12,
                  vx: Math.cos(aim + offset) * boltSpd,
                  vy: Math.sin(aim + offset) * boltSpd,
                  r: 7,
                  color: '#ff4f73',
                  kind: 'orb',
                });
              });
            } else {
              enemyBullets.push({
                x: e.x,
                y: e.y + 14,
                vx: Math.cos(aim) * boltSpd,
                vy: Math.sin(aim) * boltSpd,
                r: 6.5,
                color: '#ff5268',
                kind: 'orb',
              });
            }
            sound.playEnemyShoot();
          }
        }
      } else {
        // Attack Rocket: drifts slightly toward player & fires red nose-missiles while diving
        const steer = clamp(player.x - e.x, -120, 120);
        e.vx += (steer - e.vx) * Math.min(1, dt * 1.8);
        e.x = clamp(e.x + e.vx * dt * 0.65, e.r + 12, width - e.r - 12);
        e.y += e.vy * dt;

        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && e.y > 20 && e.y < player.y - 90) {
          e.fireTimer = e.fireInterval;
          enemyBullets.push({
            x: e.x,
            y: e.y + e.r + 4,
            vx: (player.x - e.x) * 0.28,
            vy: Math.max(320, e.vy * 1.55),
            r: 5.5,
            color: '#ff9042',
            kind: 'missile',
          });
          sound.playEnemyShoot();
        }

        if (e.y - e.r > height + 50) {
          enemies.splice(i, 1);
          continue;
        }
      }

      // Bullet hits on enemy
      let killed = false;
      for (let j = playerBullets.length - 1; j >= 0; j--) {
        const b = playerBullets[j];
        if (Math.hypot(e.x - b.x, e.y - b.y) <= e.r + b.r) {
          playerBullets.splice(j, 1);
          e.hp -= b.dmg;
          e.flash = 1;
          burst(b.x, b.y, '#ffba42', 5, 45, 145, 1.5, 3, 0.12, 0.28);
          if (e.hp <= 0) {
            destroyEnemy(e, i);
            killed = true;
            break;
          } else {
            sound.playRockHit();
          }
        }
      }
      if (killed) continue;

      // Enemy collides with player
      if (Math.hypot(e.x - player.x, e.y - player.y) < e.r * 0.8 + player.r * 0.8) {
        if (player.stealthTimer > 0) {
          sound.playShieldDeflect();
          destroyEnemy(e, i);
        } else {
          destroyEnemy(e, i);
          damagePlayer();
        }
      }
    }

    // Enemy bullets
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
      const eb = enemyBullets[i];
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      if (eb.y > height + 30 || eb.y < -30 || eb.x < -30 || eb.x > width + 30) {
        enemyBullets.splice(i, 1);
        continue;
      }
      if (Math.hypot(eb.x - player.x, eb.y - player.y) <= eb.r + player.r * 0.72) {
        enemyBullets.splice(i, 1);
        if (player.stealthTimer > 0) {
          sound.playShieldDeflect();
          burst(eb.x, eb.y, '#b67cff', 8, 50, 150, 1.5, 3.5, 0.16, 0.32);
        } else {
          damagePlayer();
        }
      }
    }

    // Falling power-ups
    for (let i = powerups.length - 1; i >= 0; i--) {
      const pu = powerups[i];
      pu.phase += dt * 3.2;
      pu.y += pu.vy * dt;
      pu.x = clamp(pu.baseX + Math.sin(pu.phase) * 24, 30, width - 30);
      pu.life -= dt;
      if (pu.y - pu.r > height + 40 || pu.life <= 0) {
        powerups.splice(i, 1);
        continue;
      }
      if (Math.hypot(pu.x - player.x, pu.y - player.y) <= pu.r + player.r + 8) {
        powerups.splice(i, 1);
        collectPowerup(pu);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(0.18, dt);
      p.vy *= Math.pow(0.18, dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += (sw.maxR - sw.r) * Math.min(1, dt * 6.5) + dt * 240;
      sw.alpha -= dt * 1.45;
      if (sw.alpha <= 0 || sw.r >= sw.maxR) shockwaves.splice(i, 1);
    }

    // Floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    updateHUD();
  }

  // Rendering
  function drawBackdrop() {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#040716');
    bgGrad.addColorStop(0.55, '#070e24');
    bgGrad.addColorStop(1, '#040612');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cosmic nebulae
    for (const n of nebulae) {
      const g = ctx.createRadialGradient(n.x, n.y, 10, n.x, n.y, n.r);
      g.addColorStop(0, n.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stars
    for (const s of stars) {
      const tw = 0.72 + Math.sin(s.twinkle) * 0.28;
      ctx.globalAlpha = s.alpha * tw;
      ctx.fillStyle = s.tint;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Shooting stars
    for (const st of shootingStars) {
      const a = st.life / st.maxLife;
      ctx.strokeStyle = `rgba(180, 238, 255, ${a * 0.75})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x - st.vx * 0.12, st.y - st.vy * 0.12);
      ctx.stroke();
    }
  }

  function drawAsteroid(a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.angle);

    // Polygon path
    ctx.beginPath();
    ctx.moveTo(a.vertices[0].x, a.vertices[0].y);
    for (let i = 1; i < a.vertices.length; i++) {
      ctx.lineTo(a.vertices[i].x, a.vertices[i].y);
    }
    ctx.closePath();

    if (a.flash > 0.2) {
      ctx.fillStyle = '#e8f6ff';
    } else {
      const grad = ctx.createRadialGradient(-a.r * 0.3, -a.r * 0.3, a.r * 0.1, 0, 0, a.r * 1.1);
      grad.addColorStop(0, a.palette.light);
      grad.addColorStop(0.55, a.palette.base);
      grad.addColorStop(1, a.palette.dark);
      ctx.fillStyle = grad;
    }
    ctx.fill();

    ctx.lineWidth = 1.6;
    ctx.strokeStyle = a.flash > 0.2 ? '#ffffff' : a.palette.rim;
    ctx.globalAlpha = 0.88;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Inner ridge shading line
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(a.ridge.x1, a.ridge.y1);
    ctx.lineTo(a.ridge.x2, a.ridge.y2);
    ctx.stroke();

    // Craters
    for (const c of a.craters) {
      ctx.fillStyle = a.palette.crater;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(c.x + c.r * 0.15, c.y + c.r * 0.15, c.r * 0.82, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
    }

    // Cracks when damaged
    if (a.hp < a.maxHp) {
      ctx.strokeStyle = 'rgba(255, 224, 150, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-a.r * 0.35, -a.r * 0.1);
      ctx.lineTo(0, a.r * 0.08);
      ctx.lineTo(a.r * 0.32, -a.r * 0.24);
      if (a.hp <= a.maxHp * 0.5) {
        ctx.moveTo(0, a.r * 0.08);
        ctx.lineTo(a.r * 0.18, a.r * 0.42);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.type === 'satellite' || e.type === 'dreadsat') {
      const isDread = e.type === 'dreadsat';
      const wingSpan = isDread ? 48 : 34;
      const wingH = isDread ? 16 : 12;

      // Telegraph laser charge ring
      if (e.telegraph > 0.05) {
        ctx.strokeStyle = `rgba(255, 82, 108, ${0.35 + e.telegraph * 0.6})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 8, (isDread ? 24 : 18) * (1.5 - e.telegraph * 0.6), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Solar wings
      ctx.fillStyle = e.flash > 0.2 ? '#fff4f5' : '#1b355c';
      ctx.strokeStyle = '#ff5b6e';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-wingSpan - 12, -wingH / 2, wingSpan, wingH);
      ctx.strokeRect(-wingSpan - 12, -wingH / 2, wingSpan, wingH);
      ctx.fillRect(12, -wingH / 2, wingSpan, wingH);
      ctx.strokeRect(12, -wingH / 2, wingSpan, wingH);

      // Solar grid lines
      ctx.strokeStyle = 'rgba(112, 224, 255, 0.4)';
      ctx.lineWidth = 1;
      for (let g = 1; g < 3; g++) {
        const lx = -12 - (wingSpan / 3) * g;
        const rx = 12 + (wingSpan / 3) * g;
        ctx.beginPath();
        ctx.moveTo(lx, -wingH / 2);
        ctx.lineTo(lx, wingH / 2);
        ctx.moveTo(rx, -wingH / 2);
        ctx.lineTo(rx, wingH / 2);
        ctx.stroke();
      }

      // Dish antenna
      ctx.strokeStyle = '#b4c2d9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -e.r * 0.55);
      ctx.lineTo(0, -e.r * 0.95);
      ctx.stroke();
      ctx.fillStyle = '#ff4d68';
      ctx.beginPath();
      ctx.arc(0, -e.r * 0.98, isDread ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Main armored hub
      ctx.save();
      if (isDread) ctx.rotate(e.spin);
      ctx.fillStyle = e.flash > 0.2 ? '#ffffff' : isDread ? '#3c2542' : '#2d3348';
      ctx.strokeStyle = isDread ? '#ffba42' : '#ff6a7b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (isDread) {
        for (let k = 0; k < 8; k++) {
          const ang = (k / 8) * Math.PI * 2;
          const rr = k % 2 === 0 ? 22 : 17;
          if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
      } else {
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const rr = 15.5;
          if (k === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
        }
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Glowing crimson core eye
      const eyeGlow = ctx.createRadialGradient(0, 2, 1, 0, 2, isDread ? 14 : 10);
      eyeGlow.addColorStop(0, '#fff0f3');
      eyeGlow.addColorStop(0.35, '#ff4764');
      eyeGlow.addColorStop(1, 'rgba(255, 71, 100, 0)');
      ctx.fillStyle = eyeGlow;
      ctx.beginPath();
      ctx.arc(0, 2, isDread ? 14 : 10, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Attack Rocket
      const flameH = 14 + Math.sin(performance.now() * 0.04) * 5;
      const fg = ctx.createLinearGradient(0, -16, 0, -16 - flameH);
      fg.addColorStop(0, '#fff3b0');
      fg.addColorStop(0.5, '#ff8b3d');
      fg.addColorStop(1, 'rgba(255, 62, 62, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-6, -16);
      ctx.lineTo(6, -16);
      ctx.lineTo(0, -16 - flameH);
      ctx.closePath();
      ctx.fill();

      // Stabilizer fins
      ctx.fillStyle = '#a8223d';
      ctx.beginPath();
      ctx.moveTo(-9, -6);
      ctx.lineTo(-19, -18);
      ctx.lineTo(-9, -15);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(9, -6);
      ctx.lineTo(19, -18);
      ctx.lineTo(9, -15);
      ctx.closePath();
      ctx.fill();

      // Fuselage
      ctx.fillStyle = e.flash > 0.2 ? '#ffffff' : '#dce4f2';
      ctx.strokeStyle = '#ff4f69';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.quadraticCurveTo(11, 10, 10, -15);
      ctx.lineTo(-10, -15);
      ctx.quadraticCurveTo(-11, 10, 0, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crimson warhead tip & cockpit strip
      ctx.fillStyle = '#ff4764';
      ctx.beginPath();
      ctx.moveTo(0, 24);
      ctx.lineTo(7, 8);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#20263b';
      ctx.beginPath();
      ctx.arc(0, -2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9852';
      ctx.beginPath();
      ctx.arc(0, -2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating HP bar when damaged
    if (e.hp < e.maxHp) {
      const bw = e.r * 1.9;
      const by = -e.r - 12;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(-bw / 2, by, bw, 4.5);
      ctx.fillStyle = '#ff5b6e';
      ctx.fillRect(-bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 4.5);
    }

    ctx.restore();
  }

  function drawPowerup(pu) {
    const meta = POWERUP_META[pu.type];
    const pulse = 1 + Math.sin(pu.phase * 1.6) * 0.08;

    ctx.save();
    ctx.translate(pu.x, pu.y);

    // Beacon halo
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, pu.r * 1.65 * pulse);
    halo.addColorStop(0, `${meta.color}66`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, pu.r * 1.65 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Hexagon capsule
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(10, 16, 38, 0.9)';
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const px = Math.cos(ang) * pu.r;
      const py = Math.sin(ang) * pu.r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp symbol
    ctx.fillStyle = meta.color;
    ctx.font = '700 14px "Orbitron", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meta.icon, 0, 1);

    ctx.restore();

    // Tiny readable label underneath
    ctx.save();
    ctx.font = '700 10px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#edf6ff';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.fillText(meta.short, pu.x, pu.y + pu.r + 12);
    ctx.restore();
  }

  function drawPlayer() {
    if (!player) return;
    // Blink briefly during normal hit invulnerability
    if (player.invulnTimer > 0 && player.stealthTimer <= 0 && Math.floor(player.invulnTimer * 14) % 2 === 0) {
      return;
    }

    ctx.save();
    ctx.translate(player.x, player.y + player.recoil * 0.45);
    ctx.rotate(player.tilt);

    const isStealth = player.stealthTimer > 0;
    if (isStealth) ctx.globalAlpha = 0.68;

    // Thruster flames
    const boost = 1 + (getPlayerSpeedMultiplier() - 1) * 0.5 + (player.rapidTimer > 0 ? 0.25 : 0);
    const flameLen = (16 + Math.sin(player.thrusterPhase) * 5) * boost;
    const drawFlame = (ox, w) => {
      const g = ctx.createLinearGradient(ox, 16, ox, 16 + flameLen);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, isStealth ? '#c89bff' : '#44e5ff');
      g.addColorStop(1, 'rgba(68, 140, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(ox - w, 15);
      ctx.lineTo(ox + w, 15);
      ctx.lineTo(ox, 16 + flameLen);
      ctx.closePath();
      ctx.fill();
    };
    drawFlame(-8, 4);
    drawFlame(8, 4);

    // Swept wings
    const wingGrad = ctx.createLinearGradient(0, -14, 0, 20);
    wingGrad.addColorStop(0, isStealth ? '#9e7eff' : '#469bff');
    wingGrad.addColorStop(1, '#182b5c');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = isStealth ? '#e5d4ff' : '#7ef4ff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(24, 14);
    ctx.lineTo(18, 20);
    ctx.lineTo(6, 13);
    ctx.lineTo(-6, 13);
    ctx.lineTo(-18, 20);
    ctx.lineTo(-24, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Wing cannon tips (glow brighter when triple fire active)
    if (player.tripleTimer > 0) {
      ctx.fillStyle = '#44e5ff';
      ctx.fillRect(-20, 4, 3.5, 10);
      ctx.fillRect(16.5, 4, 3.5, 10);
    }

    // Fuselage body
    const bodyGrad = ctx.createLinearGradient(0, -24, 0, 18);
    bodyGrad.addColorStop(0, '#f4fbff');
    bodyGrad.addColorStop(0.55, '#a8d5ff');
    bodyGrad.addColorStop(1, '#31548e');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.quadraticCurveTo(10, -6, 9, 14);
    ctx.lineTo(0, 19);
    ctx.lineTo(-9, 14);
    ctx.quadraticCurveTo(-10, -6, 0, -25);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d8f6ff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Cockpit canopy
    const glass = ctx.createLinearGradient(0, -12, 0, 5);
    glass.addColorStop(0, '#9bfbff');
    glass.addColorStop(1, '#18649e');
    ctx.fillStyle = glass;
    ctx.beginPath();
    ctx.ellipse(0, -4, 4.2, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Stealth / Invincible hexagonal shield aura
    if (isStealth) {
      ctx.globalAlpha = 1;
      const pulse = 0.85 + Math.sin(performance.now() * 0.012) * 0.15;
      const shieldR = 34 * pulse;
      const sg = ctx.createRadialGradient(0, 0, 12, 0, 0, shieldR + 8);
      sg.addColorStop(0, 'rgba(182, 124, 255, 0.06)');
      sg.addColorStop(0.8, 'rgba(182, 124, 255, 0.34)');
      sg.addColorStop(1, 'rgba(68, 229, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 0, shieldR + 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(performance.now() * 0.002);
      ctx.strokeStyle = '#d5b2ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const px = Math.cos(ang) * shieldR;
        const py = Math.sin(ang) * shieldR;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawBullets() {
    // Player bolts
    for (const b of playerBullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const ang = Math.atan2(b.vy, b.vx) + Math.PI / 2;
      ctx.rotate(ang);
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.roundRect(-2.6, -12, 5.2, 18, 3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-1.2, -10, 2.4, 10, 2);
      ctx.fill();
      ctx.restore();
    }

    // Enemy bolts
    for (const eb of enemyBullets) {
      ctx.save();
      ctx.translate(eb.x, eb.y);
      ctx.shadowColor = eb.color;
      ctx.shadowBlur = 12;
      if (eb.kind === 'missile') {
        const ang = Math.atan2(eb.vy, eb.vx) - Math.PI / 2;
        ctx.rotate(ang);
        ctx.fillStyle = eb.color;
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(4.5, -5);
        ctx.lineTo(-4.5, -5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff5cc';
        ctx.fillRect(-1.8, -8, 3.6, 4);
      } else {
        ctx.fillStyle = eb.color;
        ctx.beginPath();
        ctx.arc(0, 0, eb.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff0f3';
        ctx.beginPath();
        ctx.arc(0, 0, eb.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawWarnings() {
    for (const w of spawnWarnings) {
      const pulse = 0.55 + Math.sin(performance.now() * 0.025) * 0.45;
      ctx.save();
      ctx.translate(w.x, Math.max(76, 56));
      ctx.strokeStyle = `rgba(255, 91, 110, ${pulse})`;
      ctx.fillStyle = `rgba(255, 91, 110, ${pulse * 0.22})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(14, 10);
      ctx.lineTo(-14, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff2f4';
      ctx.font = '800 13px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);

      // Subtle guide line down
      ctx.strokeStyle = `rgba(255, 91, 110, ${pulse * 0.22})`;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, height * 0.38);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    // Shockwaves
    for (const sw of shockwaves) {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = clamp(sw.alpha, 0, 1);
      ctx.lineWidth = sw.width;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.glow) {
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
      }
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + a * 0.6), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating score / status texts
    for (const ft of floatingTexts) {
      const a = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `700 ${ft.size}px "Chakra Petch", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 6;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    // Screen flash
    if (flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = flashColor;
      ctx.globalAlpha = flashAlpha;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  function render() {
    ctx.save();
    if (shakeTime > 0 && !reducedMotion) {
      const mag = shakeIntensity * (shakeTime / 0.35);
      ctx.translate(rand(-mag, mag), rand(-mag, mag));
    }

    drawBackdrop();
    for (const a of asteroids) drawAsteroid(a);
    for (const pu of powerups) drawPowerup(pu);
    for (const e of enemies) drawEnemy(e);
    drawBullets();
    drawWarnings();
    if (mode !== 'menu') drawPlayer();
    drawEffects();

    ctx.restore();
  }

  // Main animation loop
  let lastFrameTime = performance.now();
  function loop(now) {
    const rawDt = (now - lastFrameTime) / 1000;
    lastFrameTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    if (mode !== 'paused') {
      updateBackdrop(dt);
    }
    if (mode === 'playing') {
      updateGame(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      if (mode === 'playing' || e.code === 'Space') {
        e.preventDefault();
      }
    }
    keys[e.code] = true;

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (mode === 'playing') pauseGame();
      else if (mode === 'paused') resumeGame();
    } else if (e.code === 'KeyM') {
      sound.unlock();
      sound.toggleMute();
      updateMuteUI();
    } else if (e.code === 'KeyF') {
      autoFire = !autoFire;
      updateAutoFireUI();
      if (mode === 'playing') {
        addFloatingText(player.x, player.y - 36, autoFire ? 'AUTO-FIRE ON' : 'AUTO-FIRE OFF', '#4dffb8', 15);
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  window.addEventListener('blur', () => {
    Object.keys(keys).forEach((k) => {
      keys[k] = false;
    });
    pointerActive = false;
    if (mode === 'playing') pauseGame();
  });

  // Pointer / Touch drag controls
  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    sound.unlock();
    pointerActive = true;
    pointerId = e.pointerId;
    pointerWasMouse = e.pointerType === 'mouse';
    pointerTargetX = e.clientX;
    pointerTargetY = e.clientY - (e.pointerType === 'touch' ? 68 : 0);
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointerActive || e.pointerId !== pointerId) return;
    pointerTargetX = e.clientX;
    pointerTargetY = e.clientY - (e.pointerType === 'touch' ? 68 : 0);
  });

  const endPointer = (e) => {
    if (e.pointerId === pointerId) {
      pointerActive = false;
      pointerId = null;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Buttons
  btnStart.addEventListener('click', startGame);
  btnRestart.addEventListener('click', startGame);
  btnRestartPause.addEventListener('click', startGame);
  btnResume.addEventListener('click', resumeGame);
  btnMenu.addEventListener('click', returnToMenu);

  btnPause.addEventListener('click', () => {
    if (mode === 'playing') pauseGame();
    else if (mode === 'paused') resumeGame();
  });

  btnMute.addEventListener('click', () => {
    sound.unlock();
    sound.toggleMute();
    updateMuteUI();
  });

  btnAutoFire.addEventListener('click', () => {
    autoFire = !autoFire;
    updateAutoFireUI();
  });

  function seedMenuAsteroids() {
    asteroids = [];
    for (let i = 0; i < 6; i++) {
      const a = createAsteroid(
        (i % 3) + 1,
        rand(48, Math.max(80, width - 48)),
        rand(40, Math.max(120, height - 40)),
        rand(-22, 22),
        rand(34, 68)
      );
      asteroids.push(a);
    }
  }

  // Boot
  resize();
  seedMenuAsteroids();
  updateMuteUI();
  updateAutoFireUI();
  refreshStartBest();
  requestAnimationFrame(loop);
})();
