/**
 * Game Modes, 4-Tier Difficulty Presets (Easy / Normal / Hard / Hell)
 * & 5-Stage Night Campaign Definitions
 */

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: '简单',
    desc: '节奏适中 · 防线较厚 · 适合热身熟悉双联机枪',
    hpMult: 0.9,
    speedMult: 0.96,
    countMult: 1.0,
    barricadeHp: 120,
    sunMult: 1.15,
    heatMult: 0.88,
    damageTakenMult: 0.85,
    spawnIntervalMult: 0.95,
    burstChance: 0.1,
    eliteUpgradeChance: 0.0,
    attackRateMult: 1.0,
  },
  normal: {
    id: 'normal',
    label: '普通',
    desc: '高移速紧凑尸潮 · 考验压枪、散热与爆头节奏',
    hpMult: 1.18,
    speedMult: 1.15,
    countMult: 1.24,
    barricadeHp: 100,
    sunMult: 1.0,
    heatMult: 1.05,
    damageTakenMult: 1.1,
    spawnIntervalMult: 0.78,
    burstChance: 0.24,
    eliteUpgradeChance: 0.14,
    attackRateMult: 1.08,
  },
  hard: {
    id: 'hard',
    label: '困难',
    desc: '疾走狂潮 · 高护甲高伤害 · 必须精控过热与技能',
    hpMult: 1.56,
    speedMult: 1.34,
    countMult: 1.55,
    barricadeHp: 85,
    sunMult: 0.94,
    heatMult: 1.18,
    damageTakenMult: 1.4,
    spawnIntervalMult: 0.60,
    burstChance: 0.44,
    eliteUpgradeChance: 0.32,
    attackRateMult: 1.22,
  },
  hell: {
    id: 'hell',
    label: '地狱',
    desc: '血月炼狱 · 极速多路暴走 · 铁桶与巨人提前成群降临！',
    hpMult: 2.12,
    speedMult: 1.54,
    countMult: 1.98,
    barricadeHp: 75,
    sunMult: 0.96,
    heatMult: 1.26,
    damageTakenMult: 1.75,
    spawnIntervalMult: 0.44,
    burstChance: 0.68,
    eliteUpgradeChance: 0.52,
    attackRateMult: 1.38,
  },
};

export const GAME_MODES = {
  campaign: {
    id: 'campaign',
    label: '闯关模式',
    desc: '5 大夜间防线关卡，逐关迎战重甲与巨人 Boss',
  },
  endless: {
    id: 'endless',
    label: '无尽模式',
    desc: '无限递增狂暴尸潮，挑战极限坚守波次与最高分',
  },
};

/**
 * 5 Escalating Night Stages for Campaign Mode
 */
