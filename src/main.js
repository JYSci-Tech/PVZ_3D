import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { buildNightScene } from './scene.js';
import { TwinGatlingPeas } from './gatlingPea.js';
import { VFXManager } from './vfx.js';
import { ZombieManager } from './zombies.js';
import { SupplyManager } from './supplies.js';
import { SoundEngine } from './audio.js';
import { LanNetwork } from './network.js';
import {
  DIFFICULTIES,
  GAME_MODES,
  CAMPAIGN_STAGES,
  buildEndlessWave,
  scaleCampaignWave,
} from './config.js';

// =========================================================================
// DOM REFERENCES
// =========================================================================
const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const reticleEl = document.getElementById('reticle');
const hitmarkerEl = document.getElementById('hitmarker');
const reticleHeatWrap = document.getElementById('reticle-heat-wrap');
const reticleHeatFill = document.getElementById('reticle-heat-fill');
const overheatBadge = document.getElementById('overheat-badge');
const damageFlashEl = document.getElementById('damage-flash');
const overdriveGlowEl = document.getElementById('overdrive-glow');
const freezeGlowEl = document.getElementById('freeze-glow');

const modePillEl = document.getElementById('mode-pill');
const diffPillEl = document.getElementById('diff-pill');
const rolePillEl = document.getElementById('role-pill');
const hudWaveTitleEl = document.getElementById('hud-wave-title');
const hudRemainingEl = document.getElementById('hud-remaining');
const hudKillsEl = document.getElementById('hud-kills');
const hudScoreEl = document.getElementById('hud-score');
const hudComboEl = document.getElementById('hud-combo');
const hudPeerStatusEl = document.getElementById('hud-peer-status');
const hudSunEl = document.getElementById('hud-sun');
const buffBarEl = document.getElementById('buff-bar');

const hudHpTextEl = document.getElementById('hud-hp-text');
const hudHpFillEl = document.getElementById('hud-hp-fill');
const hudHeatTextEl = document.getElementById('hud-heat-text');
const hudHeatFillEl = document.getElementById('hud-heat-fill');
const hudRpmEl = document.getElementById('hud-rpm');
const hudRpmUnitEl = document.getElementById('hud-rpm-unit');

const skillCherryEl = document.getElementById('skill-cherry');
const cdCherryEl = document.getElementById('cd-cherry');
const skillJalapenoEl = document.getElementById('skill-jalapeno');
const cdJalapenoEl = document.getElementById('cd-jalapeno');
const skillFreezeEl = document.getElementById('skill-freeze');
const cdFreezeEl = document.getElementById('cd-freeze');
const quickToastEl = document.getElementById('quick-toast');

const centerBannerEl = document.getElementById('center-banner');
const bannerTitleEl = document.getElementById('banner-title');
const bannerSubEl = document.getElementById('banner-sub');

const startScreenEl = document.getElementById('start-screen');
const pauseScreenEl = document.getElementById('pause-screen');
const pauseMetaEl = document.getElementById('pause-meta');
const pauseByNoteEl = document.getElementById('pause-by-note');
const upgradeModalEl = document.getElementById('upgrade-modal');
const victoryScreenEl = document.getElementById('victory-screen');
const gameoverScreenEl = document.getElementById('gameover-screen');

// Lobby Controls
const matchConfigBlock = document.getElementById('match-config-block');
const stageSelectRow = document.getElementById('stage-select-row');
const cfgSummaryEl = document.getElementById('cfg-summary');
const soloPanelEl = document.getElementById('solo-panel');
const lanPanelEl = document.getElementById('lan-panel');
const lanUrlTextEl = document.getElementById('lan-url-text');
const lanEntryView = document.getElementById('lan-entry-view');
const lanRoomView = document.getElementById('lan-room-view');
const lanRoomListEl = document.getElementById('lan-room-list');
const lanErrorEl = document.getElementById('lan-error');
const lobbyRoomCodeEl = document.getElementById('lobby-room-code');
const slotP2Card = document.getElementById('slot-p2');
const slotP2Status = document.getElementById('slot-p2-status');
const hostStartRow = document.getElementById('host-start-row');
const guestWaitNote = document.getElementById('guest-wait-note');
const inputRoomCode = document.getElementById('input-room-code');

// =========================================================================
// THREE.JS RENDERER, SCENE, CAMERA & UNREAL-STYLE BLOOM COMPOSER
// =========================================================================
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();

const BASE_FOV = 56;
const ZOOM_FOV = 38;
const camera = new THREE.PerspectiveCamera(
  BASE_FOV,
  window.innerWidth / window.innerHeight,
  0.1,
  220
);
const CAM_BASE_POS = new THREE.Vector3(0, 2.76, 1.16);
camera.position.copy(CAM_BASE_POS);
camera.rotation.order = 'YXZ';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.30,
  0.46,
  0.83
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Core Systems
const nightWorld = buildNightScene(scene);
const gatlingPeas = new TwinGatlingPeas(scene);
const vfx = new VFXManager(scene);
const zombies = new ZombieManager(scene);
const supplies = new SupplyManager(scene);
const sound = new SoundEngine();
const net = new LanNetwork();

// =========================================================================
// LOBBY & GAME STATE
// =========================================================================
const lobby = {
  playTab: 'lan',        // 'lan' | 'solo'
  gameMode: 'campaign',  // 'campaign' | 'endless'
  difficulty: 'normal',  // 'easy' | 'normal' | 'hard'
  startStage: 1,         // 1..5 (for campaign)
  lanUrl: window.location.origin,
};

const state = {
  started: false,
  gameOver: false,
  victory: false,
  paused: false,
  upgradeOpen: false,
  pureHud: false,
  ignoreNextUnlockPause: false,
  pausedByText: '',

  // Active Match Configuration
  gameMode: 'campaign',  // 'campaign' | 'endless'
  difficulty: 'normal',  // 'easy' | 'normal' | 'hard'
  isCoop: false,         // true when in LAN multiplayer (1 player = 1 Gatling Pea!)
  playerSlot: 0,         // 0 = Solo (both) OR 1P Left (-1); 1 = 2P Right (+1)

  // Camera & Input
  yaw: 0,
  pitch: -0.11,
  targetYaw: 0,
  targetPitch: -0.11,
  shakeAmount: 0,
  fov: BASE_FOV,
  isFiring: false,
  isZooming: false,
  pointerLocked: false,

  // Local Weapon Dynamics
  fireAccumulator: 0,
  spinUp: 0,
  currentRpm: 1200,
  heat: 0,
  overheated: false,
  manualVenting: false,
  smokeEmitTimer: 0,
  steamEmitTimer: 0,

  // Remote Teammate Turret Visual State (for 1-player-1-pea LAN Co-op!)
  remote: {
    connected: false,
    aimTarget: new THREE.Vector3(0, 1.5, -22),
    smoothAim: new THREE.Vector3(0, 1.5, -22),
    isFiring: false,
    heat: 0,
    rpm: 0,
    smokeTimer: 0,
  },

  // Active Stackable Shared Supply Buffs (Fire + Ice + Overdrive all stack independently & simultaneously!)
  buffs: {
    fire: { stacks: 0, timer: 0 },
    ice: { stacks: 0, timer: 0 },
    overdrive: { stacks: 0, timer: 0 },
  },

  // Local Tactical Skills & Global Freeze Ultimate
  cherryCd: 0,
  jalapenoCd: 0,
  freezeCd: 0,
  globalFreezeTimer: 0,

  // Campaign / Endless Progression
  stage: 1,          // 1..5 for Campaign
  stageWaveIdx: 0,   // 0..N-1 within current stage
  wave: 1,           // Global wave index (Endless wave #)
  waveTitle: '第 1 关 · 波次 1/2',
  waveInterval: 1.5,
  waveQueue: [],
  waveSpawnTimer: 0,
  wavePauseTimer: 0,
  pendingNextStage: false,
  supplySpawnTimer: 15,
  remoteRemaining: 0,

  // Shared Telemetry
  kills: 0,
  score: 0,
  sun: 60,
  hp: 100,
  maxHp: 100,
  combo: 0,
  comboTimer: 0,

  // Timers
  hitmarkerTimer: 0,
  bannerTimer: 0,
  quickToastTimer: 0,
  damageFlashTimer: 0,
  netSyncTimer: 0,
  peerStateSendTimer: 0,

  // Shared Upgrades
  upgrades: {
    rpm: 1,
    cooling: 1,
    damage: 1,
  },
};

const MAX_UPGRADE_LEVEL = 10;
const MAX_BUFF_STACKS = 5;

const UPGRADE_COSTS = {
  rpm: [60, 95, 135, 185, 245, 320, 410, 520, 660],
  cooling: [50, 80, 115, 160, 215, 280, 360, 460, 580],
  damage: [65, 105, 150, 205, 270, 350, 450, 570, 720],
  repair: 45,
};

// Lv.1 -> Lv.10 Progression Curves!
const SOLO_RPM_TIERS = [1380, 1580, 1780, 1980, 2200, 2440, 2700, 2980, 3280, 3600];
const COOP_SINGLE_RPM_TIERS = [1080, 1240, 1400, 1580, 1760, 1960, 2180, 2400, 2650, 2920];
// Steep, super-noticeable Pea Damage scaling: Lv.1 (24) -> Lv.2 (+50%!) -> Lv.5 (98, 4.1x) -> Lv.10 (365, 15.2x)!
const DAMAGE_TIERS = [24, 36, 52, 72, 98, 130, 170, 220, 285, 365];

function getDiffCfg() {
  return DIFFICULTIES[state.difficulty] || DIFFICULTIES.normal;
}

function getLocalTurretSide() {
  if (!state.isCoop) return 0;
  return state.playerSlot === 0 ? -1 : 1;
}

function getPierceCount() {
  const lv = state.upgrades.damage;
  if (lv >= 9) return 4;
  if (lv >= 7) return 3;
  if (lv >= 5) return 2;
  if (lv >= 3) return 1;
  return 0;
}

function getCaliberScale() {
  // Visibly enlarges pea caliber & luminous trail from Lv.1 (1.0x) to Lv.10 (1.76x)!
  return 1.0 + (state.upgrades.damage - 1) * 0.085;
}

function getDamagePowerRatio() {
  return Math.max(0, Math.min(1, (state.upgrades.damage - 1) / (MAX_UPGRADE_LEVEL - 1)));
}

function getBaseRpm() {
  const tiers = state.isCoop ? COOP_SINGLE_RPM_TIERS : SOLO_RPM_TIERS;
  return tiers[Math.min(tiers.length - 1, Math.max(0, state.upgrades.rpm - 1))];
}

function getMaxRpm() {
  const base = getBaseRpm();
  const odStacks = state.buffs.overdrive.timer > 0 ? state.buffs.overdrive.stacks : 0;
  if (odStacks > 0) {
    // Each stacked Overdrive drop adds +30% RPM on top of current upgrade level!
    return Math.round(base * (1 + odStacks * 0.30));
  }
  return base;
}

function getPeaDamage() {
  const base = DAMAGE_TIERS[Math.min(DAMAGE_TIERS.length - 1, Math.max(0, state.upgrades.damage - 1))];
  const fireStacks = state.buffs.fire.timer > 0 ? state.buffs.fire.stacks : 0;
  const iceStacks = state.buffs.ice.timer > 0 ? state.buffs.ice.stacks : 0;
  // Fire stacks add +45% dmg each; Ice stacks add +18% shatter dmg each — and they stack together!
  return base * (1 + fireStacks * 0.45 + iceStacks * 0.18);
}

function getActiveFireMode() {
  const hasFire = state.buffs.fire.timer > 0 && state.buffs.fire.stacks > 0;
  const hasIce = state.buffs.ice.timer > 0 && state.buffs.ice.stacks > 0;
  const hasOd = state.buffs.overdrive.timer > 0 && state.buffs.overdrive.stacks > 0;
  if (hasFire && hasIce) return 'frostfire';
  if (hasFire) return 'fire';
  if (hasIce) return 'ice';
  if (hasOd) return 'overdrive';
  return 'normal';
}

