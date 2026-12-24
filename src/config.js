/**
 * Game Modes, Difficulty Presets & 5-Stage Night Campaign Definitions
 */

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    label: '简单',
    desc: '僵尸较脆 · 防线更厚 · 散热更快',
    hpMult: 0.76,
    speedMult: 0.86,
    countMult: 0.84,
    barricadeHp: 135,
    sunMult: 1.25,
    heatMult: 0.78,
    damageTakenMult: 0.72,
    spawnIntervalMult: 1.18,
  },
  normal: {
    id: 'normal',
    label: '普通',
    desc: '标准平衡体验 · 推荐默认',
    hpMult: 1.0,
    speedMult: 1.0,
    countMult: 1.0,
    barricadeHp: 100,
    sunMult: 1.0,
    heatMult: 1.0,
    damageTakenMult: 1.0,
    spawnIntervalMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: '困难',
    desc: '高压尸潮 · 铁桶巨人更早降临',
    hpMult: 1.38,
    speedMult: 1.16,
    countMult: 1.26,
    barricadeHp: 85,
    sunMult: 0.92,
    heatMult: 1.16,
    damageTakenMult: 1.32,
    spawnIntervalMult: 0.84,
  },
};

export const GAME_MODES = {
  campaign: {
    id: 'campaign',
    label: '闯关模式',
    desc: '5 大夜间防线关卡，逐关迎战巨人 Boss',
  },
  endless: {
    id: 'endless',
    label: '无尽模式',
    desc: '无限升级尸潮，挑战极限生存波次与最高分',
  },
};

/**
 * 5 Handcrafted Night Stages for Campaign Mode (each stage has 2–3 sub-waves!)
 */