export const CAMPAIGN_STAGES = [
  {
    stage: 1,
    name: '第 1 关 · 午夜前哨',
    subtitle: '侦察尸潮高速跨过马路，抢占火力先机与空投补给',
    waves: [
      {
        title: '第 1 关 · 波次 1/2',
        interval: 1.35,
        zombies: ['browncoat', 'crawler', 'browncoat', 'conehead', 'crawler', 'browncoat', 'conehead', 'crawler', 'browncoat', 'conehead'],
      },
      {
        title: '第 1 关 · 最终波！',
        danger: true,
        interval: 1.08,
        zombies: ['flag', 'crawler', 'conehead', 'browncoat', 'crawler', 'buckethead', 'conehead', 'crawler', 'browncoat', 'conehead', 'crawler', 'browncoat'],
      },
    ],
  },
  {
    stage: 2,
    name: '第 2 关 · 栅栏突袭',
    subtitle: '高速爬行尸群与铁桶路障交替冲锋',
    waves: [
      {
        title: '第 2 关 · 波次 1/2',
        interval: 1.15,
        zombies: ['crawler', 'conehead', 'crawler', 'buckethead', 'conehead', 'crawler', 'browncoat', 'buckethead', 'crawler', 'conehead', 'crawler', 'conehead'],
      },
      {
        title: '第 2 关 · 一大波僵尸来袭！',
        danger: true,
        interval: 0.92,
        zombies: ['flag', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'conehead'],
      },
    ],
  },
  {
    stage: 3,
    name: '第 3 关 · 铁桶军团',
    subtitle: '重甲铁桶僵尸列阵压境，火星四溅的高压绞肉机',
    waves: [
      {
        title: '第 3 关 · 波次 1/3',
        interval: 1.1,
        zombies: ['buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'conehead', 'crawler'],
      },
      {
        title: '第 3 关 · 波次 2/3',
        interval: 0.92,
        zombies: ['flag', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler'],
      },
      {
        title: '第 3 关 · 最终重甲冲锋！',
        danger: true,
        interval: 0.82,
        zombies: ['flag', 'buckethead', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead'],
      },
    ],
  },
  {
    stage: 4,
    name: '第 4 关 · 尸潮狂澜',
    subtitle: '全兵种疾跑突进，巨人先锋破门而入！',
    waves: [
      {
        title: '第 4 关 · 波次 1/3',
        interval: 0.98,
        zombies: ['crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'conehead', 'crawler'],
      },
      {
        title: '第 4 关 · 波次 2/3',
        interval: 0.84,
        zombies: ['flag', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'buckethead'],
      },
      {
        title: '第 4 关 · 巨人僵尸来袭！',
        danger: true,
        interval: 0.76,
        zombies: ['flag', 'gargantuar', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead'],
      },
    ],
  },
  {
    stage: 5,
    name: '第 5 关 · 巨人决战',
    subtitle: '午夜终极炼狱！击退成群巨人与狂暴尸潮守住防线！',
    waves: [
      {
        title: '第 5 关 · 波次 1/3',
        interval: 0.86,
        zombies: ['flag', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead', 'crawler'],
      },
      {
        title: '第 5 关 · 巨人先锋压境！',
        danger: true,
        interval: 0.76,
        zombies: ['gargantuar', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'buckethead'],
      },
      {
        title: '第 5 关 · 终极双巨人决战！',
        danger: true,
        interval: 0.68,
        zombies: ['flag', 'gargantuar', 'buckethead', 'crawler', 'buckethead', 'conehead', 'gargantuar', 'crawler', 'buckethead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead'],
      },
    ],
  },
];

function promoteZombieForDifficulty(type, diff) {
  if (!diff.eliteUpgradeChance || type === 'gargantuar' || type === 'flag') return type;
  if (Math.random() >= diff.eliteUpgradeChance) return type;
  if (type === 'browncoat') return Math.random() < 0.55 ? 'conehead' : 'crawler';
  if (type === 'conehead') return 'buckethead';
  return type;
}

/**
 * Generates an Endless wave queue scaled steeply by wave number & difficulty (extra brutal in Hell!)
 */
export function buildEndlessWave(waveNum, diffId = 'normal', isCoop = false) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  const coopBoost = isCoop ? 1.28 : 1.0;
  const total = Math.round((12 + waveNum * 6) * diff.countMult * coopBoost);
  const queue = [];

  for (let i = 0; i < total; i++) {
    if (i === Math.floor(total * 0.4) || (diffId === 'hell' && i === Math.floor(total * 0.75))) {
      queue.push('flag');
      continue;
    }

    const bossStart = diffId === 'hell' ? 1 : diffId === 'hard' ? 2 : 3;
    if (waveNum >= bossStart && i === total - 1) {
      queue.push('gargantuar');
      continue;
    }
    if ((diffId === 'hell' && waveNum >= 2 && i === Math.floor(total * 0.55)) || (waveNum >= bossStart + 2 && i === Math.floor(total * 0.68))) {
      queue.push('gargantuar');
      continue;
    }
    if (diffId === 'hell' && waveNum >= 3 && i === Math.floor(total * 0.85)) {
      queue.push('gargantuar');
      continue;
    }

    const r = Math.random();
    const bucketProb = Math.min(0.48, 0.08 + (waveNum - 1) * 0.08 + (diffId === 'hell' ? 0.22 : diffId === 'hard' ? 0.12 : 0));
    const coneProb = Math.min(0.35, 0.18 + waveNum * 0.04);
    const crawlerProb = diffId === 'hell' ? 0.28 : 0.24;

    let zType = 'browncoat';
    if (r < bucketProb) zType = 'buckethead';
    else if (r < bucketProb + coneProb) zType = 'conehead';
    else if (r < bucketProb + coneProb + crawlerProb) zType = 'crawler';
    queue.push(promoteZombieForDifficulty(zType, diff));
  }

  return {
    title: diffId === 'hell' ? `🔥 地狱无尽 · 第 ${waveNum} 波` : `无尽模式 · 第 ${waveNum} 波`,
    danger: queue.includes('gargantuar') || diffId === 'hell',
    interval: Math.max(0.28, (1.35 - waveNum * 0.10) * diff.spawnIntervalMult / (isCoop ? 1.15 : 1)),
    zombies: queue,
  };
}

/**
 * Scales a campaign wave queue for chosen difficulty (Easy / Normal / Hard / Hell) & co-op
 */
export function scaleCampaignWave(waveDef, diffId = 'normal', isCoop = false, stageNum = 1, isFinalSubWave = false) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  const coopBoost = isCoop ? 1.25 : 1.0;
  const list = waveDef.zombies.map((t) => promoteZombieForDifficulty(t, diff));

  const mult = diff.countMult * coopBoost;
  if (mult > 1.05) {
    const extraCount = Math.round(list.length * (mult - 1));
    const pool = diffId === 'hell'
      ? ['buckethead', 'crawler', 'buckethead', 'conehead', 'crawler']
      : diffId === 'hard'
        ? ['buckethead', 'conehead', 'crawler']
        : ['conehead', 'crawler', 'browncoat'];
    for (let i = 0; i < extraCount; i++) {
      list.push(pool[i % pool.length]);
    }
  } else if (mult < 0.92 && list.length > 6) {
    list.length = Math.max(6, Math.round(list.length * mult));
  }

  // Hell Mode Special Escalation: early Gargantuar bosses & triple-boss Stage 5 finale!
  if (diffId === 'hell' && isFinalSubWave) {
    if (stageNum >= 2 && !list.includes('gargantuar')) {
      list.splice(Math.floor(list.length * 0.55), 0, 'gargantuar');
    } else if (stageNum >= 4) {
      list.push('gargantuar');
    }
  }
  if (diffId === 'hard' && isFinalSubWave && stageNum === 3 && !list.includes('gargantuar')) {
    list.push('gargantuar');
  }

  return {
    title: diffId === 'hell' ? `🔥 ${waveDef.title}` : waveDef.title,
    danger: Boolean(waveDef.danger) || diffId === 'hell',
    interval: Math.max(0.28, waveDef.interval * diff.spawnIntervalMult / (isCoop ? 1.14 : 1)),
    zombies: list,
  };
}