function getHeatBuildFactor() {
  // Smooth curve from 1.0 (Lv.1) down to 0.25 (Lv.10)
  return Math.max(0.25, 1 - (state.upgrades.cooling - 1) * 0.083);
}

function getCoolRateMult() {
  // Smooth curve from 1.0x (Lv.1) up to 3.25x (Lv.10)
  return 1 + (state.upgrades.cooling - 1) * 0.25;
}

function isAuthority() {
  return !state.isCoop || net.isHost();
}

// =========================================================================
// BANNER & HITMARKER FEEDBACK
// =========================================================================
function showBanner(title, sub = '', { duration = 3.0, danger = false, broadcast = false } = {}) {
  bannerTitleEl.textContent = title;
  bannerSubEl.textContent = sub;
  centerBannerEl.classList.toggle('danger', danger);
  centerBannerEl.classList.remove('hidden');
  state.bannerTimer = duration;

  if (broadcast && state.isCoop && net.isHost()) {
    net.sendRelay({ t: 'banner', title, sub, duration, danger });
  }
}

function flashHitmarker(kind = 'normal') {
  hitmarkerEl.classList.remove('crit', 'kill');
  if (kind === 'kill') hitmarkerEl.classList.add('kill');
  else if (kind === 'crit') hitmarkerEl.classList.add('crit');
  hitmarkerEl.classList.add('show');
  state.hitmarkerTimer = kind === 'kill' ? 0.16 : 0.11;
}

// =========================================================================
// ESC PAUSE MENU & POINTER LOCK HANDLING
// =========================================================================
function updatePauseMenuUI() {
  const modeLabel = GAME_MODES[state.gameMode]?.label || '闯关模式';
  const diffLabel = getDiffCfg().label;
  const roleLabel = !state.isCoop
    ? '单人双控'
    : state.playerSlot === 0
      ? '1P 左侧机枪射手'
      : '2P 右侧机枪射手';
  pauseMetaEl.textContent = `${modeLabel} · ${diffLabel}难度 · ${state.waveTitle} · ${roleLabel}`;

  if (state.pausedByText) {
    pauseByNoteEl.textContent = state.pausedByText;
    pauseByNoteEl.classList.remove('hidden');
  } else {
    pauseByNoteEl.classList.add('hidden');
  }

  // Only Host or Solo can restart match directly from Pause Menu
  const restartBtn = document.getElementById('btn-pause-restart');
  restartBtn.classList.toggle('hidden', state.isCoop && net.isGuest());
}

function setPaused(paused, { fromNetwork = false, byLabel = '' } = {}) {
  if (!state.started || state.gameOver || state.victory) return;
  state.paused = paused;

  if (paused) {
    state.isFiring = false;
    state.isZooming = false;
    state.upgradeOpen = false;
    upgradeModalEl.classList.add('hidden');
    state.pausedByText = byLabel;
    updatePauseMenuUI();
    pauseScreenEl.classList.remove('hidden');
    sound.updateSteam(0, false);

    if (document.pointerLockElement === canvas) {
      state.ignoreNextUnlockPause = true;
      document.exitPointerLock();
    }
  } else {
    state.pausedByText = '';
    pauseScreenEl.classList.add('hidden');
    requestSafePointerLock();
  }

  if (!fromNetwork && state.isCoop) {
    const who = state.playerSlot === 0 ? '1P 左炮手' : '2P 右炮手';
    net.sendRelay({ t: 'pause', paused, by: paused ? `已由 ${who} 暂停游戏` : '' });
  }
}

function toggleUpgradeModal(forceState = null) {
  if (!state.started || state.gameOver || state.victory) return;
  const open = forceState !== null ? forceState : !state.upgradeOpen;
  state.upgradeOpen = open;
  upgradeModalEl.classList.toggle('hidden', !open);

  if (open) {
    state.isFiring = false;
    pauseScreenEl.classList.add('hidden');
    // Pause in solo while shopping; in co-op keep match smooth (or stay paused if already paused)
    if (!state.isCoop) state.paused = true;
    refreshUpgradeUI();
    if (document.pointerLockElement === canvas) {
      state.ignoreNextUnlockPause = true;
      document.exitPointerLock();
    }
  } else {
    if (!state.isCoop) state.paused = false;
    requestSafePointerLock();
  }
}

function returnToLobby() {
  state.started = false;
  state.paused = false;
  state.upgradeOpen = false;
  state.gameOver = false;
  state.victory = false;
  state.isFiring = false;
  state.isZooming = false;

  if (document.pointerLockElement === canvas) {
    state.ignoreNextUnlockPause = true;
    document.exitPointerLock();
  }

  zombies.clearAll();
  supplies.clearAll();
  sound.updateSteam(0, false);

  pauseScreenEl.classList.add('hidden');
  upgradeModalEl.classList.add('hidden');
  gameoverScreenEl.classList.add('hidden');
  victoryScreenEl.classList.add('hidden');
  centerBannerEl.classList.add('hidden');
  startScreenEl.classList.remove('hidden');

  if (net.isMultiplayer()) {
    net.leaveRoom();
    syncLobbyView();
  }
  refreshLanDiscovery();
}

// =========================================================================
// CAMPAIGN & ENDLESS WAVE DIRECTOR (AUTHORITATIVE ON HOST / SOLO)
// =========================================================================
function startCurrentWave() {
  if (!isAuthority()) return;

  if (state.gameMode === 'campaign') {
    const stageDef = CAMPAIGN_STAGES[state.stage - 1] || CAMPAIGN_STAGES[0];
    const rawWave = stageDef.waves[state.stageWaveIdx];
    const isFinalSubWave = state.stageWaveIdx >= stageDef.waves.length - 1;
    const scaled = scaleCampaignWave(rawWave, state.difficulty, state.isCoop && net.hasPeer, state.stage, isFinalSubWave);
    state.waveTitle = scaled.title;
    state.waveInterval = scaled.interval;
    state.waveQueue = scaled.zombies;
    state.waveSpawnTimer = state.difficulty === 'hell' ? 0.35 : 0.6;

    sound.playZombieGroan();
    const isStageStart = state.stageWaveIdx === 0;
    const isHell = state.difficulty === 'hell';
    showBanner(
      isStageStart ? (isHell ? `🔥 地狱 · ${stageDef.name}` : stageDef.name) : scaled.title,
      isHell
        ? '血月炼狱开启！红眼暴走尸潮多路压境，务必全力压制！'
        : isStageStart
          ? stageDef.subtitle
          : (scaled.danger ? '警报！高强度尸潮突破铁艺墓园大门！' : '稳住双联火力，注意射击空投补给！'),
      { duration: 3.4, danger: scaled.danger || isHell, broadcast: true }
    );
  } else {
    const endlessWave = buildEndlessWave(state.wave, state.difficulty, state.isCoop && net.hasPeer);
    state.waveTitle = endlessWave.title;
    state.waveInterval = endlessWave.interval;
    state.waveQueue = endlessWave.zombies;
    state.waveSpawnTimer = state.difficulty === 'hell' ? 0.35 : 0.6;

    sound.playZombieGroan();
    const isHell = state.difficulty === 'hell';
    showBanner(
      endlessWave.danger ? `⚠ ${endlessWave.title}${isHell ? ' · 血月炼狱！' : ' · 巨人来袭！'}` : endlessWave.title,
      isHell
        ? '地狱无尽模式！双刷/三刷红眼狂潮 + 提前巨人 Boss！'
        : state.wave === 1
          ? '无限升级尸潮！左键扫射 · 按 B 强化火力 · ESC 暂停'
          : '尸潮继续增强，合理分配阳光升级！',
      { duration: 3.2, danger: endlessWave.danger, broadcast: true }
    );
  }
  updateHudNumbers();
}

function handleWaveCleared() {
  if (!isAuthority()) return;
  const diff = getDiffCfg();

  if (state.gameMode === 'campaign') {
    const stageDef = CAMPAIGN_STAGES[state.stage - 1];
    const isLastWaveOfStage = state.stageWaveIdx >= stageDef.waves.length - 1;

    if (!isLastWaveOfStage) {
      // Advance to next sub-wave inside same stage
      state.stageWaveIdx++;
      state.wave++;
      state.wavePauseTimer = 3.0;
      state.pendingNextStage = false;
      const bonus = Math.round((30 + state.stage * 10) * diff.sunMult);
      state.sun += bonus;
      sound.playPowerup();
      showBanner(`波次击退！+${bonus} 阳光`, '下一波僵尸马上来袭，按 B 可迅速强化', {
        duration: 2.6,
        broadcast: true,
      });
    } else if (state.stage < CAMPAIGN_STAGES.length) {
      // Stage Cleared! Move to next Campaign Stage!
      state.pendingNextStage = true;
      state.wavePauseTimer = 4.6;
      const bonus = Math.round((65 + state.stage * 20) * diff.sunMult);
      state.sun += bonus;
      // Restore 25% barricade HP between stages
      state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.25));
      sound.playPowerup();
      showBanner(
        `✅ ${stageDef.name} 通关！+${bonus} 阳光`,
        `防线已修整恢复，即将进入第 ${state.stage + 1} 关！`,
        { duration: 4.2, broadcast: true }
      );
    } else {
      // ALL 5 STAGES CLEARED — CAMPAIGN VICTORY!
      triggerVictory();
    }
  } else {
    // Endless Mode: bonus sun & escalate endlessly!
    state.wavePauseTimer = 3.5;
    const bonus = Math.round((40 + state.wave * 15) * diff.sunMult);
    state.sun += bonus;
    sound.playPowerup();
    showBanner(`第 ${state.wave} 波击退！+${bonus} 阳光`, '按 B 强化射速与穿甲，准备迎接更强无尽尸潮！', {
      duration: 3.1,
      broadcast: true,
    });
  }
  updateHudNumbers();
}

// =========================================================================
// AIM RAYCASTING (TRUE 3D CONVERGENCE)
// =========================================================================
const raycaster = new THREE.Raycaster();
const CENTER_NDC = new THREE.Vector2(0, 0);
const aimTargetWorld = new THREE.Vector3(0, 1.5, -22);
const tmpMuzzleDir = new THREE.Vector3();

function computeCrosshairWorldTarget() {
  raycaster.setFromCamera(CENTER_NDC, camera);
  const ray = raycaster.ray;
  let bestDist = 75;

  for (let i = 0; i < supplies.drops.length; i++) {
    const pos = supplies.drops[i].root.position;
    const toDrop = pos.clone().sub(ray.origin);
    const t = toDrop.dot(ray.direction);
    if (t > 1 && t < bestDist) {
      const closest = ray.origin.clone().addScaledVector(ray.direction, t);
      if (closest.distanceTo(pos) < 1.6) bestDist = t;
    }
  }

  for (let i = 0; i < zombies.zombies.length; i++) {
    const z = zombies.zombies[i];
    if (z.dead) continue;
    const zCenter = new THREE.Vector3(z.pos.x, z.pos.y + 1.15 * z.cfg.scale, z.pos.z);
    const toZ = zCenter.clone().sub(ray.origin);
    const t = toZ.dot(ray.direction);
    if (t > 1 && t < bestDist) {
      const closest = ray.origin.clone().addScaledVector(ray.direction, t);
      if (closest.distanceTo(zCenter) < 0.9 * z.cfg.scale) bestDist = t;
    }
  }

  if (bestDist === 75 && ray.direction.y < -0.01) {
    const groundT = -ray.origin.y / ray.direction.y;
    if (groundT > 2 && groundT < bestDist) bestDist = groundT;
  }

  aimTargetWorld.copy(ray.origin).addScaledVector(ray.direction, bestDist);
  return aimTargetWorld;
}