export const CAMPAIGN_STAGES = [
  {
    stage: 1,
    name: '第 1 关 · 午夜前哨',
    subtitle: '侦察尸潮跨越马路，熟悉双联火力与空投补给',
    waves: [
      {
        title: '第 1 关 · 波次 1/2',
        interval: 1.65,
        zombies: ['browncoat', 'crawler', 'browncoat', 'browncoat', 'crawler', 'conehead', 'browncoat', 'browncoat'],
      },
      {
        title: '第 1 关 · 最终波！',
        danger: true,
        interval: 1.35,
        zombies: ['flag', 'browncoat', 'crawler', 'conehead', 'browncoat', 'crawler', 'conehead', 'browncoat', 'browncoat', 'conehead'],
      },
    ],
  },
  {
    stage: 2,
    name: '第 2 关 · 栅栏突袭',
    subtitle: '高速爬行僵尸与路障小队交替猛攻',
    waves: [
      {
        title: '第 2 关 · 波次 1/2',
        interval: 1.4,
        zombies: ['crawler', 'conehead', 'crawler', 'browncoat', 'conehead', 'crawler', 'buckethead', 'browncoat', 'crawler', 'conehead'],
      },
      {
        title: '第 2 关 · 一大波僵尸来袭！',
        danger: true,
        interval: 1.15,
        zombies: ['flag', 'crawler', 'conehead', 'buckethead', 'crawler', 'browncoat', 'conehead', 'crawler', 'buckethead', 'conehead', 'crawler', 'browncoat'],
      },
    ],
  },
  {
    stage: 3,
    name: '第 3 关 · 铁桶军团',
    subtitle: '重甲铁桶僵尸列阵推进，火花四溅的持久压制',
    waves: [
      {
        title: '第 3 关 · 波次 1/3',
        interval: 1.35,
        zombies: ['buckethead', 'browncoat', 'conehead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'browncoat', 'crawler'],
      },
      {
        title: '第 3 关 · 波次 2/3',
        interval: 1.15,
        zombies: ['flag', 'buckethead', 'conehead', 'crawler', 'buckethead', 'crawler', 'conehead', 'buckethead', 'browncoat', 'buckethead'],
      },
      {
        title: '第 3 关 · 最终重甲冲锋！',
        danger: true,
        interval: 1.0,
        zombies: ['flag', 'buckethead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead', 'conehead', 'buckethead', 'crawler', 'conehead'],
      },
    ],
  },
  {
    stage: 4,
    name: '第 4 关 · 尸潮狂澜',
    subtitle: '全兵种密集突进，巨人先遣首次现身！',
    waves: [
      {
        title: '第 4 关 · 波次 1/3',
        interval: 1.18,
        zombies: ['crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'browncoat', 'conehead', 'crawler', 'buckethead', 'conehead'],
      },
      {
        title: '第 4 关 · 波次 2/3',
        interval: 1.0,
        zombies: ['flag', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'conehead'],
      },
      {
        title: '第 4 关 · 巨人僵尸来袭！',
        danger: true,
        interval: 0.92,
        zombies: ['flag', 'gargantuar', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead'],
      },
    ],
  },
  {
    stage: 5,
    name: '第 5 关 · 巨人决战',
    subtitle: '午夜终极防线！击退双巨人与狂暴尸潮守住家园！',
    waves: [
      {
        title: '第 5 关 · 波次 1/3',
        interval: 1.05,
        zombies: ['flag', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'conehead', 'buckethead', 'crawler', 'conehead', 'buckethead'],
      },
      {
        title: '第 5 关 · 巨人先锋压境！',
        danger: true,
        interval: 0.92,
        zombies: ['gargantuar', 'buckethead', 'crawler', 'conehead', 'buckethead', 'crawler', 'buckethead', 'conehead', 'crawler', 'buckethead', 'conehead'],
      },
      {
        title: '第 5 关 · 终极双巨人决战！',
        danger: true,
        interval: 0.85,
        zombies: ['flag', 'gargantuar', 'buckethead', 'crawler', 'buckethead', 'conehead', 'gargantuar', 'crawler', 'buckethead', 'conehead', 'buckethead', 'crawler', 'buckethead'],
      },
    ],
  },
];

/**
 * Generates an Endless wave queue scaled by wave number & difficulty
 */
export function buildEndlessWave(waveNum, diffId = 'normal', isCoop = false) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  const coopBoost = isCoop ? 1.25 : 1.0;
  const total = Math.round((10 + waveNum * 5) * diff.countMult * coopBoost);
  const queue = [];

  for (let i = 0; i < total; i++) {
    if (i === Math.floor(total * 0.45)) {
      queue.push('flag');
      continue;
    }
    const bossStart = diffId === 'hard' ? 2 : 3;
    if (waveNum >= bossStart && i === total - 1) {
      queue.push('gargantuar');
      continue;
    }
    if (waveNum >= bossStart + 2 && i === Math.floor(total * 0.72)) {
      queue.push('gargantuar');
      continue;
    }

    const r = Math.random();
    const bucketProb = Math.min(0.38, (waveNum - 1) * 0.08 + (diffId === 'hard' ? 0.1 : 0));
    const coneProb = Math.min(0.35, 0.16 + waveNum * 0.04);
    const crawlerProb = 0.22;

    if (r < bucketProb) queue.push('buckethead');
    else if (r < bucketProb + coneProb) queue.push('conehead');
    else if (r < bucketProb + coneProb + crawlerProb) queue.push('crawler');
    else queue.push('browncoat');
  }

  return {
    title: `无尽模式 · 第 ${waveNum} 波`,
    danger: queue.includes('gargantuar'),
    interval: Math.max(0.45, (1.65 - waveNum * 0.11) * diff.spawnIntervalMult / (isCoop ? 1.15 : 1)),
    zombies: queue,
  };
}

/**
 * Adjusts a campaign wave queue for chosen difficulty & 2-player co-op scaling
 */
export function scaleCampaignWave(waveDef, diffId = 'normal', isCoop = false) {
  const diff = DIFFICULTIES[diffId] || DIFFICULTIES.normal;
  const coopBoost = isCoop ? 1.22 : 1.0;
  const list = [...waveDef.zombies];

  const mult = diff.countMult * coopBoost;
  if (mult > 1.05) {
    const extraCount = Math.round(list.length * (mult - 1));
    const pool = diffId === 'hard'
      ? ['buckethead', 'conehead', 'crawler']
      : ['browncoat', 'conehead', 'crawler'];
    for (let i = 0; i < extraCount; i++) {
      list.push(pool[i % pool.length]);
    }
  } else if (mult < 0.92 && list.length > 6) {
    const targetLen = Math.max(6, Math.round(list.length * mult));
    list.length = targetLen;
  }

  return {
    title: waveDef.title,
    danger: Boolean(waveDef.danger),
    interval: Math.max(0.55, waveDef.interval * diff.spawnIntervalMult / (isCoop ? 1.12 : 1)),
    zombies: list,
  };
}