// =========================================================================
// SKILLS, BUFFS & UPGRADES (SYNCED ACROSS LAN!)
// =========================================================================
function applySupplyBuffLocal(info, { broadcast = false } = {}) {
  sound.playPowerup();
  if (info.type === 'repair') {
    if (isAuthority()) {
      state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.35));
      state.sun += 65;
    }
    showBanner('❤️ 坚果防线修补 +65 阳光！', '木墙耐久已恢复，继续守住夜晚防线', { duration: 2.6 });
  } else if (state.buffs[info.type]) {
    const slot = state.buffs[info.type];
    const addDur = info.type === 'overdrive' ? 10.5 : 12.5;
    slot.stacks = Math.min(MAX_BUFF_STACKS, (slot.timer > 0 ? slot.stacks : 0) + 1);
    slot.timer = Math.min(35, slot.timer + addDur);

    if (info.type === 'overdrive') {
      state.heat = 0;
      state.overheated = false;
    }

    const activeCount = ['fire', 'ice', 'overdrive'].filter((k) => state.buffs[k].timer > 0).length;
    const isFrostFire = state.buffs.fire.timer > 0 && state.buffs.ice.timer > 0;
    const title = isFrostFire
      ? `✨ 冰火叠加 · ${info.label.split(' ')[0]} ×${slot.stacks}！`
      : `${info.label.split(' (')[0]} ×${slot.stacks}！`;
    const sub = activeCount >= 2
      ? `多重空投增益同时生效中（时长已叠加至 ${slot.timer.toFixed(0)}s）！`
      : `空投属性已叠加（当前 ${slot.stacks} 层 · 剩余 ${slot.timer.toFixed(0)}s）！`;
    showBanner(title, sub, { duration: 2.8 });
  }

  if (broadcast && state.isCoop && net.isHost()) {
    net.sendRelay({ t: 'supply_buff', info });
  }
  updateHudNumbers();
}

function executeCherryBombAt(target, { fromNetwork = false } = {}) {
  const launchPos = camera.position.clone().add(new THREE.Vector3(0, -0.3, -1.0));
  vfx.launchCherryBomb(launchPos, target, (detPos) => {
    sound.playExplosion();
    state.shakeAmount = Math.min(1.0, state.shakeAmount + 0.55);
    if (isAuthority()) {
      const kills = zombies.applyAreaDamage(detPos, 7.6, 540, { knockback: 18, mode: 'fire', explosive: true });
      kills.forEach((z) => {
        registerKill(z, true);
        if (state.isCoop) {
          net.sendRelay({
            t: 'z_kill',
            id: z.id,
            headshot: true,
            mode: 'fire',
            explosive: true,
            dir: [0, 0.4, -1],
            pos: [z.pos.x, z.pos.y + 1.0, z.pos.z],
          });
        }
      });
      if (kills.length > 0) flashHitmarker('kill');
    }
  });

  if (!fromNetwork && state.isCoop) {
    net.sendRelay({ t: 'cherry', x: target.x, y: target.y, z: target.z });
  }
}

function triggerCherryBomb() {
  if (!state.started || state.gameOver || state.victory || state.paused || state.cherryCd > 0) return;
  state.cherryCd = 14;
  const target = computeCrosshairWorldTarget().clone();
  target.y = 0.25;
  target.z = THREE.MathUtils.clamp(target.z, -32, -4.5);
  executeCherryBombAt(target, { fromNetwork: false });
}

function executeJalapenoAt(targetZ, { fromNetwork = false } = {}) {
  sound.playExplosion();
  state.shakeAmount = Math.min(1.0, state.shakeAmount + 0.65);

  const lineXs = [-11, -7, -3.5, 0, 3.5, 7, 11];
  lineXs.forEach((lx) => {
    const pt = new THREE.Vector3(lx, 0.3, targetZ);
    vfx.spawnExplosion(pt, { radius: 4.5, color: '#ff4b12' });
    if (isAuthority()) {
      const kills = zombies.applyAreaDamage(pt, 4.8, 440, { knockback: 14, mode: 'fire', explosive: true });
      kills.forEach((z) => {
        registerKill(z, true);
        if (state.isCoop) {
          net.sendRelay({
            t: 'z_kill',
            id: z.id,
            headshot: false,
            mode: 'fire',
            explosive: true,
            dir: [0, 0.4, -1],
            pos: [z.pos.x, z.pos.y + 1.0, z.pos.z],
          });
        }
      });
    }
  });
  showBanner('🌶️ 火爆辣椒全线灼烧！', '炽热火浪横扫整条尸潮防线', { duration: 2.2, danger: true });

  if (!fromNetwork && state.isCoop) {
    net.sendRelay({ t: 'jalapeno', z: targetZ });
  }
}

function triggerJalapenoLine() {
  if (!state.started || state.gameOver || state.victory || state.paused || state.jalapenoCd > 0) return;
  state.jalapenoCd = 18;
  const targetZ = THREE.MathUtils.clamp(computeCrosshairWorldTarget().z, -27, -6);
  executeJalapenoAt(targetZ, { fromNetwork: false });
}

function executeFreezeUltimate({ fromNetwork = false } = {}) {
  sound.playFreezeUltimate();
  vfx.spawnGlobalFreeze();
  zombies.freezeAll(5.0);
  state.globalFreezeTimer = 5.0;
  state.shakeAmount = Math.min(0.9, state.shakeAmount + 0.45);
  showBanner(
    '❄️ 绝对零度 · 全图冰冻 5 秒！',
    '全场僵尸已被冰封（冰冻期间额外承受 +40% 碎冰易伤！）',
    { duration: 3.2 }
  );

  if (!fromNetwork && state.isCoop) {
    net.sendRelay({ t: 'freeze_ult' });
  }
}

function triggerFreezeUltimate() {
  if (!state.started || state.gameOver || state.victory || state.paused || state.freezeCd > 0) return;
  state.freezeCd = 28;
  executeFreezeUltimate({ fromNetwork: false });
}

function registerKill(zombie, wasHeadshot = false) {
  const diff = getDiffCfg();
  state.kills++;
  state.combo++;
  state.comboTimer = 3.2;
  const comboBonus = Math.min(100, (state.combo - 1) * 10);
  state.score += zombie.cfg.score + comboBonus + (wasHeadshot ? 50 : 0);
  state.sun += Math.round(zombie.cfg.sun * diff.sunMult);
  updateHudNumbers();
}

function refreshUpgradeUI() {
  document.getElementById('upg-sun').textContent = state.sun;

  ['rpm', 'cooling', 'damage'].forEach((key) => {
    const lv = state.upgrades[key];
    const maxed = lv >= MAX_UPGRADE_LEVEL;
    const cost = maxed ? 0 : UPGRADE_COSTS[key][lv - 1];
    document.getElementById(`lv-${key}`).textContent = maxed ? 'MAX (10)' : `Lv.${lv} / ${MAX_UPGRADE_LEVEL}`;
    document.getElementById(`cost-${key}`).textContent = maxed ? '已满级' : `☀ ${cost}`;
    const btn = document.querySelector(`.upg-item[data-upg="${key}"]`);
    if (btn) btn.disabled = maxed || state.sun < cost;
  });

  // Live stat previews inside upgrade cards
  const tiers = state.isCoop ? COOP_SINGLE_RPM_TIERS : SOLO_RPM_TIERS;
  const curRpm = tiers[state.upgrades.rpm - 1];
  const nextRpm = state.upgrades.rpm < MAX_UPGRADE_LEVEL ? tiers[state.upgrades.rpm] : null;
  const descRpm = document.getElementById('desc-rpm');
  if (descRpm) {
    descRpm.textContent = nextRpm
      ? `当前基础射速 ${curRpm} RPM → 升级至 ${nextRpm} RPM（满级 ${tiers[MAX_UPGRADE_LEVEL - 1]}）`
      : `已达满级极限射速 ${curRpm} RPM（可与空投超频继续叠加！）`;
  }

  const descCool = document.getElementById('desc-cooling');
  if (descCool) {
    const heatPct = Math.round((1 - getHeatBuildFactor()) * 100);
    descCool.textContent = `当前产热 -${heatPct}% · 冷却速度 ${getCoolRateMult().toFixed(2)}×（最高 10 级）`;
  }

  const descDmg = document.getElementById('desc-damage');
  if (descDmg) {
    const curDmg = DAMAGE_TIERS[state.upgrades.damage - 1];
    const nextDmg = state.upgrades.damage < MAX_UPGRADE_LEVEL ? DAMAGE_TIERS[state.upgrades.damage] : null;
    const mult = (curDmg / DAMAGE_TIERS[0]).toFixed(1);
    const pierce = getPierceCount();
    descDmg.textContent = nextDmg
      ? `当前单发 ${curDmg} 伤 (${mult}×) / 穿透 ${pierce} → 升级 ${nextDmg} 伤（口径变大 + Lv.3/5/7/9 增穿透）`
      : `满级重炮：单发 ${curDmg} 伤 (${mult}×) + 4 重穿透 + 巨型重弹！`;
  }

  const repairBtn = document.querySelector('.upg-item[data-upg="repair"]');
  if (repairBtn) {
    repairBtn.disabled = state.sun < UPGRADE_COSTS.repair;
    document.getElementById('cost-repair').textContent = `☀ ${UPGRADE_COSTS.repair}`;
  }
}

function showQuickToast(text, warn = false) {
  quickToastEl.textContent = text;
  quickToastEl.classList.toggle('warn', warn);
  quickToastEl.classList.remove('hidden');
  state.quickToastTimer = 1.65;
}

function pulseQuickUpgradeChip(key, ok) {
  const chip = document.getElementById(`qupg-${key}`);
  if (!chip) return;
  const cls = ok ? 'flash-ok' : 'flash-no';
  chip.classList.remove('flash-ok', 'flash-no');
  void chip.offsetWidth;
  chip.classList.add(cls);
  setTimeout(() => chip.classList.remove(cls), 220);
}

function refreshQuickUpgradeBar() {
  ['rpm', 'cooling', 'damage'].forEach((key) => {
    const lv = state.upgrades[key];
    const maxed = lv >= MAX_UPGRADE_LEVEL;
    const cost = maxed ? 0 : UPGRADE_COSTS[key][lv - 1];
    const chip = document.getElementById(`qupg-${key}`);
    const lvEl = document.getElementById(`qlv-${key}`);
    const costEl = document.getElementById(`qcost-${key}`);
    if (lvEl) lvEl.textContent = maxed ? 'MAX' : `Lv.${lv}`;
    if (costEl) costEl.textContent = maxed ? '' : `☀${cost}`;
    if (chip) {
      chip.classList.toggle('maxed', maxed);
      chip.classList.toggle('affordable', !maxed && state.sun >= cost);
    }
  });

  const repChip = document.getElementById('qupg-repair');
  const repCost = document.getElementById('qcost-repair');
  if (repCost) repCost.textContent = `☀${UPGRADE_COSTS.repair}`;
  if (repChip) repChip.classList.toggle('affordable', state.sun >= UPGRADE_COSTS.repair);
}

function buyUpgrade(key, { fromNetwork = false } = {}) {
  // Guest forwards upgrade request to Host so shared sun & upgrade levels stay authoritative!
  if (!isAuthority() && !fromNetwork) {
    net.sendRelay({ t: 'buy_upg', key });
    return;
  }

  let toastText = '';
  if (key === 'repair') {
    if (state.sun < UPGRADE_COSTS.repair) {
      if (!fromNetwork) {
        pulseQuickUpgradeChip(key, false);
        showQuickToast(`阳光不足（修墙需要 ☀${UPGRADE_COSTS.repair}）`, true);
      }
      return;
    }
    state.sun -= UPGRADE_COSTS.repair;
    state.maxHp += 15;
    state.hp = Math.min(state.maxHp, state.hp + Math.round(state.maxHp * 0.42));
    sound.playPowerup();
    toastText = `🛡️ 防线已修补（耐久 ${Math.ceil(state.hp)}/${state.maxHp}）`;
  } else {
    const lv = state.upgrades[key];
    if (lv >= MAX_UPGRADE_LEVEL) {
      if (!fromNetwork) {
        pulseQuickUpgradeChip(key, false);
        showQuickToast('该项强化已达 Lv.10 满级！', true);
      }
      return;
    }
    const cost = UPGRADE_COSTS[key][lv - 1];
    if (state.sun < cost) {
      if (!fromNetwork) {
        pulseQuickUpgradeChip(key, false);
        showQuickToast(`阳光不足（需要 ☀${cost}）`, true);
      }
      return;
    }
    state.sun -= cost;
    state.upgrades[key] = lv + 1;
    sound.playPowerup();
    if (key === 'rpm') toastText = `⚡ 射速升至 Lv.${lv + 1}/10（${getBaseRpm()} RPM）`;
    else if (key === 'cooling') toastText = `💨 散热升至 Lv.${lv + 1}/10（冷却 ${getCoolRateMult().toFixed(2)}×）`;
    else if (key === 'damage') {
      const d = DAMAGE_TIERS[lv];
      toastText = `🟢 穿甲升至 Lv.${lv + 1}/10（单发 ${d} 伤 · ${(d / DAMAGE_TIERS[0]).toFixed(1)}× 威力 · 穿透 ${getPierceCount()}）`;
    }
  }

  pulseQuickUpgradeChip(key, true);
  if (toastText) showQuickToast(toastText);
  refreshUpgradeUI();
  updateHudNumbers();
  if (state.isCoop && net.isHost()) {
    net.sendRelay({
      t: 'upg_sync',
      key,
      toastText,
      sun: state.sun,
      hp: state.hp,
      maxHp: state.maxHp,
      upgrades: state.upgrades,
    });
  }
}

// =========================================================================
// MATCH START, VICTORY & GAME OVER
// =========================================================================
function startGame({ gameMode = lobby.gameMode, difficulty = lobby.difficulty, startStage = lobby.startStage, isCoop = false, playerSlot = 0 } = {}) {
  sound.init();
  zombies.clearAll();
  supplies.clearAll();

  const diff = DIFFICULTIES[difficulty] || DIFFICULTIES.normal;

  state.started = true;
  state.gameOver = false;
  state.victory = false;
  state.paused = false;
  state.upgradeOpen = false;
  state.pureHud = false;
  hudEl.classList.remove('pure-mode');

  state.gameMode = gameMode;
  state.difficulty = difficulty;
  state.isCoop = isCoop;
  state.playerSlot = playerSlot;

  state.stage = gameMode === 'campaign' ? Math.max(1, Math.min(5, startStage)) : 1;
  state.stageWaveIdx = 0;
  state.wave = 1;
  state.pendingNextStage = false;
  state.waveQueue = [];
  state.wavePauseTimer = 0;

  state.kills = 0;
  state.score = 0;
  state.sun = Math.round((gameMode === 'campaign' ? 60 + (state.stage - 1) * 45 : 70) * diff.sunMult);
  state.maxHp = diff.barricadeHp;
  state.hp = diff.barricadeHp;
  state.combo = 0;
  state.heat = 0;
  state.overheated = false;
  state.buffs = {
    fire: { stacks: 0, timer: 0 },
    ice: { stacks: 0, timer: 0 },
    overdrive: { stacks: 0, timer: 0 },
  };
  state.cherryCd = 0;
  state.jalapenoCd = 0;
  state.freezeCd = 0;
  state.globalFreezeTimer = 0;
  freezeGlowEl.classList.remove('active');
  state.supplySpawnTimer = 14;
  state.upgrades = { rpm: 1, cooling: 1, damage: 1 };

  state.remote.connected = isCoop && net.hasPeer;
  state.remote.isFiring = false;
  state.remote.heat = 0;
  state.remote.rpm = 0;

  gatlingPeas.setCoopBadgesVisible(isCoop);

  // Update HUD badges
  modePillEl.textContent = GAME_MODES[gameMode]?.label || '闯关模式';
  modePillEl.className = `tag-pill ${gameMode}`;
  diffPillEl.textContent = diff.label;
  diffPillEl.className = `diff-pill ${difficulty}`;

  if (isCoop) {
    rolePillEl.classList.remove('hidden');
    rolePillEl.textContent = playerSlot === 0 ? '1P 左机枪射手' : '2P 右机枪射手';
    rolePillEl.className = `role-pill ${playerSlot === 0 ? 'p1' : 'p2'}`;
    hudRpmUnitEl.textContent = playerSlot === 0 ? '1P 单管 RPM' : '2P 单管 RPM';
  } else {
    rolePillEl.classList.add('hidden');
    hudPeerStatusEl.classList.add('hidden');
    hudRpmUnitEl.textContent = '双管 RPM 射速';
  }

  startScreenEl.classList.add('hidden');
  pauseScreenEl.classList.add('hidden');
  gameoverScreenEl.classList.add('hidden');
  victoryScreenEl.classList.add('hidden');
  upgradeModalEl.classList.add('hidden');

  requestSafePointerLock();

  if (isAuthority()) {
    startCurrentWave();
    // Spawn opening squad cleanly in front of the cemetery gate scaled by difficulty!
    const initHpScale = diff.hpMult * (1 + (state.stage - 1) * 0.16);
    const spawnOpts = { hellMode: state.difficulty === 'hell', attackRateMult: diff.attackRateMult };
    zombies.spawn('browncoat', new THREE.Vector3(-1.8, 0, -30.0), initHpScale, null, diff.speedMult, spawnOpts);
    zombies.spawn('crawler', new THREE.Vector3(2.0, 0, -31.5), initHpScale, null, diff.speedMult, spawnOpts);
    if (state.difficulty === 'hard' || state.difficulty === 'hell') {
      zombies.spawn('conehead', new THREE.Vector3(0.1, 0, -32.2), initHpScale, null, diff.speedMult, spawnOpts);
      zombies.spawn('crawler', new THREE.Vector3(-3.0, 0, -32.5), initHpScale, null, diff.speedMult, spawnOpts);
    }
    if (state.difficulty === 'hell') {
      zombies.spawn('buckethead', new THREE.Vector3(3.1, 0, -33.2), initHpScale, null, diff.speedMult, spawnOpts);
      zombies.spawn('flag', new THREE.Vector3(-0.6, 0, -34.0), initHpScale, null, diff.speedMult, spawnOpts);
    }
  } else {
    state.waveTitle = gameMode === 'campaign' ? `第 ${state.stage} 关 · 联机同步中` : '无尽模式 · 第 1 波';
    showBanner('🟢 已接入 2P 右侧机枪射手！', '与 1P 左侧机枪射手协同防守夜战防线！', { duration: 3.0 });
  }
  updateHudNumbers();
}

function triggerVictory({ fromNetwork = false } = {}) {
  state.victory = true;
  state.isFiring = false;
  if (document.pointerLockElement === canvas) {
    state.ignoreNextUnlockPause = true;
    document.exitPointerLock();
  }
  document.getElementById('vic-diff').textContent = getDiffCfg().label;
  document.getElementById('vic-kills').textContent = state.kills;
  document.getElementById('vic-score').textContent = state.score;
  document.getElementById('btn-vic-endless').classList.toggle('hidden', state.isCoop && net.isGuest());
  document.getElementById('btn-vic-replay').classList.toggle('hidden', state.isCoop && net.isGuest());
  victoryScreenEl.classList.remove('hidden');
  sound.playPowerup();

  if (!fromNetwork && state.isCoop && net.isHost()) {
    net.sendRelay({ t: 'victory', kills: state.kills, score: state.score });
  }
}

function triggerGameOver({ fromNetwork = false } = {}) {
  state.gameOver = true;
  state.isFiring = false;
  if (document.pointerLockElement === canvas) {
    state.ignoreNextUnlockPause = true;
    document.exitPointerLock();
  }
  document.getElementById('go-progress-label').textContent = state.gameMode === 'campaign' ? '止步关卡' : '坚守波次';
  document.getElementById('go-wave').textContent = state.gameMode === 'campaign' ? `第 ${state.stage} 关` : `第 ${state.wave} 波`;
  document.getElementById('go-kills').textContent = state.kills;
  document.getElementById('go-score').textContent = state.score;
  document.getElementById('btn-retry-same').classList.toggle('hidden', state.isCoop && net.isGuest());
  gameoverScreenEl.classList.remove('hidden');

  if (!fromNetwork && state.isCoop && net.isHost()) {
    net.sendRelay({ t: 'gameover', stage: state.stage, wave: state.wave, kills: state.kills, score: state.score });
  }
}

function requestSafePointerLock() {
  try {
    if (canvas.requestPointerLock) {
      const p = canvas.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    // Seamless fallback aiming works even without Pointer Lock!
  }
}

function updateHudNumbers() {
  hudWaveTitleEl.textContent = state.waveTitle;
  const remaining = isAuthority()
    ? state.waveQueue.length + zombies.getLivingCount()
    : state.remoteRemaining;
  hudRemainingEl.textContent = `剩余 ${remaining}`;
  hudKillsEl.textContent = state.kills;
  hudScoreEl.textContent = state.score;
  hudSunEl.textContent = state.sun;
  hudComboEl.textContent = state.combo >= 3 ? `${state.combo} 连杀!` : '';

  const hpPct = Math.max(0, Math.min(100, (state.hp / state.maxHp) * 100));
  hudHpTextEl.textContent = `${Math.ceil(state.hp)} / ${state.maxHp}`;
  hudHpFillEl.style.width = `${hpPct}%`;
  refreshQuickUpgradeBar();

  if (state.isCoop) {
    hudPeerStatusEl.classList.remove('hidden');
    const peerRole = state.playerSlot === 0 ? '2P 右炮' : '1P 左炮';
    hudPeerStatusEl.textContent = net.hasPeer
      ? `· ${peerRole} ${state.remote.isFiring ? `${Math.round(state.remote.rpm)} RPM` : '待命'}`
      : '· 等待队友加入';
  }
}

// =========================================================================
// LAN NETWORK MESSAGE HANDLERS (1-PLAYER-1-PEA CO-OP SYNC!)
// =========================================================================
function setLanError(msg) {
  if (!msg) {
    lanErrorEl.classList.add('hidden');
    return;
  }
  lanErrorEl.textContent = msg;
  lanErrorEl.classList.remove('hidden');
}

function syncLobbyConfigUI() {
  document.querySelectorAll('#mode-choices .choice-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === lobby.gameMode);
  });
  document.querySelectorAll('#diff-choices .choice-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.diff === lobby.difficulty);
  });
  document.querySelectorAll('#stage-choices .stage-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.stage) === lobby.startStage);
  });
  stageSelectRow.classList.toggle('hidden', lobby.gameMode !== 'campaign');

  const diff = DIFFICULTIES[lobby.difficulty] || DIFFICULTIES.normal;
  const mode = GAME_MODES[lobby.gameMode] || GAME_MODES.campaign;
  cfgSummaryEl.textContent = `${diff.desc} · ${mode.desc}`;
}

function syncLobbyView() {
  const inRoom = net.isMultiplayer();
  lanEntryView.classList.toggle('hidden', inRoom);
  lanRoomView.classList.toggle('hidden', !inRoom);

  const isGuestLocked = net.isGuest();
  matchConfigBlock.classList.toggle('readonly', isGuestLocked);

  if (inRoom) {
    lobbyRoomCodeEl.textContent = net.roomCode || '----';
    slotP2Card.classList.toggle('ready', net.hasPeer);
    slotP2Status.classList.toggle('waiting', !net.hasPeer);
    slotP2Status.textContent = net.hasPeer ? '已就位 ✓（控制右侧机枪射手）' : '等待局域网好友加入...';

    hostStartRow.classList.toggle('hidden', !net.isHost());
    guestWaitNote.classList.toggle('hidden', !net.isGuest());
  }
}

async function refreshLanDiscovery() {
  const info = await net.fetchLanInfo();
  const port = info.port || window.location.port || 5173;
  const bestIp = info.ips && info.ips.length > 0 ? info.ips[0] : window.location.hostname;
  lobby.lanUrl = `http://${bestIp}:${port}`;
  lanUrlTextEl.textContent = lobby.lanUrl;

  if (!info.rooms || info.rooms.length === 0) {
    lanRoomListEl.innerHTML = '<div class="empty-rooms">暂无开放房间，可先在左侧创建</div>';
    return;
  }

  lanRoomListEl.innerHTML = '';
  info.rooms.forEach((r) => {
    const row = document.createElement('div');
    row.className = 'room-row-item';
    const modeName = r.gameMode === 'endless' ? '无尽' : `闯关·第${r.startStage || 1}关`;
    const diffName = DIFFICULTIES[r.difficulty]?.label || '普通';
    row.innerHTML = `
      <span class="room-row-meta"><strong>${r.code}</strong> ${modeName} · ${diffName} (${r.players}/2)</span>
      <button class="tiny-btn" ${r.players >= 2 ? 'disabled' : ''}>${r.players >= 2 ? '已满' : '一键加入'}</button>
    `;
    const btn = row.querySelector('button');
    if (btn && r.players < 2) {
      btn.addEventListener('click', () => {
        setLanError('');
        net.joinRoom(r.code).catch((err) => setLanError(err.message));
      });
    }
    lanRoomListEl.appendChild(row);
  });
}

net.on('room_created', () => {
  setLanError('');
  syncLobbyView();
});

net.on('room_joined', (msg) => {
  setLanError('');
  if (msg.room) {
    lobby.gameMode = msg.room.gameMode || 'campaign';
    lobby.difficulty = msg.room.difficulty || 'normal';
    lobby.startStage = msg.room.startStage || 1;
    syncLobbyConfigUI();
  }
  syncLobbyView();
  // Hot-join straight into match if Host already started!
  if (msg.room && msg.room.started) {
    startGame({
      gameMode: lobby.gameMode,
      difficulty: lobby.difficulty,
      startStage: lobby.startStage,
      isCoop: true,
      playerSlot: 1,
    });
  }
});

net.on('peer_joined', () => {
  sound.playPowerup();
  state.remote.connected = true;
  syncLobbyView();
  if (state.started) {
    showBanner('🟠 2P 右侧机枪射手已加入！', '双联机枪火力全开！', { duration: 2.8 });
    updateHudNumbers();
  }
});

net.on('peer_left', (msg) => {
  state.remote.connected = false;
  state.remote.isFiring = false;
  syncLobbyView();
  if (state.started) {
    showBanner('队友 2P 已断开连接', msg.reason || '可继续防守或等待队友重新加入', { duration: 3.0, danger: true });
    updateHudNumbers();
  }
});

net.on('lobby_updated', (msg) => {
  if (msg.room) {
    lobby.gameMode = msg.room.gameMode;
    lobby.difficulty = msg.room.difficulty;
    lobby.startStage = msg.room.startStage || 1;
    syncLobbyConfigUI();
  }
});

net.on('match_started', (msg) => {
  lobby.gameMode = msg.gameMode;
  lobby.difficulty = msg.difficulty;
  lobby.startStage = msg.startStage || 1;
  syncLobbyConfigUI();
  startGame({
    gameMode: msg.gameMode,
    difficulty: msg.difficulty,
    startStage: msg.startStage || 1,
    isCoop: true,
    playerSlot: net.slot, // 0 = 1P Left, 1 = 2P Right!
  });
});

net.on('room_closed', (msg) => {
  setLanError(msg.reason || '房间已关闭');
  returnToLobby();
});

net.on('disconnected', (msg) => {
  setLanError(msg.reason || '连接已断开');
  returnToLobby();
});

net.on('error', (message) => {
  setLanError(message);
});

// High-frequency gameplay relay between 1P (Host) and 2P (Guest)!
net.on('relay', (p) => {
  if (!p || !p.t) return;

  // 1. Teammate live turret aim / heat / firing sync (both directions!)
  if (p.t === 'p_state') {
    state.remote.aimTarget.set(p.ax, p.ay, p.az);
    state.remote.isFiring = Boolean(p.f);
    state.remote.heat = p.h || 0;
    state.remote.rpm = p.rpm || 0;
    return;
  }

  // 2. Teammate fired a pea! Render their muzzle flash, recoil, glowing pea & sound!
  if (p.t === 'pea_shot') {
    const remoteSide = state.playerSlot === 0 ? 1 : -1;
    gatlingPeas.fireSide(remoteSide, p.mode, p.rpmRatio || 0.5);
    const origin = new THREE.Vector3(p.ox, p.oy, p.oz);
    const dir = new THREE.Vector3(p.dx, p.dy, p.dz).normalize();
    vfx.spawnPea(origin, dir, {
      mode: p.mode,
      damage: getPeaDamage(),
      speed: p.mode === 'overdrive' ? 76 : 66,
      pierce: getPierceCount(),
      fireStacks: state.buffs.fire.timer > 0 ? state.buffs.fire.stacks : 0,
      iceStacks: state.buffs.ice.timer > 0 ? state.buffs.ice.stacks : 0,
      caliberScale: getCaliberScale(),
      owner: 'remote',
      // Host validates actual damage for remote (2P) peas; Guest renders Host's peas visually!
      visualOnly: !isAuthority(),
    });
    sound.playPeaShot(p.mode, p.rpmRatio || 0.5, remoteSide, getDamagePowerRatio());
    return;
  }

  // 3. Host -> Guest authoritative 20Hz world snapshot
  if (p.t === 'snap' && !isAuthority()) {
    zombies.syncFromSnapshot(p.z || []);
    supplies.syncFromSnapshot(p.s || []);
    state.hp = p.hp;
    state.maxHp = p.mhp;
    state.sun = p.sun;
    state.kills = p.kills;
    state.score = p.score;
    state.stage = p.stage;
    state.wave = p.wave;
    state.waveTitle = p.wt || state.waveTitle;
    state.remoteRemaining = p.rem || 0;
    if (p.upg) state.upgrades = p.upg;
    if (p.bf) {
      ['fire', 'ice', 'overdrive'].forEach((k) => {
        if (p.bf[k]) {
          state.buffs[k].stacks = p.bf[k][0] || 0;
          state.buffs[k].timer = p.bf[k][1] || 0;
        }
      });
    }
    updateHudNumbers();
    if (state.upgradeOpen) refreshUpgradeUI();
    return;
  }

  // 4. Host -> Guest instant hit/kill VFX & hitmarker confirmation for 2P's shots!
  if (p.t === 'z_hit' && !isAuthority()) {
    zombies.applyRemoteHit(p.id, { armorBroken: p.ab, dir: p.dir });
    if (p.pt) {
      const pt = new THREE.Vector3(p.pt[0], p.pt[1], p.pt[2]);
      if (p.armor === 'bucket') {
        vfx.spawnSparks(pt, new THREE.Vector3(0, 1, 0), { count: 8, color: '#ffbe40', speed: 10, gravity: 18 });
      } else {
        vfx.spawnPeaSplash(pt, p.mode, p.hs);
      }
    }
    return;
  }

  if (p.t === 'z_kill' && !isAuthority()) {
    const headPt = zombies.applyRemoteKill(p.id, {
      headshot: p.headshot,
      mode: p.mode,
      explosive: p.explosive,
      dir: p.dir,
    });
    const burstPt = headPt || (p.pos ? new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]) : null);
    if (burstPt) vfx.spawnDeathBurst(burstPt, { headshot: p.headshot, mode: p.mode });
    return;
  }

  if (p.t === 'hit_confirm' && !isAuthority()) {
    sound.playHit({ headshot: p.hs, armor: p.armor, kill: p.kill });
    flashHitmarker(p.kill ? 'kill' : p.hs ? 'crit' : 'normal');
    return;
  }

  // 5. Shared skills, buffs, upgrades, banners, pause, victory & gameover
  if (p.t === 'cherry') {
    executeCherryBombAt(new THREE.Vector3(p.x, p.y, p.z), { fromNetwork: true });
  } else if (p.t === 'jalapeno') {
    executeJalapenoAt(p.z, { fromNetwork: true });
  } else if (p.t === 'freeze_ult') {
    executeFreezeUltimate({ fromNetwork: true });
  } else if (p.t === 'supply_buff') {
    applySupplyBuffLocal(p.info, { broadcast: false });
  } else if (p.t === 'buy_upg' && isAuthority()) {
    buyUpgrade(p.key, { fromNetwork: true });
  } else if (p.t === 'upg_sync' && !isAuthority()) {
    state.sun = p.sun;
    state.hp = p.hp;
    state.maxHp = p.maxHp;
    state.upgrades = p.upgrades;
    sound.playPowerup();
    if (p.key) pulseQuickUpgradeChip(p.key, true);
    if (p.toastText) showQuickToast(p.toastText);
    refreshUpgradeUI();
    updateHudNumbers();
  } else if (p.t === 'banner') {
    showBanner(p.title, p.sub, { duration: p.duration, danger: p.danger, broadcast: false });
  } else if (p.t === 'pause') {
    setPaused(p.paused, { fromNetwork: true, byLabel: p.by || '' });
  } else if (p.t === 'wall_hit') {
    state.damageFlashTimer = 0.28;
    state.shakeAmount = Math.min(0.85, state.shakeAmount + 0.35);
    sound.playWallHit();
  } else if (p.t === 'victory') {
    state.kills = p.kills;
    state.score = p.score;
    triggerVictory({ fromNetwork: true });
  } else if (p.t === 'gameover') {
    state.stage = p.stage;
    state.wave = p.wave;
    state.kills = p.kills;
    state.score = p.score;
    triggerGameOver({ fromNetwork: true });
  } else if (p.t === 'rematch') {
    startGame({
      gameMode: p.gameMode,
      difficulty: p.difficulty,
      startStage: p.startStage,
      isCoop: true,
      playerSlot: net.slot,
    });
  }
});

// =========================================================================
// INPUT LISTENERS (POINTER LOCK + BULLETPROOF ESC PAUSE!)
// =========================================================================
document.addEventListener('pointerlockchange', () => {
  const wasLocked = state.pointerLocked;
  state.pointerLocked = document.pointerLockElement === canvas;

  // When player presses ESC while Pointer-Locked, browser releases lock & often swallows ESC keydown!
  if (wasLocked && !state.pointerLocked) {
    if (state.ignoreNextUnlockPause) {
      state.ignoreNextUnlockPause = false;
      return;
    }
    if (state.started && !state.gameOver && !state.victory && !state.paused && !state.upgradeOpen) {
      setPaused(true);
    }
  }
});

window.addEventListener('mousemove', (e) => {
  if (!state.started || state.paused || state.upgradeOpen || state.gameOver || state.victory) return;
  const sens = state.isZooming ? 0.00145 : 0.0022;

  if (state.pointerLocked) {
    state.targetYaw -= e.movementX * sens;
    state.targetPitch -= e.movementY * sens;
  } else {
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    state.targetYaw = -nx * 0.96;
    state.targetPitch = -0.12 - ny * 0.48;
  }

  state.targetYaw = THREE.MathUtils.clamp(state.targetYaw, -0.98, 0.98);
  state.targetPitch = THREE.MathUtils.clamp(state.targetPitch, -0.60, 0.34);
});

canvas.addEventListener('mousedown', (e) => {
  if (!state.started || state.paused || state.upgradeOpen || state.gameOver || state.victory) return;
  sound.init();
  if (!state.pointerLocked && e.button === 0) {
    requestSafePointerLock();
  }
  if (e.button === 0) state.isFiring = true;
  if (e.button === 2) state.isZooming = true;
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) state.isFiring = false;
  if (e.button === 2) state.isZooming = false;
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // Don't hijack typing inside room code input!
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

  const k = e.key.toLowerCase();

  if (k === 'escape' || k === 'p') {
    if (!state.started || state.gameOver || state.victory) return;
    e.preventDefault();
    if (state.upgradeOpen) {
      toggleUpgradeModal(false);
    } else {
      setPaused(!state.paused);
    }
    return;
  }

  if (k === 'b' || k === 'tab') {
    if (state.started && !state.gameOver && !state.victory) {
      e.preventDefault();
      if (state.paused) setPaused(false);
      toggleUpgradeModal();
    }
    return;
  }

  // Direct 1 / 2 / 3 / 4 Instant Upgrades (works mid-combat without opening B menu, and also inside B menu!)
  const quickUpgMap = { '1': 'rpm', '2': 'cooling', '3': 'damage', '4': 'repair' };
  if (quickUpgMap[k] && state.started && !state.gameOver && !state.victory && (!state.paused || state.upgradeOpen)) {
    e.preventDefault();
    buyUpgrade(quickUpgMap[k]);
    return;
  }

  if (state.paused || state.upgradeOpen) return;

  if (k === 'q' || k === ' ') {
    if (state.started && !state.gameOver && !state.victory) {
      e.preventDefault();
      triggerCherryBomb();
    }
  } else if (k === 'e') {
    triggerJalapenoLine();
  } else if (k === 'f') {
    triggerFreezeUltimate();
  } else if (k === 'r') {
    state.manualVenting = true;
  } else if (k === 'h') {
    state.pureHud = !state.pureHud;
    hudEl.classList.toggle('pure-mode', state.pureHud);
  } else if (k === 'm') {
    sound.setMuted(!sound.muted);
    document.getElementById('btn-mute').textContent = sound.muted ? '🔇' : '🔊';
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key.toLowerCase() === 'r') state.manualVenting = false;
});

// =========================================================================
// LOBBY, PAUSE & MODAL BUTTON BINDINGS
// =========================================================================
document.querySelectorAll('#play-tabs .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    lobby.playTab = btn.dataset.play;
    document.querySelectorAll('#play-tabs .seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
    soloPanelEl.classList.toggle('hidden', lobby.playTab !== 'solo');
    lanPanelEl.classList.toggle('hidden', lobby.playTab !== 'lan');
    if (lobby.playTab === 'lan') refreshLanDiscovery();
  });
});

document.querySelectorAll('#mode-choices .choice-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    lobby.gameMode = btn.dataset.mode;
    syncLobbyConfigUI();
    if (net.isHost()) net.updateLobby(lobby);
  });
});

document.querySelectorAll('#diff-choices .choice-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    lobby.difficulty = btn.dataset.diff;
    syncLobbyConfigUI();
    if (net.isHost()) net.updateLobby(lobby);
  });
});

document.querySelectorAll('#stage-choices .stage-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    lobby.startStage = Number(btn.dataset.stage) || 1;
    syncLobbyConfigUI();
    if (net.isHost()) net.updateLobby(lobby);
  });
});

document.getElementById('btn-start-solo').addEventListener('click', () => {
  startGame({
    gameMode: lobby.gameMode,
    difficulty: lobby.difficulty,
    startStage: lobby.startStage,
    isCoop: false,
    playerSlot: 0,
  });
});

document.getElementById('btn-create-room').addEventListener('click', () => {
  setLanError('');
  sound.init();
  net.createRoom({
    gameMode: lobby.gameMode,
    difficulty: lobby.difficulty,
    startStage: lobby.startStage,
  }).catch((err) => setLanError(err.message));
});

document.getElementById('btn-join-room').addEventListener('click', () => {
  const code = inputRoomCode.value.trim().toUpperCase();
  if (!code) {
    setLanError('请输入 4 位房间号，或直接点击下方局域网在线房间一键加入');
    return;
  }
  setLanError('');
  sound.init();
  net.joinRoom(code).catch((err) => setLanError(err.message));
});

document.getElementById('btn-refresh-rooms').addEventListener('click', () => refreshLanDiscovery());
document.getElementById('btn-copy-lan').addEventListener('click', () => {
  navigator.clipboard?.writeText(lobby.lanUrl).catch(() => {});
  const b = document.getElementById('btn-copy-lan');
  b.textContent = '已复制 ✓';
  setTimeout(() => { b.textContent = '复制'; }, 1400);
});

document.getElementById('btn-leave-room').addEventListener('click', () => {
  net.leaveRoom();
  syncLobbyView();
  refreshLanDiscovery();
});

document.getElementById('btn-lan-start').addEventListener('click', () => {
  if (!net.isHost()) return;
  net.startMatch({
    gameMode: lobby.gameMode,
    difficulty: lobby.difficulty,
    startStage: lobby.startStage,
  });
});

// Pause & HUD Buttons
document.getElementById('btn-pause-toggle').addEventListener('click', () => setPaused(!state.paused));
document.getElementById('btn-resume').addEventListener('click', () => setPaused(false));
document.getElementById('btn-pause-upgrade').addEventListener('click', () => {
  setPaused(false);
  toggleUpgradeModal(true);
});
document.getElementById('btn-pause-restart').addEventListener('click', () => {
  const cfg = {
    gameMode: state.gameMode,
    difficulty: state.difficulty,
    startStage: state.gameMode === 'campaign' ? state.stage : 1,
  };
  if (state.isCoop && net.isHost()) {
    net.sendRelay({ t: 'rematch', ...cfg });
  }
  startGame({ ...cfg, isCoop: state.isCoop, playerSlot: state.playerSlot });
});
document.getElementById('btn-pause-lobby').addEventListener('click', () => returnToLobby());

document.getElementById('btn-upgrade-toggle').addEventListener('click', () => toggleUpgradeModal());
document.getElementById('btn-close-upgrade').addEventListener('click', () => toggleUpgradeModal(false));
document.getElementById('btn-hud-toggle').addEventListener('click', () => {
  state.pureHud = !state.pureHud;
  hudEl.classList.toggle('pure-mode', state.pureHud);
});
document.getElementById('btn-mute').addEventListener('click', () => {
  sound.init();
  sound.setMuted(!sound.muted);
  document.getElementById('btn-mute').textContent = sound.muted ? '🔇' : '🔊';
});
document.querySelectorAll('.upg-item, .qupg-chip').forEach((btn) => {
  btn.addEventListener('click', () => buyUpgrade(btn.dataset.upg));
});

// Victory & Game Over Buttons
document.getElementById('btn-vic-endless').addEventListener('click', () => {
  const cfg = { gameMode: 'endless', difficulty: state.difficulty, startStage: 1 };
  if (state.isCoop && net.isHost()) net.sendRelay({ t: 'rematch', ...cfg });
  startGame({ ...cfg, isCoop: state.isCoop, playerSlot: state.playerSlot });
});
document.getElementById('btn-vic-replay').addEventListener('click', () => {
  const cfg = { gameMode: 'campaign', difficulty: state.difficulty, startStage: 1 };
  if (state.isCoop && net.isHost()) net.sendRelay({ t: 'rematch', ...cfg });
  startGame({ ...cfg, isCoop: state.isCoop, playerSlot: state.playerSlot });
});
document.getElementById('btn-vic-lobby').addEventListener('click', () => returnToLobby());

document.getElementById('btn-retry-same').addEventListener('click', () => {
  const cfg = {
    gameMode: state.gameMode,
    difficulty: state.difficulty,
    startStage: state.gameMode === 'campaign' ? state.stage : 1,
  };
  if (state.isCoop && net.isHost()) net.sendRelay({ t: 'rematch', ...cfg });
  startGame({ ...cfg, isCoop: state.isCoop, playerSlot: state.playerSlot });
});
document.getElementById('btn-go-lobby').addEventListener('click', () => returnToLobby());

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.setSize(w, h);
});

// Initialize lobby UI & periodic LAN room list refresh while on Start Screen
syncLobbyConfigUI();
refreshLanDiscovery();
setInterval(() => {
  if (!state.started && lobby.playTab === 'lan' && !net.isMultiplayer()) {
    refreshLanDiscovery();
  }
}, 4000);

// =========================================================================
// PROJECTILE SIMULATION & HIT DETECTION
// =========================================================================
function updateProjectilesAndHits(dt) {
  const peas = vfx.peas;
  const auth = isAuthority();

  for (let i = 0; i < peas.length; i++) {
    const p = peas[i];
    if (!p.active) continue;

    p.age += dt;
    if (p.age >= p.maxAge) {
      p.active = false;
      p.group.visible = false;
      continue;
    }

    p.prevPos.copy(p.pos);
    p.pos.addScaledVector(p.vel, dt);
    p.vel.y -= 2.8 * dt;
    p.group.position.copy(p.pos);

    // 1. Supply Crate Hit (Authoritative on Host/Solo; visual disappear on Guest)
    if (auth && !p.visualOnly) {
      const dropHit = supplies.testProjectileSegment(p.prevPos, p.pos);
      if (dropHit) {
        vfx.spawnSparks(dropHit.point, new THREE.Vector3(0, 1, 0), {
          count: 22,
          color: dropHit.info.color,
          speed: 12,
          gravity: 10,
        });
        if (p.owner === 'local') flashHitmarker('kill');
        else if (state.isCoop) net.sendRelay({ t: 'hit_confirm', hs: true, armor: 'none', kill: true });
        applySupplyBuffLocal(dropHit.info, { broadcast: true });
        p.active = false;
        p.group.visible = false;
        continue;
      }
    }

    // 2. Zombie Hit
    const zHit = zombies.testProjectileSegment(p.prevPos, p.pos);
    if (zHit && !p.hitIds.has(zHit.zombie.id)) {
      p.hitIds.add(zHit.zombie.id);

      if (auth && !p.visualOnly) {
        const velDir = p.vel.clone().normalize();
        const hadArmor = zHit.zombie.armorHp > 0;
        const res = zombies.damageZombie(zHit.zombie, p.damage, {
          headshot: zHit.headshot,
          impulseDir: velDir,
          mode: p.mode,
          iceStacks: p.iceStacks || 0,
        });
        const armorBroken = hadArmor && zHit.zombie.armorHp <= 0;

        // Stacked Fire Peas deal expanding AoE splash (even when combined with Ice & Overdrive!)
        if (p.fireStacks > 0) {
          const splashRad = 2.2 + p.fireStacks * 0.55;
          const splashMult = 0.42 + p.fireStacks * 0.14;
          const splashKills = zombies.applyAreaDamage(zHit.point, splashRad, p.damage * splashMult, {
            knockback: 4 + p.fireStacks * 1.4,
            mode: p.iceStacks > 0 ? 'frostfire' : 'fire',
            explosive: false,
          });
          splashKills.forEach((zk) => {
            registerKill(zk, false);
            if (state.isCoop) {
              net.sendRelay({
                t: 'z_kill',
                id: zk.id,
                headshot: false,
                mode: p.mode,
                explosive: false,
                dir: [velDir.x, velDir.y, velDir.z],
                pos: [zk.pos.x, zk.pos.y + 1.0, zk.pos.z],
              });
            }
          });
        }

        if (res.armorHit === 'bucket') {
          vfx.spawnSparks(zHit.point, velDir.clone().negate(), {
            count: 9,
            color: '#ffbe40',
            speed: 10.5,
            gravity: 18,
          });
        } else {
          vfx.spawnPeaSplash(zHit.point, p.mode, zHit.headshot);
        }

        // Send feedback to whoever fired the shot (1P local vs 2P remote!)
        if (p.owner === 'local') {
          sound.playHit({ headshot: zHit.headshot, armor: res.armorHit, kill: res.killed });
          flashHitmarker(res.killed ? 'kill' : zHit.headshot ? 'crit' : 'normal');
        } else if (state.isCoop) {
          net.sendRelay({ t: 'hit_confirm', hs: zHit.headshot, armor: res.armorHit, kill: res.killed });
        }

        if (res.killed) {
          const burstPt = res.headPopPoint || zHit.zombie.pos.clone().add(new THREE.Vector3(0, 1.15, 0));
          vfx.spawnDeathBurst(burstPt, { headshot: zHit.headshot || Boolean(res.headPopPoint), mode: p.mode });
          registerKill(zHit.zombie, zHit.headshot);
          if (state.isCoop) {
            net.sendRelay({
              t: 'z_kill',
              id: zHit.zombie.id,
              headshot: zHit.headshot,
              mode: p.mode,
              explosive: false,
              dir: [velDir.x, velDir.y, velDir.z],
              pos: [burstPt.x, burstPt.y, burstPt.z],
            });
          }
        } else if (state.isCoop) {
          net.sendRelay({
            t: 'z_hit',
            id: zHit.zombie.id,
            hs: zHit.headshot,
            armor: res.armorHit,
            ab: armorBroken,
            mode: p.mode,
            pt: [zHit.point.x, zHit.point.y, zHit.point.z],
            dir: [velDir.x, velDir.y, velDir.z],
          });
        }
      } else {
        // Guest visual pea stops cleanly with immediate client splash!
        vfx.spawnPeaSplash(zHit.point, p.mode, zHit.headshot);
      }

      if (p.pierce > 0) {
        p.pierce--;
      } else {
        p.active = false;
        p.group.visible = false;
        continue;
      }
    }

    // 3. Ground / Road / Sidewalk Impact
    if (p.pos.y <= 0.06) {
      const hitPt = p.pos.clone();
      hitPt.y = 0.06;
      const surface = hitPt.z < -18.0 && hitPt.z > -29.2
        ? (hitPt.z < -19.8 && hitPt.z > -26.8 ? 'asphalt' : 'concrete')
        : 'dirt';
      vfx.spawnSurfaceImpact(hitPt, surface, p.mode);
      p.active = false;
      p.group.visible = false;
      continue;
    }
  }
}

// =========================================================================
// MAIN 60 FPS SIMULATION & RENDER LOOP
// =========================================================================
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  nightWorld.update(elapsed);

  if (!state.started) {
    camera.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
    camera.rotation.x = -0.11 + Math.sin(elapsed * 0.4) * 0.025;
    camera.position.copy(CAM_BASE_POS);
    const previewTarget = computeCrosshairWorldTarget();
    gatlingPeas.update(dt, elapsed, previewTarget, 0, false);
    composer.render();
    return;
  }

  if (state.paused) {
    composer.render();
    return;
  }

  // =========================================================================
  // 1. CAMERA AIMING (ALIGNED TO SEAT: CENTER FOR SOLO, LEFT FOR 1P, RIGHT FOR 2P!)
  // =========================================================================
  const smoothRate = Math.min(1, dt * 24);
  state.yaw = THREE.MathUtils.lerp(state.yaw, state.targetYaw, smoothRate);
  state.pitch = THREE.MathUtils.lerp(state.pitch, state.targetPitch, smoothRate);

  const desiredFov = state.isZooming ? ZOOM_FOV : BASE_FOV;
  if (Math.abs(state.fov - desiredFov) > 0.05) {
    state.fov = THREE.MathUtils.lerp(state.fov, desiredFov, Math.min(1, dt * 12));
    camera.fov = state.fov;
    camera.updateProjectionMatrix();
  }

  state.shakeAmount = Math.max(0, state.shakeAmount - dt * 3.6);
  const shakeX = (Math.random() - 0.5) * state.shakeAmount * 0.026;
  const shakeY = (Math.random() - 0.5) * state.shakeAmount * 0.026;
  const shakeRoll = (Math.random() - 0.5) * state.shakeAmount * 0.022;

  const seatOffsetX = state.isCoop ? (state.playerSlot === 0 ? -0.34 : 0.34) : 0;
  const yawMag = Math.abs(state.yaw);
  camera.position.set(
    CAM_BASE_POS.x + seatOffsetX - state.yaw * 0.26 + shakeX * 0.5,
    CAM_BASE_POS.y + yawMag * 0.16 + shakeY * 0.5,
    CAM_BASE_POS.z - yawMag * 0.68
  );
  camera.rotation.set(state.pitch + shakeY, state.yaw + shakeX, shakeRoll);

  const aimPoint = computeCrosshairWorldTarget();

  // =========================================================================
  // 2. LOCAL TURRET FIRING, SPIN-UP, OVERHEAT & BARREL SMOKE
  // =========================================================================
  const diff = getDiffCfg();
  const mode = getActiveFireMode();
  const localSide = getLocalTurretSide(); // 0 = both (Solo), -1 = Left (1P), +1 = Right (2P)
  const canFire = state.isFiring && !state.overheated && !state.manualVenting && !state.gameOver && !state.victory && !state.upgradeOpen;
  const maxRpm = getMaxRpm();

  const hasOverdrive = state.buffs.overdrive.timer > 0 && state.buffs.overdrive.stacks > 0;
  const activeFireStacks = state.buffs.fire.timer > 0 ? state.buffs.fire.stacks : 0;
  const activeIceStacks = state.buffs.ice.timer > 0 ? state.buffs.ice.stacks : 0;

  if (canFire) {
    state.spinUp = Math.min(1, state.spinUp + dt * 1.65);
    const baseStartRpm = state.isCoop ? 920 : 1120;
    state.currentRpm = THREE.MathUtils.lerp(baseStartRpm, maxRpm, Math.pow(state.spinUp, 0.72));

    if (!hasOverdrive) {
      const coolFactor = getHeatBuildFactor() * diff.heatMult;
      state.heat = Math.min(1, state.heat + dt * 0.20 * coolFactor);
      if (state.heat >= 1) {
        state.overheated = true;
        state.isFiring = false;
        sound.playOverheat();
        showBanner('🔥 枪管过热！', '正在高压喷汽冷却（按 R 可随时手动散热）', { duration: 1.8, danger: true });
      }
    } else {
      state.heat = Math.max(0, state.heat - dt * 0.8);
    }

    const rps = state.currentRpm / 60;
    state.fireAccumulator += dt * rps;
    const shotsThisFrame = Math.min(10, Math.floor(state.fireAccumulator));
    state.fireAccumulator -= shotsThisFrame;

    for (let s = 0; s < shotsThisFrame; s++) {
      const rpmRatio = Math.max(0, Math.min(1, (state.currentRpm - 900) / 2600));
      const fired = localSide === 0
        ? gatlingPeas.fireNext(mode, rpmRatio)
        : gatlingPeas.fireSide(localSide, mode, rpmRatio);

      tmpMuzzleDir.copy(aimPoint).sub(fired.muzzlePos).normalize();
      const spreadScale = (state.isZooming ? 0.011 : 0.020) + state.spinUp * 0.014 + state.heat * 0.014;
      tmpMuzzleDir.x += (Math.random() - 0.5) * spreadScale;
      tmpMuzzleDir.y += (Math.random() - 0.5) * spreadScale;
      tmpMuzzleDir.z += (Math.random() - 0.5) * spreadScale * 0.4;
      tmpMuzzleDir.normalize();

      vfx.spawnPea(fired.muzzlePos, tmpMuzzleDir, {
        mode,
        damage: getPeaDamage(),
        speed: hasOverdrive ? 78 : 66,
        pierce: getPierceCount(),
        fireStacks: activeFireStacks,
        iceStacks: activeIceStacks,
        caliberScale: getCaliberScale(),
        owner: 'local',
        visualOnly: !isAuthority(),
      });

      // Relay shot over LAN so teammate sees our Gatling Pea blazing in real time!
      if (state.isCoop && net.hasPeer) {
        net.sendRelay({
          t: 'pea_shot',
          ox: Math.round(fired.muzzlePos.x * 100) / 100,
          oy: Math.round(fired.muzzlePos.y * 100) / 100,
          oz: Math.round(fired.muzzlePos.z * 100) / 100,
          dx: Math.round(tmpMuzzleDir.x * 1000) / 1000,
          dy: Math.round(tmpMuzzleDir.y * 1000) / 1000,
          dz: Math.round(tmpMuzzleDir.z * 1000) / 1000,
          mode,
          rpmRatio: Math.round(rpmRatio * 100) / 100,
        });
      }

      sound.playPeaShot(mode, rpmRatio, fired.side, getDamagePowerRatio());
      state.shakeAmount = Math.min(0.42, state.shakeAmount + 0.075 + rpmRatio * 0.045);
    }

    state.smokeEmitTimer += dt;
    if (state.smokeEmitTimer >= 0.068) {
      state.smokeEmitTimer = 0;
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      if (localSide === 0) {
        const [mL, mR] = gatlingPeas.getBothMuzzles();
        vfx.spawnBarrelSmoke(mL, fwd, { mode, intensity: 0.95 + state.heat * 0.45, side: -1 });
        vfx.spawnBarrelSmoke(mR, fwd, { mode, intensity: 0.95 + state.heat * 0.45, side: 1 });
      } else {
        const m = gatlingPeas.getMuzzle(localSide);
        vfx.spawnBarrelSmoke(m, fwd, { mode, intensity: 1.0 + state.heat * 0.45, side: localSide });
      }
    }
  } else {
    state.spinUp = Math.max(0, state.spinUp - dt * 2.8);
    state.currentRpm = THREE.MathUtils.lerp(state.currentRpm, 0, Math.min(1, dt * 8));
    state.fireAccumulator = 0;

    const coolMult = getCoolRateMult() / diff.heatMult;
    const baseCool = state.overheated ? 0.48 : state.manualVenting ? 0.68 : 0.30;
    state.heat = Math.max(0, state.heat - dt * baseCool * coolMult);
    if (state.overheated && state.heat <= 0.12) state.overheated = false;
  }

  // Barrel steam when hot
  if (state.heat > 0.36 || state.overheated || (state.manualVenting && state.heat > 0.05)) {
    state.steamEmitTimer += dt;
    const steamRate = state.overheated || state.manualVenting ? 0.042 : 0.095;
    if (state.steamEmitTimer >= steamRate) {
      state.steamEmitTimer = 0;
      const up = new THREE.Vector3(0, 1, 0);
      if (localSide === 0) {
        const [mL, mR] = gatlingPeas.getBothMuzzles();
        vfx.spawnBarrelSmoke(mL, up, { isSteam: true, intensity: 0.7 + state.heat * 0.6, side: -1 });
        vfx.spawnBarrelSmoke(mR, up, { isSteam: true, intensity: 0.7 + state.heat * 0.6, side: 1 });
      } else {
        const m = gatlingPeas.getMuzzle(localSide);
        vfx.spawnBarrelSmoke(m, up, { isSteam: true, intensity: 0.75 + state.heat * 0.6, side: localSide });
      }
    }
  }
  sound.updateSteam(state.heat, state.overheated || (state.manualVenting && state.heat > 0.08));

  // Remote teammate barrel smoke when firing in LAN Co-op!
  if (state.isCoop && net.hasPeer) {
    state.remote.smoothAim.lerp(state.remote.aimTarget, Math.min(1, dt * 16));
    if (state.remote.isFiring) {
      state.remote.smokeTimer += dt;
      if (state.remote.smokeTimer >= 0.075) {
        state.remote.smokeTimer = 0;
        const rSide = localSide < 0 ? 1 : -1;
        const rm = gatlingPeas.getMuzzle(rSide);
        const rFwd = state.remote.smoothAim.clone().sub(rm).normalize();
        vfx.spawnBarrelSmoke(rm, rFwd, { mode, intensity: 0.9, side: rSide });
      }
    }
  }

  // Update Left & Right Gatling Pea tracking independently in LAN Co-op, or unified in Solo!
  if (!state.isCoop) {
    gatlingPeas.update(dt, elapsed, aimPoint, state.heat, canFire);
  } else {
    const localState = { aimTarget: aimPoint, heat: state.heat, isFiring: canFire };
    const partnerState = {
      aimTarget: net.hasPeer ? state.remote.smoothAim : new THREE.Vector3(0, 1.5, -24),
      heat: state.remote.heat,
      isFiring: state.remote.isFiring,
    };
    if (state.playerSlot === 0) {
      gatlingPeas.updateIndependent(dt, elapsed, localState, partnerState);
    } else {
      gatlingPeas.updateIndependent(dt, elapsed, partnerState, localState);
    }
  }

  // =========================================================================
  // 3. WAVE DIRECTOR, SUPPLIES, ZOMBIES & NETWORK SYNC
  // =========================================================================
  if (isAuthority() && !state.gameOver && !state.victory) {
    if (state.waveQueue.length > 0) {
      state.waveSpawnTimer -= dt;
      if (state.waveSpawnTimer <= 0) {
        const progressScale = state.gameMode === 'campaign'
          ? 1 + (state.stage - 1) * 0.18 + state.stageWaveIdx * 0.08
          : 1 + (state.wave - 1) * 0.18;
        const spawnOpts = { hellMode: state.difficulty === 'hell', attackRateMult: diff.attackRateMult };

        // Multi-spawn burst squads on higher difficulties (up to 3 simultaneous zombies in Hell mode!)
        let batchCount = 1;
        if (Math.random() < (diff.burstChance || 0)) {
          batchCount = state.difficulty === 'hell' && Math.random() < 0.45 ? 3 : 2;
        }
        batchCount = Math.min(batchCount, state.waveQueue.length);

        for (let b = 0; b < batchCount; b++) {
          const nextType = state.waveQueue.shift();
          zombies.spawn(nextType, null, progressScale * diff.hpMult, null, diff.speedMult, spawnOpts);
        }

        state.waveSpawnTimer = state.waveInterval * (0.62 + Math.random() * 0.56);
        updateHudNumbers();
      }
    } else if (zombies.getLivingCount() === 0) {
      if (state.wavePauseTimer <= 0) {
        handleWaveCleared();
      } else {
        state.wavePauseTimer -= dt;
        if (state.wavePauseTimer <= 0 && !state.victory) {
          if (state.gameMode === 'campaign' && state.pendingNextStage) {
            state.stage++;
            state.stageWaveIdx = 0;
            state.wave++;
            state.pendingNextStage = false;
          } else if (state.gameMode === 'endless') {
            state.wave++;
          }
          startCurrentWave();
        }
      }
    }

    // Periodic Beach Head Parachute Supply Crates
    state.supplySpawnTimer -= dt;
    if (state.supplySpawnTimer <= 0 && supplies.drops.length < 2) {
      supplies.spawnDrop();
      state.supplySpawnTimer = 18 + Math.random() * 7;
      showBanner('🪂 空投补给降落中！', '任意队友击落空中补给箱即可全队生效！', {
        duration: 2.5,
        broadcast: true,
      });
    }
  }

  // Independent Stackable Supply Buff Timers
  ['fire', 'ice', 'overdrive'].forEach((k) => {
    const slot = state.buffs[k];
    if (slot.timer > 0) {
      slot.timer = Math.max(0, slot.timer - dt);
      if (slot.timer <= 0) slot.stacks = 0;
    }
  });
  if (state.cherryCd > 0) state.cherryCd = Math.max(0, state.cherryCd - dt);
  if (state.jalapenoCd > 0) state.jalapenoCd = Math.max(0, state.jalapenoCd - dt);
  if (state.freezeCd > 0) state.freezeCd = Math.max(0, state.freezeCd - dt);
  if (state.globalFreezeTimer > 0) {
    state.globalFreezeTimer = Math.max(0, state.globalFreezeTimer - dt);
  }
  freezeGlowEl.classList.toggle('active', state.globalFreezeTimer > 0);
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0) {
      state.combo = 0;
      hudComboEl.textContent = '';
    }
  }

  // Step projectiles, supplies, zombies, VFX
  updateProjectilesAndHits(dt);
  vfx.update(dt);

  const onCorpseImpact = (impactPos, scale) => {
    const surface = impactPos.z < -18.0 && impactPos.z > -29.2 ? 'asphalt' : 'dirt';
    vfx.spawnSurfaceImpact(impactPos.clone().setY(0.12), surface, 'normal');
    if (scale > 1.4) state.shakeAmount = Math.min(0.65, state.shakeAmount + 0.32);
  };

  if (isAuthority()) {
    supplies.update(dt);
    zombies.update(
      dt,
      (dmg) => {
        if (state.gameOver || state.victory) return;
        state.hp = Math.max(0, state.hp - dmg * diff.damageTakenMult);
        state.damageFlashTimer = 0.28;
        state.shakeAmount = Math.min(0.85, state.shakeAmount + 0.38);
        sound.playWallHit();
        if (state.isCoop) net.sendRelay({ t: 'wall_hit' });
        updateHudNumbers();
        if (state.hp <= 0) triggerGameOver();
      },
      onCorpseImpact
    );
  } else {
    supplies.updateGuest(dt);
    zombies.updateGuest(dt, onCorpseImpact);
  }

  // LAN 20Hz Network Synchronization
  if (state.isCoop && net.hasPeer) {
    state.peerStateSendTimer += dt;
    if (state.peerStateSendTimer >= 0.05) {
      state.peerStateSendTimer = 0;
      net.sendRelay({
        t: 'p_state',
        ax: Math.round(aimPoint.x * 100) / 100,
        ay: Math.round(aimPoint.y * 100) / 100,
        az: Math.round(aimPoint.z * 100) / 100,
        f: canFire ? 1 : 0,
        h: Math.round(state.heat * 100) / 100,
        rpm: Math.round(state.currentRpm),
      });
    }

    if (net.isHost()) {
      state.netSyncTimer += dt;
      if (state.netSyncTimer >= 0.055) {
        state.netSyncTimer = 0;
        net.sendRelay({
          t: 'snap',
          z: zombies.getSyncSnapshot(),
          s: supplies.getSyncSnapshot(),
          hp: Math.round(state.hp),
          mhp: state.maxHp,
          sun: state.sun,
          kills: state.kills,
          score: state.score,
          stage: state.stage,
          wave: state.wave,
          wt: state.waveTitle,
          rem: state.waveQueue.length + zombies.getLivingCount(),
          upg: state.upgrades,
          bf: {
            fire: [state.buffs.fire.stacks, Math.round(state.buffs.fire.timer * 10) / 10],
            ice: [state.buffs.ice.stacks, Math.round(state.buffs.ice.timer * 10) / 10],
            overdrive: [state.buffs.overdrive.stacks, Math.round(state.buffs.overdrive.timer * 10) / 10],
          },
        });
      }
    }
  }

  // =========================================================================
  // 4. UPDATE DYNAMIC RETICLE, HITMARKER & HUD VISUALS
  // =========================================================================
  reticleEl.classList.toggle('firing', canFire);
  reticleEl.classList.toggle('zooming', state.isZooming);
  const spreadPx = state.isZooming
    ? 5 + state.spinUp * 5
    : 7 + state.spinUp * 11 + state.heat * 8;
  reticleEl.style.setProperty('--spread', `${spreadPx.toFixed(1)}px`);

  if (state.hitmarkerTimer > 0) {
    state.hitmarkerTimer -= dt;
    if (state.hitmarkerTimer <= 0) hitmarkerEl.classList.remove('show');
  }

  const showHeatArc = state.heat > 0.28 || state.overheated;
  reticleHeatWrap.classList.toggle('hidden', !showHeatArc);
  reticleHeatFill.style.width = `${Math.round(state.heat * 100)}%`;
  overheatBadge.classList.toggle('hidden', !state.overheated);

  const displayRpm = canFire ? Math.round(state.currentRpm) : getMaxRpm();
  hudRpmEl.textContent = displayRpm;
  hudRpmEl.className = 'rpm-num' + (hasOverdrive ? ' overdrive' : state.heat > 0.65 ? ' hot' : '');
  hudHeatTextEl.textContent = hasOverdrive ? '∞ 液冷' : `${Math.round(state.heat * 100)}%`;
  hudHeatFillEl.style.width = hasOverdrive ? (canFire ? '24%' : '0%') : `${Math.round(state.heat * 100)}%`;

  // Render simultaneous stackable buff pills (Fire ×N + Ice ×N + Overdrive ×N!)
  const buffMeta = [
    { key: 'fire', label: '🔥 烈焰', cls: 'fire' },
    { key: 'ice', label: '❄️ 寒冰', cls: 'ice' },
    { key: 'overdrive', label: '⚡ 超频', cls: 'overdrive' },
  ];
  const activeBuffs = buffMeta.filter((b) => state.buffs[b.key].timer > 0 && state.buffs[b.key].stacks > 0);
  if (activeBuffs.length > 0) {
    buffBarEl.classList.remove('hidden');
    buffBarEl.innerHTML = activeBuffs
      .map((b) => {
        const s = state.buffs[b.key];
        return `<div class="buff-pill ${b.cls}"><span>${b.label}</span><span class="buff-stack">×${s.stacks}</span><strong>${s.timer.toFixed(1)}s</strong></div>`;
      })
      .join('');
    overdriveGlowEl.className = `active ${mode}`;
  } else {
    buffBarEl.classList.add('hidden');
    buffBarEl.innerHTML = '';
    overdriveGlowEl.className = '';
  }

  const cherryReady = state.cherryCd <= 0;
  skillCherryEl.className = `skill-chip ${cherryReady ? 'ready' : 'cooldown'}`;
  cdCherryEl.textContent = cherryReady ? '就绪' : `${Math.ceil(state.cherryCd)}s`;

  const jalReady = state.jalapenoCd <= 0;
  skillJalapenoEl.className = `skill-chip ${jalReady ? 'ready' : 'cooldown'}`;
  cdJalapenoEl.textContent = jalReady ? '就绪' : `${Math.ceil(state.jalapenoCd)}s`;

  const freezeActive = state.globalFreezeTimer > 0;
  const freezeReady = state.freezeCd <= 0;
  skillFreezeEl.className = `skill-chip ult-chip ${freezeActive ? 'active-ult' : freezeReady ? 'ready' : 'cooldown'}`;
  cdFreezeEl.textContent = freezeActive
    ? `冻结 ${state.globalFreezeTimer.toFixed(1)}s`
    : freezeReady
      ? '就绪'
      : `${Math.ceil(state.freezeCd)}s`;

  if (state.damageFlashTimer > 0) {
    state.damageFlashTimer = Math.max(0, state.damageFlashTimer - dt);
    damageFlashEl.style.opacity = (state.damageFlashTimer / 0.28).toFixed(2);
  } else {
    damageFlashEl.style.opacity = '0';
  }

  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) centerBannerEl.classList.add('hidden');
  }

  if (state.quickToastTimer > 0) {
    state.quickToastTimer -= dt;
    if (state.quickToastTimer <= 0) quickToastEl.classList.add('hidden');
  }

  if (state.isCoop && Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
    updateHudNumbers();
  }

  composer.render();
}

window.__pvzDemo = {
  state,
  lobby,
  net,
  startGame,
  setPaused,
  zombies,
  supplies,
  vfx,
};

animate();
