import * as THREE from 'three';

const TYPE_CONFIG = {
  browncoat: {
    hp: 125,
    armorHp: 0,
    armorType: 'none',
    speed: 2.95,
    scale: 1.0,
    damage: 9,
    sun: 12,
    score: 100,
    crawler: false,
  },
  crawler: {
    hp: 90,
    armorHp: 0,
    armorType: 'none',
    speed: 4.35,
    scale: 0.9,
    damage: 8,
    sun: 15,
    score: 140,
    crawler: true,
  },
  conehead: {
    hp: 125,
    armorHp: 185,
    armorType: 'cone',
    speed: 2.8,
    scale: 1.02,
    damage: 11,
    sun: 22,
    score: 200,
    crawler: false,
  },
  buckethead: {
    hp: 140,
    armorHp: 360,
    armorType: 'bucket',
    speed: 2.65,
    scale: 1.04,
    damage: 14,
    sun: 35,
    score: 320,
    crawler: false,
  },
  flag: {
    hp: 170,
    armorHp: 0,
    armorType: 'none',
    speed: 3.55,
    scale: 1.04,
    damage: 12,
    sun: 30,
    score: 260,
    crawler: false,
    hasFlag: true,
  },
  gargantuar: {
    hp: 1900,
    armorHp: 0,
    armorType: 'none',
    speed: 1.85,
    scale: 2.05,
    damage: 28,
    sun: 130,
    score: 1200,
    crawler: false,
    isBoss: true,
  },
};

let nextZombieId = 1;

/**
 * Stylized 3D PVZ Zombie Manager with:
 * - Zero blind-spot spawning: ALL zombies (including crawlers!) emerge smoothly out of the moonlit mist
 *   beyond the central cemetery gate and advance cleanly across the street into the front yard barricade!
 * - Classic PVZ limb damage: loses left arm at <45% HP!
 * - Multi-stage articulated death choreography:
 *   1. Headshot / Gatling shred: head pops off spinning with burst particles; body staggers, knees buckle,
 *      arms flop limp, and torso crumples realistically backward onto the grass/asphalt with a thud bounce!
 *   2. High-impulse / Explosion blast: body launches in a ballistic arc with articulated flailing limbs,
 *      slams flat onto the ground with a skid & dust burst, then fades cleanly into night mist!
 */
export class ZombieManager {
  constructor(scene) {
    this.scene = scene;
    this.zombies = [];
    this.debris = [];

    this.geos = {
      head: new THREE.SphereGeometry(0.26, 16, 12),
      brow: new THREE.BoxGeometry(0.36, 0.08, 0.22),
      jaw: new THREE.BoxGeometry(0.28, 0.15, 0.22),
      tooth: new THREE.BoxGeometry(0.055, 0.055, 0.03),
      eye: new THREE.SphereGeometry(0.086, 10, 8),
      pupil: new THREE.SphereGeometry(0.030, 8, 6),
      torso: new THREE.BoxGeometry(0.50, 0.66, 0.30),
      shirt: new THREE.BoxGeometry(0.18, 0.42, 0.315),
      tie: new THREE.BoxGeometry(0.08, 0.38, 0.325),
      arm: new THREE.CylinderGeometry(0.072, 0.062, 0.58, 8),
      leg: new THREE.CylinderGeometry(0.092, 0.078, 0.64, 8),
      shoe: new THREE.BoxGeometry(0.19, 0.11, 0.30),
      cone: new THREE.ConeGeometry(0.26, 0.56, 12),
      coneBase: new THREE.BoxGeometry(0.48, 0.06, 0.48),
      bucket: new THREE.CylinderGeometry(0.26, 0.22, 0.40, 14),
      bucketRim: new THREE.TorusGeometry(0.26, 0.024, 6, 16),
      club: new THREE.CylinderGeometry(0.11, 0.07, 1.5, 8),
    };

    this.mats = {
      eyeWhite: new THREE.MeshBasicMaterial({ color: '#f4fae8' }),
      bossEye: new THREE.MeshBasicMaterial({ color: '#ff4824' }),
      pupil: new THREE.MeshBasicMaterial({ color: '#101214' }),
      shirt: new THREE.MeshStandardMaterial({ color: '#c8c3b4', roughness: 0.9 }),
      tie: new THREE.MeshStandardMaterial({ color: '#a82222', roughness: 0.75 }),
      pants: new THREE.MeshStandardMaterial({ color: '#2b3242', roughness: 0.92 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#261e1a', roughness: 0.85 }),
      cone: new THREE.MeshStandardMaterial({ color: '#e86a18', roughness: 0.55 }),
      coneStripe: new THREE.MeshStandardMaterial({ color: '#ececec', roughness: 0.5 }),
      bucket: new THREE.MeshStandardMaterial({ color: '#8f98a6', roughness: 0.36, metalness: 0.82 }),
      flagPole: new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.9 }),
      flagCloth: new THREE.MeshStandardMaterial({ color: '#b82424', roughness: 0.8, side: THREE.DoubleSide }),
      club: new THREE.MeshStandardMaterial({ color: '#59636e', roughness: 0.55, metalness: 0.45 }),
      iceBlock: new THREE.MeshStandardMaterial({
        color: '#88f2ff',
        emissive: new THREE.Color('#28b8e6'),
        emissiveIntensity: 0.55,
        roughness: 0.14,
        metalness: 0.15,
        transparent: true,
        opacity: 0.46,
      }),
    };
  }

  spawn(type = 'browncoat', spawnPos = null, waveScale = 1, forcedId = null, speedMult = 1.0, { hellMode = false, attackRateMult = 1.0 } = {}) {
    const cfg = TYPE_CONFIG[type] || TYPE_CONFIG.browncoat;
    const id = forcedId != null ? forcedId : nextZombieId++;
    const root = new THREE.Group();

    // Per-zombie skin & coat materials (also supports smooth alpha dissolve after death!)
    const skinMat = new THREE.MeshStandardMaterial({
      color: cfg.isBoss ? '#6d8060' : hellMode ? '#7a8a68' : '#859972',
      roughness: 0.82,
      emissive: new THREE.Color('#000000'),
      transparent: true,
      opacity: 1,
    });
    const coatMat = new THREE.MeshStandardMaterial({
      color: cfg.isBoss ? '#3b4a5e' : hellMode ? '#452b26' : '#4d3a2b',
      roughness: 0.9,
      emissive: new THREE.Color('#000000'),
      transparent: true,
      opacity: 1,
    });
    const pantsMat = this.mats.pants.clone();
    pantsMat.transparent = true;
    const shirtMat = this.mats.shirt.clone();
    shirtMat.transparent = true;
    const tieMat = this.mats.tie.clone();
    tieMat.transparent = true;
    const shoeMat = this.mats.shoe.clone();
    shoeMat.transparent = true;
    // Hell mode zombies glow with ominous fiery-red eyes in the dark!
    const baseEyeMat = (cfg.isBoss || hellMode) ? this.mats.bossEye : this.mats.eyeWhite;
    const eyeMat = baseEyeMat.clone();
    eyeMat.transparent = true;
    const pupilMat = this.mats.pupil.clone();
    pupilMat.transparent = true;

    const fadeMats = [skinMat, coatMat, pantsMat, shirtMat, tieMat, shoeMat, eyeMat, pupilMat];

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Translucent 3D Ice Encasement Block (revealed during the 5s Global Freeze Ultimate!)
    const iceCage = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.95, 0.82), this.mats.iceBlock);
    iceCage.position.set(0, 0.98, 0.04);
    iceCage.visible = false;
    root.add(iceCage);

    // Legs
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.68, 0);
    const lLegMesh = new THREE.Mesh(this.geos.leg, pantsMat);
    lLegMesh.position.y = -0.32;
    lLegMesh.castShadow = true;
    const lShoe = new THREE.Mesh(this.geos.shoe, shoeMat);
    lShoe.position.set(0, -0.63, 0.05);
    leftLeg.add(lLegMesh, lShoe);
    bodyPivot.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.68, 0);
    const rLegMesh = new THREE.Mesh(this.geos.leg, pantsMat);
    rLegMesh.position.y = -0.32;
    rLegMesh.castShadow = true;
    const rShoe = new THREE.Mesh(this.geos.shoe, shoeMat);
    rShoe.position.set(0, -0.63, 0.05);
    rightLeg.add(rLegMesh, rShoe);
    bodyPivot.add(rightLeg);

    // Torso (Classic brown blazer + white shirt + crimson red tie!)
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 1.02, 0);
    bodyPivot.add(torsoGroup);

    const torsoMesh = new THREE.Mesh(this.geos.torso, coatMat);
    torsoMesh.castShadow = true;
    torsoMesh.receiveShadow = true;
    torsoGroup.add(torsoMesh);

    const shirt = new THREE.Mesh(this.geos.shirt, shirtMat);
    shirt.position.set(0, 0.08, 0.01);
    torsoGroup.add(shirt);

    const tie = new THREE.Mesh(this.geos.tie, tieMat);
    tie.position.set(0, 0.04, 0.015);
    torsoGroup.add(tie);

    // Outstretched Zombie Arms
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.34, 0.24, 0.02);
    const lArmMesh = new THREE.Mesh(this.geos.arm, coatMat);
    lArmMesh.position.y = -0.24;
    lArmMesh.castShadow = true;
    const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.13), skinMat);
    lHand.position.y = -0.54;
    leftArm.add(lArmMesh, lHand);
    torsoGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.34, 0.24, 0.02);
    const rArmMesh = new THREE.Mesh(this.geos.arm, coatMat);
    rArmMesh.position.y = -0.24;
    rArmMesh.castShadow = true;
    const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, 0.13), skinMat);
    rHand.position.y = -0.54;
    rightArm.add(rArmMesh, rHand);
    torsoGroup.add(rightArm);

    if (cfg.hasFlag) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.85, 6), this.mats.flagPole);
      pole.position.set(0, -0.35, 0.22);
      pole.rotation.x = 0.65;
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.44), this.mats.flagCloth);
      cloth.position.set(0.34, 0.38, 0.58);
      cloth.rotation.y = 0.25;
      rightArm.add(pole, cloth);
    }

    if (cfg.isBoss) {
      const club = new THREE.Mesh(this.geos.club, this.mats.club);
      club.position.set(0, -0.62, 0.35);
      club.rotation.x = 1.05;
      rightArm.add(club);
    }

    // Sculpted Iconic PVZ Zombie Head
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.56, 0.06);
    torsoGroup.add(headGroup);

    const headMesh = new THREE.Mesh(this.geos.head, skinMat);
    headMesh.scale.set(0.92, 1.05, 0.96);
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    const brow = new THREE.Mesh(this.geos.brow, skinMat);
    brow.position.set(0, 0.145, 0.13);
    headGroup.add(brow);

    const jaw = new THREE.Mesh(this.geos.jaw, skinMat);
    jaw.position.set(0, -0.21, 0.08);
    headGroup.add(jaw);

    const toothL = new THREE.Mesh(this.geos.tooth, shirtMat);
    toothL.position.set(-0.055, -0.145, 0.195);
    const toothR = new THREE.Mesh(this.geos.tooth, shirtMat);
    toothR.position.set(0.055, -0.155, 0.195);
    headGroup.add(toothL, toothR);

    const eyeL = new THREE.Mesh(this.geos.eye, eyeMat);
    eyeL.position.set(-0.105, 0.04, 0.215);
    eyeL.scale.set(1.12, 1.15, 0.6);
    const eyeR = new THREE.Mesh(this.geos.eye, eyeMat);
    eyeR.position.set(0.105, 0.025, 0.215);
    eyeR.scale.set(0.92, 0.94, 0.6);

    const pupilL = new THREE.Mesh(this.geos.pupil, pupilMat);
    pupilL.position.set(-0.10, 0.04, 0.265);
    const pupilR = new THREE.Mesh(this.geos.pupil, pupilMat);
    pupilR.position.set(0.115, 0.02, 0.262);

    headGroup.add(eyeL, eyeR, pupilL, pupilR);

    // Armor attachments
    let armorMesh = null;
    if (cfg.armorType === 'cone') {
      armorMesh = new THREE.Group();
      const base = new THREE.Mesh(this.geos.coneBase, this.mats.cone);
      const cone = new THREE.Mesh(this.geos.cone, this.mats.cone);
      cone.position.y = 0.29;
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.175, 0.11, 12), this.mats.coneStripe);
      stripe.position.y = 0.26;
      armorMesh.add(base, cone, stripe);
      armorMesh.position.set(0.02, 0.27, -0.02);
      armorMesh.rotation.z = -0.14;
      armorMesh.rotation.x = -0.08;
      headGroup.add(armorMesh);
    } else if (cfg.armorType === 'bucket') {
      armorMesh = new THREE.Group();
      const b = new THREE.Mesh(this.geos.bucket, this.mats.bucket);
      b.castShadow = true;
      const rim = new THREE.Mesh(this.geos.bucketRim, this.mats.bucket);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = -0.19;
      armorMesh.add(b, rim);
      armorMesh.position.set(-0.02, 0.285, -0.02);
      armorMesh.rotation.z = 0.12;
      armorMesh.rotation.x = -0.14;
      headGroup.add(armorMesh);
    }

    root.scale.setScalar(cfg.scale);

    // ZERO-BLIND-SPOT SPAWNING: every zombie spawns cleanly inside the misty cemetery beyond the iron gate!
    const pos = spawnPos ? spawnPos.clone() : this._chooseSpawnPos(cfg.crawler);
    root.position.copy(pos);

    // Smooth emerge-from-mist / rise-from-grave transition over first 0.7s so zombies NEVER hard-pop!
    const fenceSide = Math.random() < 0.5 ? -1 : 1;
    const targetX = cfg.crawler
      ? fenceSide * (1.85 + Math.random() * 0.55) // Stays comfortably visible inside the front yard barricade!
      : (Math.random() - 0.5) * 4.2;

    this.scene.add(root);

    const zombie = {
      id,
      type,
      cfg,
      root,
      bodyPivot,
      iceCage,
      torsoGroup,
      headGroup,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      armorMesh,
      skinMat,
      coatMat,
      fadeMats,
      hp: cfg.hp * waveScale,
      maxHp: cfg.hp * waveScale,
      armorHp: cfg.armorHp * waveScale,
      armorType: cfg.armorType,
      speedMult,
      attackRateMult,
      hellMode,
      pos,
      netPos: pos.clone(),
      netYaw: 0,
      netAttacking: false,
      vel: new THREE.Vector3(),
      targetX,
      fenceSide,
      spawnAge: 0,
      walkPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      stagger: 0,
      chillTimer: 0,
      chillSlow: 0.45,
      freezeTimer: 0,
      attackCooldown: 0,
      lostArm: false,
      lostHead: false,
      dead: false,
      deathAge: 0,
      deathMode: 'crumple', // 'crumple' | 'blast'
      deathFallDir: 1,      // +1 = fall backward (-Z), -1 = fall forward
      deathSideTilt: 0,
      deathSlideVel: new THREE.Vector3(),
      deathBounceDone: false,
      deathDustFired: false,
    };

    this.zombies.push(zombie);
    return zombie;
  }

  /**
   * Every zombie—including fast crawlers—spawns far across the street beyond the iron cemetery gate
   * in the central sight cone (x in [-6.5, +6.5], z in [-33, -41]) so nothing EVER pops into a blind spot!
   */
  _chooseSpawnPos(isCrawler) {
    if (isCrawler) {
      // Crawlers emerge right through the central cemetery entrance before veering cleanly toward the side fence!
      const side = Math.random() < 0.5 ? -1 : 1;
      return new THREE.Vector3(side * (1.6 + Math.random() * 2.2), 0, -33.5 - Math.random() * 4.5);
    }
    const spreadX = (Math.random() - 0.5) * 8.2;
    return new THREE.Vector3(spreadX, 0, -32.5 - Math.random() * 7.5);
  }

  testProjectileSegment(prevPos, currPos) {
    let bestHit = null;
    let bestT = Infinity;

    const seg = new THREE.Vector3().subVectors(currPos, prevPos);
    const segLenSq = seg.lengthSq();
    if (segLenSq < 1e-8) return null;

    const headCenter = new THREE.Vector3();
    const bodyCenter = new THREE.Vector3();

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;

      const s = z.cfg.scale;
      const crouchY = z.cfg.crawler ? 0.58 : 1.0;

      headCenter.set(z.pos.x, z.pos.y + 1.56 * s * crouchY, z.pos.z + (z.cfg.crawler ? 0.42 : 0.08));
      const headRad = 0.40 * s;

      bodyCenter.set(z.pos.x, z.pos.y + 0.92 * s * crouchY, z.pos.z);
      const bodyRad = 0.54 * s;

      const tHead = this._segmentSphereT(prevPos, seg, segLenSq, headCenter, headRad);
      if (tHead !== null && tHead < bestT) {
        bestT = tHead;
        bestHit = {
          zombie: z,
          headshot: true,
          point: prevPos.clone().addScaledVector(seg, tHead),
        };
      }

      const tBody = this._segmentSphereT(prevPos, seg, segLenSq, bodyCenter, bodyRad);
      if (tBody !== null && tBody < bestT) {
        bestT = tBody;
        bestHit = {
          zombie: z,
          headshot: false,
          point: prevPos.clone().addScaledVector(seg, tBody),
        };
      }
    }

    return bestHit;
  }

  _segmentSphereT(p0, seg, segLenSq, center, radius) {
    const ocX = p0.x - center.x;
    const ocY = p0.y - center.y;
    const ocZ = p0.z - center.z;
    const proj = -(ocX * seg.x + ocY * seg.y + ocZ * seg.z) / segLenSq;
    const clamped = Math.max(0, Math.min(1, proj));
    const cx = p0.x + seg.x * clamped - center.x;
    const cy = p0.y + seg.y * clamped - center.y;
    const cz = p0.z + seg.z * clamped - center.z;
    if (cx * cx + cy * cy + cz * cz <= radius * radius) {
      return clamped;
    }
    return null;
  }

  damageZombie(z, amount, { headshot = false, impulseDir = null, mode = 'normal', iceStacks = 0, explosive = false } = {}) {
    if (z.dead) return { killed: false, armorHit: 'none', headPopPoint: null };

    let armorHit = 'none';
    // Frozen zombies take +40% brittle shatter damage!
    const freezeBonus = z.freezeTimer > 0 ? 1.4 : 1.0;
    let dmg = amount * (headshot ? 1.9 : 1.0) * freezeBonus;

    // Stacked Frost Peas apply deeper chill slow & longer duration (even simultaneously with Fire Peas!)
    const effectiveIce = iceStacks > 0 ? iceStacks : (mode === 'ice' ? 1 : 0);
    if (effectiveIce > 0) {
      z.chillTimer = Math.max(z.chillTimer, 3.8 + effectiveIce * 1.15);
      // 1 stack: 0.46x speed, 2: 0.38x, 3: 0.31x, 4: 0.25x, 5: 0.20x!
      const newMult = Math.max(0.20, 0.54 - effectiveIce * 0.075);
      z.chillSlow = z.chillTimer > 0 ? Math.min(z.chillSlow || 0.46, newMult) : newMult;
    }

    if (z.armorHp > 0) {
      armorHit = z.armorType;
      z.armorHp -= dmg;
      if (z.armorMesh) {
        z.armorMesh.rotation.x -= 0.14;
        z.armorMesh.rotation.z += (Math.random() - 0.5) * 0.22;
      }
      if (z.armorHp <= 0) {
        const overflow = -z.armorHp;
        z.armorHp = 0;
        z.armorType = 'none';
        this._popDetachedPart(z.headGroup, z.armorMesh, z.cfg.scale, impulseDir, 1.1);
        z.armorMesh = null;
        z.hp -= overflow * 0.6;
      }
    } else {
      z.hp -= dmg;
    }

    // Classic PVZ damage feedback: left arm pops off spinning when zombie drops below 45% HP!
    if (!z.lostArm && !z.cfg.isBoss && z.hp > 0 && z.hp < z.maxHp * 0.45) {
      z.lostArm = true;
      this._popDetachedPart(z.torsoGroup, z.leftArm, z.cfg.scale, impulseDir, 0.85);
    }

    // Balanced stagger & knockback so high-difficulty hordes actually press forward through gunfire!
    const hasArmor = z.armorHp > 0;
    z.hitFlash = 0.095;
    z.stagger = Math.min(0.55, z.stagger + (z.cfg.isBoss ? 0.03 : hasArmor ? 0.11 : 0.19));
    if (impulseDir) {
      const kb = z.cfg.isBoss ? 0.18 : hasArmor ? 0.36 : (mode === 'fire' ? 1.25 : 0.72);
      z.vel.x += impulseDir.x * kb;
      z.vel.z += impulseDir.z * kb;
    }

    if (z.hp <= 0) {
      const headPopPoint = this._killZombie(z, { headshot, impulseDir, mode, explosive });
      return { killed: true, armorHit, headPopPoint };
    }
    return { killed: false, armorHit, headPopPoint: null };
  }

  applyAreaDamage(center, radius, maxDamage, { knockback = 12, mode = 'fire', explosive = true } = {}) {
    const kills = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      const dist = z.pos.distanceTo(center);
      if (dist <= radius) {
        const falloff = 1 - (dist / radius) * 0.65;
        const dir = z.pos.clone().sub(center).setY(0.45).normalize();
        const res = this.damageZombie(z, maxDamage * falloff, {
          headshot: false,
          impulseDir: dir.multiplyScalar(knockback * falloff * 0.24),
          mode,
          explosive,
        });
        if (res.killed) kills.push(z);
      }
    }
    return kills;
  }

  /**
   * Detaches any limb, head, or armor mesh into realistic tumbling, bouncing physical debris!
   */
  _popDetachedPart(parentGroup, partMesh, worldScale, impulseDir, power = 1.0) {
    if (!parentGroup || !partMesh) return null;
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    partMesh.getWorldPosition(worldPos);
    partMesh.getWorldQuaternion(worldQuat);

    parentGroup.remove(partMesh);
    partMesh.position.copy(worldPos);
    partMesh.quaternion.copy(worldQuat);
    partMesh.scale.setScalar(worldScale);
    this.scene.add(partMesh);

    const v = new THREE.Vector3(
      (Math.random() - 0.5) * 4.4 * power,
      (4.2 + Math.random() * 2.8) * power,
      (-2.8 - Math.random() * 3.0) * power
    );
    if (impulseDir) {
      const n = impulseDir.clone().normalize();
      v.x += n.x * 3.6 * power;
      v.z += n.z * 3.6 * power;
    }

    this.debris.push({
      mesh: partMesh,
      vel: v,
      rot: new THREE.Vector3(
        (Math.random() - 0.5) * 15,
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 15
      ),
      age: 0,
      maxAge: 2.15,
      baseScale: worldScale,
    });
    return worldPos;
  }

  /**
   * Articulated, weighty PVZ-style death choreography:
   * - Headshot or lucky Gatling shred pops the head cleanly off while the body staggers & crumples flat!
   * - Explosions & heavy fire blasts launch the zombie in a flailing arc that slams flat and skids!
   */
  /**
   * Freezes EVERY living zombie on the entire map solid for `duration` seconds (5s Ultimate!)
   */
  freezeAll(duration = 5.0) {
    let count = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      z.freezeTimer = Math.max(z.freezeTimer, duration);
      z.chillTimer = Math.max(z.chillTimer, duration + 2.5);
      z.iceCage.visible = true;
      count++;
    }
    return count;
  }

  _killZombie(z, { headshot = false, impulseDir = null, mode = 'normal', explosive = false } = {}) {
    z.dead = true;
    z.freezeTimer = 0;
    if (z.iceCage) z.iceCage.visible = false;
    z.deathAge = 0;
    z.deathBounceDone = false;
    z.deathDustFired = false;
    z.deathSideTilt = (Math.random() - 0.5) * 0.42;

    // Pop remaining armor off on kill
    if (z.armorMesh) {
      this._popDetachedPart(z.headGroup, z.armorMesh, z.cfg.scale, impulseDir, 1.15);
      z.armorMesh = null;
    }

    // Pop head off cleanly on headshot, high-damage fire, or ~55% of Gatling kills (classic PVZ satisfaction!)
    let headPopPoint = null;
    const shouldPopHead = !z.cfg.isBoss && (headshot || explosive || Math.random() < 0.55);
    if (shouldPopHead && !z.lostHead) {
      z.lostHead = true;
      headPopPoint = this._popDetachedPart(
        z.torsoGroup,
        z.headGroup,
        z.cfg.scale,
        impulseDir,
        headshot ? 1.35 : 0.95
      );
    }

    const dir = impulseDir ? impulseDir.clone().setY(0).normalize() : new THREE.Vector3(0, 0, -1);

    if (explosive || (mode === 'fire' && !z.cfg.isBoss)) {
      // Dramatic blast launch with flailing articulated limbs!
      z.deathMode = 'blast';
      const power = explosive ? 9.2 : 5.6;
      z.deathSlideVel.set(
        dir.x * power + (Math.random() - 0.5) * 2.2,
        explosive ? 5.6 + Math.random() * 2.0 : 3.1 + Math.random() * 1.2,
        dir.z * power - 1.2
      );
    } else {
      // Weighty realistic stagger + knee-buckle + flat backward collapse!
      z.deathMode = 'crumple';
      const push = z.cfg.isBoss ? 1.6 : (headshot ? 3.8 : 2.9);
      z.deathSlideVel.set(
        dir.x * push + (Math.random() - 0.5) * 0.9,
        0,
        dir.z * push
      );
    }

    return headPopPoint;
  }

  getById(id) {
    for (let i = 0; i < this.zombies.length; i++) {
      if (this.zombies[i].id === id) return this.zombies[i];
    }
    return null;
  }

  /**
   * Compact snapshot emitted by Host (1P) at ~20Hz for smooth Guest (2P) interpolation
   */
  getSyncSnapshot() {
    const arr = [];
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i];
      if (z.dead) continue;
      const stopZ = z.cfg.isBoss ? -4.2 : -3.75;
      arr.push({
        id: z.id,
        t: z.type,
        x: Math.round(z.pos.x * 100) / 100,
        z: Math.round(z.pos.z * 100) / 100,
        ry: Math.round(z.root.rotation.y * 100) / 100,
        ahp: Math.round(z.armorHp),
        at: z.armorType,
        ch: z.chillTimer > 0 ? 1 : 0,
        fr: z.freezeTimer > 0 ? 1 : 0,
        arm: z.lostArm ? 1 : 0,
        atk: z.pos.z >= stopZ ? 1 : 0,
        hm: z.hellMode ? 1 : 0,
      });
    }
    return arr;
  }

  /**
   * Guest (2P): reconciles local zombie visual rigs against Host snapshot
   */
  syncFromSnapshot(list) {
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      seen.add(item.id);
      let z = this.getById(item.id);
      if (!z) {
        z = this.spawn(item.t, new THREE.Vector3(item.x, 0, item.z), 1, item.id, 1, { hellMode: Boolean(item.hm) });
        z.root.rotation.y = item.ry;
      }
      if (z.dead) continue;
      z.netPos.set(item.x, 0, item.z);
      z.netYaw = item.ry;
      z.netAttacking = Boolean(item.atk);
      z.chillTimer = item.ch ? 1.5 : 0;
      z.freezeTimer = item.fr ? 1.5 : 0;
      if (z.iceCage) z.iceCage.visible = Boolean(item.fr);

      // Sync armor pop on guest if host already stripped armor
      if (item.ahp <= 0 && z.armorMesh) {
        this._popDetachedPart(z.headGroup, z.armorMesh, z.cfg.scale, new THREE.Vector3(0, 0, -1), 1.0);
        z.armorMesh = null;
        z.armorHp = 0;
        z.armorType = 'none';
      } else {
        z.armorHp = item.ahp;
      }

      // Sync PVZ half-HP left arm pop on guest
      if (item.arm && !z.lostArm) {
        z.lostArm = true;
        this._popDetachedPart(z.torsoGroup, z.leftArm, z.cfg.scale, new THREE.Vector3(0, 0, -1), 0.85);
      }
    }

    // Remove stale living zombies no longer present on Host (if kill packet was skipped)
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (!z.dead && !seen.has(z.id) && z.spawnAge > 0.6) {
        this.scene.remove(z.root);
        z.fadeMats.forEach((m) => m.dispose());
        this.zombies.splice(i, 1);
      }
    }
  }

  /**
   * Guest (2P): trigger immediate hit flash/stagger or articulated death choreography from Host event!
   */
  applyRemoteHit(id, { armorBroken = false, dir = null } = {}) {
    const z = this.getById(id);
    if (!z || z.dead) return;
    z.hitFlash = 0.095;
    z.stagger = Math.min(0.65, z.stagger + 0.22);
    if (armorBroken && z.armorMesh) {
      const d = dir ? new THREE.Vector3(dir[0], dir[1], dir[2]) : new THREE.Vector3(0, 0, -1);
      this._popDetachedPart(z.headGroup, z.armorMesh, z.cfg.scale, d, 1.1);
      z.armorMesh = null;
    }
  }

  applyRemoteKill(id, { headshot = false, mode = 'normal', explosive = false, dir = null } = {}) {
    const z = this.getById(id);
    if (!z || z.dead) return null;
    const impulseDir = dir ? new THREE.Vector3(dir[0], dir[1], dir[2]) : new THREE.Vector3(0, 0, -1);
    return this._killZombie(z, { headshot, impulseDir, mode, explosive });
  }

  /**
   * Guest (2P): silky 60fps interpolation for living zombies + full local physics for death collapses & debris!
   */
  updateGuest(dt, onCorpseImpact = null) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      if (z.dead) {
        // Reuse exact same articulated death animation!
        this._stepDeadZombie(z, i, dt, onCorpseImpact);
        continue;
      }

      z.spawnAge += dt;
      if (z.spawnAge < 0.65) {
        const em = Math.min(1, z.spawnAge / 0.65);
        const sm = 1 - Math.pow(1 - em, 2.2);
        z.fadeMats.forEach((m) => { m.opacity = sm; });
        z.root.position.y = (1 - sm) * -0.9;
      } else {
        z.fadeMats.forEach((m) => { m.opacity = 1; });
        z.root.position.y = 0;
      }

      const lerpAlpha = Math.min(1, dt * 14);
      z.pos.lerp(z.netPos, lerpAlpha);
      z.root.position.x = z.pos.x;
      z.root.position.z = z.pos.z;
      z.root.rotation.y = THREE.MathUtils.lerp(z.root.rotation.y, z.netYaw, lerpAlpha);

      const frozen = z.freezeTimer > 0;
      const chilled = z.chillTimer > 0;
      const speedMult = frozen ? 0 : chilled ? 0.42 : 1.0;

      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
        const f = z.hitFlash / 0.095;
        z.skinMat.emissive.setRGB(f * 0.28, f * 0.36, f * 0.16);
        z.coatMat.emissive.setRGB(f * 0.22, f * 0.26, f * 0.12);
      } else if (frozen) {
        z.skinMat.emissive.setRGB(0.18, 0.62, 0.85);
        z.coatMat.emissive.setRGB(0.12, 0.46, 0.72);
      } else if (chilled) {
        z.skinMat.emissive.setRGB(0.08, 0.35, 0.52);
        z.coatMat.emissive.setRGB(0.05, 0.24, 0.38);
      } else {
        z.skinMat.emissive.setRGB(0, 0, 0);
        z.coatMat.emissive.setRGB(0, 0, 0);
      }
      z.stagger = Math.max(0, z.stagger - dt * 2.8);

      if (frozen) continue;

      if (!z.netAttacking) {
        z.walkPhase += dt * z.cfg.speed * (z.cfg.crawler ? 4.4 : 2.9) * speedMult;
        const sw = Math.sin(z.walkPhase);
        if (z.cfg.crawler) {
          z.bodyPivot.position.y = -0.32 + Math.abs(sw) * 0.08;
          z.bodyPivot.rotation.x = 0.68 - z.stagger * 0.65;
          z.bodyPivot.rotation.z = sw * 0.14;
          if (!z.lostArm) z.leftArm.rotation.x = -1.65 + sw * 0.65;
          z.rightArm.rotation.x = -1.65 - sw * 0.65;
          z.leftLeg.rotation.x = -sw * 0.75;
          z.rightLeg.rotation.x = sw * 0.75;
          z.headGroup.rotation.x = -0.55;
        } else {
          z.bodyPivot.position.y = Math.abs(sw) * 0.065;
          z.bodyPivot.rotation.x = 0.08 - z.stagger * 0.75;
          z.bodyPivot.rotation.z = sw * 0.095;
          z.leftLeg.rotation.x = sw * 0.58;
          z.rightLeg.rotation.x = -sw * 0.58;
          if (!z.lostArm) z.leftArm.rotation.x = -1.32 + Math.sin(z.walkPhase + 0.5) * 0.22;
          z.rightArm.rotation.x = -1.25 - Math.sin(z.walkPhase) * 0.22;
          z.headGroup.rotation.z = Math.sin(z.walkPhase * 0.5) * 0.14;
          z.headGroup.rotation.x = -z.stagger * 0.35;
        }
      } else {
        z.walkPhase += dt * 7.5 * speedMult;
        const atk = Math.sin(z.walkPhase);
        z.bodyPivot.rotation.x = 0.22 + atk * 0.24 - z.stagger * 0.5;
        if (!z.lostArm) z.leftArm.rotation.x = -1.75 + atk * 0.55;
        z.rightArm.rotation.x = -1.75 - atk * 0.55;
      }
    }

    this._stepDebris(dt);
  }

  _stepDeadZombie(z, index, dt, onCorpseImpact) {
    z.deathAge += dt;
    z.skinMat.emissive.multiplyScalar(0.8);
    z.coatMat.emissive.multiplyScalar(0.8);

    if (z.deathMode === 'crumple') {
      const t = z.deathAge;
      z.pos.x += z.deathSlideVel.x * dt;
      z.pos.z += z.deathSlideVel.z * dt;
      z.deathSlideVel.multiplyScalar(Math.pow(0.03, dt));

      if (t < 0.24) {
        const p = t / 0.24;
        z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -0.45, Math.min(1, dt * 16));
        z.bodyPivot.position.y = THREE.MathUtils.lerp(z.bodyPivot.position.y, -0.18 * p, Math.min(1, dt * 14));
        z.torsoGroup.rotation.x = -0.25 * p;
        if (!z.lostArm) {
          z.leftArm.rotation.x = THREE.MathUtils.lerp(z.leftArm.rotation.x, -2.55, Math.min(1, dt * 15));
          z.leftArm.rotation.z = THREE.MathUtils.lerp(z.leftArm.rotation.z, 0.55, Math.min(1, dt * 14));
        }
        z.rightArm.rotation.x = THREE.MathUtils.lerp(z.rightArm.rotation.x, -2.35, Math.min(1, dt * 15));
        z.rightArm.rotation.z = THREE.MathUtils.lerp(z.rightArm.rotation.z, -0.62, Math.min(1, dt * 14));
        z.leftLeg.rotation.x = THREE.MathUtils.lerp(z.leftLeg.rotation.x, 0.38, Math.min(1, dt * 14));
        z.rightLeg.rotation.x = THREE.MathUtils.lerp(z.rightLeg.rotation.x, -0.28, Math.min(1, dt * 14));
      } else {
        const fallT = Math.min(1, (t - 0.24) / 0.36);
        const easeFall = fallT * fallT;
        let bounce = 0;
        if (t >= 0.60 && t < 0.90) {
          const bt = (t - 0.60) / 0.30;
          bounce = Math.sin(bt * Math.PI) * 0.14 * (1 - bt);
        }
        if (t >= 0.60 && !z.deathDustFired) {
          z.deathDustFired = true;
          if (onCorpseImpact) onCorpseImpact(z.pos.clone(), z.cfg.scale);
        }

        const targetPitch = -Math.PI * 0.49 + bounce;
        z.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.45, targetPitch, easeFall);
        z.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, z.deathSideTilt, easeFall);
        z.bodyPivot.position.y = THREE.MathUtils.lerp(-0.18, 0.16 + bounce * 0.4, easeFall);
        z.torsoGroup.rotation.x = THREE.MathUtils.lerp(-0.25, 0.08, easeFall);
        if (!z.lostArm) {
          z.leftArm.rotation.x = THREE.MathUtils.lerp(-2.55, -0.35 - bounce * 2.5, easeFall);
          z.leftArm.rotation.z = THREE.MathUtils.lerp(0.55, 1.05, easeFall);
        }
        z.rightArm.rotation.x = THREE.MathUtils.lerp(-2.35, -0.55 - bounce * 2.5, easeFall);
        z.rightArm.rotation.z = THREE.MathUtils.lerp(-0.62, -1.18, easeFall);
        z.leftLeg.rotation.z = THREE.MathUtils.lerp(0, 0.22, easeFall);
        z.rightLeg.rotation.z = THREE.MathUtils.lerp(0, -0.25, easeFall);
        if (!z.lostHead) {
          z.headGroup.rotation.x = THREE.MathUtils.lerp(z.headGroup.rotation.x, -0.38, easeFall);
          z.headGroup.rotation.z = THREE.MathUtils.lerp(z.headGroup.rotation.z, z.deathSideTilt * 1.4, easeFall);
        }
      }
      z.root.position.copy(z.pos);
    } else {
      if (!z.deathBounceDone) {
        z.deathSlideVel.y -= 21 * dt;
        z.pos.addScaledVector(z.deathSlideVel, dt);
        z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -Math.PI * 0.48, Math.min(1, dt * 8));
        z.bodyPivot.rotation.z += z.deathSideTilt * 2.4 * dt;
        const flail = Math.sin(z.deathAge * 26);
        if (!z.lostArm) {
          z.leftArm.rotation.x = -2.2 + flail * 0.6;
          z.leftArm.rotation.z = 0.9;
        }
        z.rightArm.rotation.x = -2.2 - flail * 0.6;
        z.rightArm.rotation.z = -0.9;
        z.leftLeg.rotation.x = flail * 0.7;
        z.rightLeg.rotation.x = -flail * 0.7;

        if (z.pos.y <= 0.18 && z.deathSlideVel.y < 0) {
          z.pos.y = 0.18;
          if (!z.deathDustFired) {
            z.deathDustFired = true;
            if (onCorpseImpact) onCorpseImpact(z.pos.clone(), z.cfg.scale * 1.3);
          }
          if (Math.abs(z.deathSlideVel.y) > 2.2) {
            z.deathSlideVel.y *= -0.28;
            z.deathSlideVel.x *= 0.55;
            z.deathSlideVel.z *= 0.55;
          } else {
            z.deathSlideVel.y = 0;
            z.deathBounceDone = true;
          }
        }
      } else {
        z.pos.x += z.deathSlideVel.x * dt;
        z.pos.z += z.deathSlideVel.z * dt;
        z.deathSlideVel.multiplyScalar(Math.pow(0.015, dt));
        z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -Math.PI * 0.49, Math.min(1, dt * 12));
      }
      z.root.position.copy(z.pos);
    }

    if (z.deathAge > 1.85) {
      const fadeT = Math.min(1, (z.deathAge - 1.85) / 0.95);
      const alpha = 1 - fadeT;
      z.fadeMats.forEach((m) => { m.opacity = alpha; });
    }

    if (z.deathAge > 2.85) {
      this.scene.remove(z.root);
      z.fadeMats.forEach((m) => m.dispose());
      this.zombies.splice(index, 1);
    }
  }

  _stepDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.vel.y -= 19 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rot.x * dt;
      d.mesh.rotation.y += d.rot.y * dt;
      d.mesh.rotation.z += d.rot.z * dt;
      if (d.mesh.position.y < 0.18) {
        d.mesh.position.y = 0.18;
        d.vel.y *= -0.42;
        d.vel.x *= 0.68;
        d.vel.z *= 0.68;
        d.rot.multiplyScalar(0.62);
      }
      if (d.age > d.maxAge - 0.6) {
        const s = Math.max(0.01, (d.maxAge - d.age) / 0.6) * d.baseScale;
        d.mesh.scale.setScalar(s);
      }
      if (d.age > d.maxAge) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
  }

  getLivingCount() {
    let n = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      if (!this.zombies[i].dead) n++;
    }
    return n;
  }

  clearAll() {
    this.zombies.forEach((z) => {
      this.scene.remove(z.root);
      z.fadeMats.forEach((m) => m.dispose());
    });
    this.zombies = [];
    this.debris.forEach((d) => this.scene.remove(d.mesh));
    this.debris = [];
  }

  update(dt, onReachWall, onCorpseImpact = null) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];

      if (z.dead) {
        z.deathAge += dt;

        // Clear any remaining hitflash rapidly into darker lifeless tint
        z.skinMat.emissive.multiplyScalar(0.8);
        z.coatMat.emissive.multiplyScalar(0.8);

        if (z.deathMode === 'crumple') {
          // Stage 1 (0..0.24s): Violent stagger backward + knees buckle!
          // Stage 2 (0.24..0.62s): Accelerating realistic fall flat onto back (gravity easing)!
          // Stage 3 (0.62..0.85s): Weighty ground thud bounce + limbs splay limp!
          const t = z.deathAge;

          // Backward slide with ground friction
          z.pos.x += z.deathSlideVel.x * dt;
          z.pos.z += z.deathSlideVel.z * dt;
          z.deathSlideVel.multiplyScalar(Math.pow(0.03, dt));

          if (t < 0.24) {
            const p = t / 0.24;
            z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -0.45, Math.min(1, dt * 16));
            z.bodyPivot.position.y = THREE.MathUtils.lerp(z.bodyPivot.position.y, -0.18 * p, Math.min(1, dt * 14));
            z.torsoGroup.rotation.x = -0.25 * p;
            // Limbs fling backward in shock!
            if (!z.lostArm) {
              z.leftArm.rotation.x = THREE.MathUtils.lerp(z.leftArm.rotation.x, -2.55, Math.min(1, dt * 15));
              z.leftArm.rotation.z = THREE.MathUtils.lerp(z.leftArm.rotation.z, 0.55, Math.min(1, dt * 14));
            }
            z.rightArm.rotation.x = THREE.MathUtils.lerp(z.rightArm.rotation.x, -2.35, Math.min(1, dt * 15));
            z.rightArm.rotation.z = THREE.MathUtils.lerp(z.rightArm.rotation.z, -0.62, Math.min(1, dt * 14));
            z.leftLeg.rotation.x = THREE.MathUtils.lerp(z.leftLeg.rotation.x, 0.38, Math.min(1, dt * 14));
            z.rightLeg.rotation.x = THREE.MathUtils.lerp(z.rightLeg.rotation.x, -0.28, Math.min(1, dt * 14));
          } else {
            const fallT = Math.min(1, (t - 0.24) / 0.36);
            // Accelerating quadratic fall + crisp damped ground bounce!
            const easeFall = fallT * fallT;
            let bounce = 0;
            if (t >= 0.60 && t < 0.90) {
              const bt = (t - 0.60) / 0.30;
              bounce = Math.sin(bt * Math.PI) * 0.14 * (1 - bt);
            }
            if (t >= 0.60 && !z.deathDustFired) {
              z.deathDustFired = true;
              if (onCorpseImpact) onCorpseImpact(z.pos.clone(), z.cfg.scale);
            }

            const targetPitch = -Math.PI * 0.49 + bounce;
            z.bodyPivot.rotation.x = THREE.MathUtils.lerp(-0.45, targetPitch, easeFall);
            z.bodyPivot.rotation.z = THREE.MathUtils.lerp(0, z.deathSideTilt, easeFall);
            // Settle hip height flat onto dirt/asphalt (y ~ 0.18 above ground)
            z.bodyPivot.position.y = THREE.MathUtils.lerp(-0.18, 0.16 + bounce * 0.4, easeFall);

            // Floppy settled limbs splayed organically on the ground!
            z.torsoGroup.rotation.x = THREE.MathUtils.lerp(-0.25, 0.08, easeFall);
            if (!z.lostArm) {
              z.leftArm.rotation.x = THREE.MathUtils.lerp(-2.55, -0.35 - bounce * 2.5, easeFall);
              z.leftArm.rotation.z = THREE.MathUtils.lerp(0.55, 1.05, easeFall);
            }
            z.rightArm.rotation.x = THREE.MathUtils.lerp(-2.35, -0.55 - bounce * 2.5, easeFall);
            z.rightArm.rotation.z = THREE.MathUtils.lerp(-0.62, -1.18, easeFall);
            z.leftLeg.rotation.z = THREE.MathUtils.lerp(0, 0.22, easeFall);
            z.rightLeg.rotation.z = THREE.MathUtils.lerp(0, -0.25, easeFall);
            if (!z.lostHead) {
              z.headGroup.rotation.x = THREE.MathUtils.lerp(z.headGroup.rotation.x, -0.38, easeFall);
              z.headGroup.rotation.z = THREE.MathUtils.lerp(z.headGroup.rotation.z, z.deathSideTilt * 1.4, easeFall);
            }
          }

          z.root.position.copy(z.pos);
        } else {
          // Blast launch: arcing flight with flailing limbs, then hard flat ground slam & skid!
          if (!z.deathBounceDone) {
            z.deathSlideVel.y -= 21 * dt;
            z.pos.addScaledVector(z.deathSlideVel, dt);

            // Pitch smoothly back to horizontal mid-air while flailing limbs!
            z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -Math.PI * 0.48, Math.min(1, dt * 8));
            z.bodyPivot.rotation.z += z.deathSideTilt * 2.4 * dt;
            const flail = Math.sin(z.deathAge * 26);
            if (!z.lostArm) {
              z.leftArm.rotation.x = -2.2 + flail * 0.6;
              z.leftArm.rotation.z = 0.9;
            }
            z.rightArm.rotation.x = -2.2 - flail * 0.6;
            z.rightArm.rotation.z = -0.9;
            z.leftLeg.rotation.x = flail * 0.7;
            z.rightLeg.rotation.x = -flail * 0.7;

            if (z.pos.y <= 0.18 && z.deathSlideVel.y < 0) {
              z.pos.y = 0.18;
              if (!z.deathDustFired) {
                z.deathDustFired = true;
                if (onCorpseImpact) onCorpseImpact(z.pos.clone(), z.cfg.scale * 1.3);
              }
              if (Math.abs(z.deathSlideVel.y) > 2.2) {
                z.deathSlideVel.y *= -0.28;
                z.deathSlideVel.x *= 0.55;
                z.deathSlideVel.z *= 0.55;
              } else {
                z.deathSlideVel.y = 0;
                z.deathBounceDone = true;
              }
            }
          } else {
            // Brief dusty skid to a stop flat on the ground
            z.pos.x += z.deathSlideVel.x * dt;
            z.pos.z += z.deathSlideVel.z * dt;
            z.deathSlideVel.multiplyScalar(Math.pow(0.015, dt));
            z.bodyPivot.rotation.x = THREE.MathUtils.lerp(z.bodyPivot.rotation.x, -Math.PI * 0.49, Math.min(1, dt * 12));
          }
          z.root.position.copy(z.pos);
        }

        // Smooth ghostly alpha dissolve after lying defeated for 1.8s (zero awkward rigid sinking!)
        if (z.deathAge > 1.85) {
          const fadeT = Math.min(1, (z.deathAge - 1.85) / 0.95);
          const alpha = 1 - fadeT;
          z.fadeMats.forEach((m) => {
            m.opacity = alpha;
          });
        }

        if (z.deathAge > 2.85) {
          this.scene.remove(z.root);
          z.fadeMats.forEach((m) => m.dispose());
          this.zombies.splice(i, 1);
        }
        continue;
      }

      // =========================================================================
      // LIVING ZOMBIE MOVEMENT & SMOOTH EMERGE-FROM-MIST ENTRY
      // =========================================================================
      z.spawnAge += dt;
      if (z.spawnAge < 0.75) {
        const em = Math.min(1, z.spawnAge / 0.75);
        const smoothEm = 1 - Math.pow(1 - em, 2.2);
        z.fadeMats.forEach((m) => {
          m.opacity = smoothEm;
        });
        z.root.position.y = (1 - smoothEm) * -0.9;
      } else {
        z.fadeMats.forEach((m) => {
          m.opacity = 1;
        });
        z.root.position.y = z.pos.y;
      }

      const frozen = z.freezeTimer > 0;
      if (frozen) {
        z.freezeTimer = Math.max(0, z.freezeTimer - dt);
        if (z.iceCage) z.iceCage.visible = z.freezeTimer > 0;
      } else if (z.iceCage && z.iceCage.visible) {
        z.iceCage.visible = false;
      }

      const chilled = z.chillTimer > 0;
      if (chilled) {
        z.chillTimer = Math.max(0, z.chillTimer - dt);
      } else {
        z.chillSlow = 0.46;
      }
      const speedMult = frozen ? 0 : chilled ? (z.chillSlow || 0.44) : 1.0;

      if (z.hitFlash > 0) {
        z.hitFlash = Math.max(0, z.hitFlash - dt);
        const f = z.hitFlash / 0.095;
        z.skinMat.emissive.setRGB(f * 0.28, f * 0.36, f * 0.16);
        z.coatMat.emissive.setRGB(f * 0.22, f * 0.26, f * 0.12);
      } else if (frozen) {
        z.skinMat.emissive.setRGB(0.18, 0.62, 0.85);
        z.coatMat.emissive.setRGB(0.12, 0.46, 0.72);
      } else if (chilled) {
        z.skinMat.emissive.setRGB(0.08, 0.35, 0.52);
        z.coatMat.emissive.setRGB(0.05, 0.24, 0.38);
      } else {
        z.skinMat.emissive.setRGB(0, 0, 0);
        z.coatMat.emissive.setRGB(0, 0, 0);
      }

      z.stagger = Math.max(0, z.stagger - dt * 2.8);

      // Frozen solid! Completely immobilized & cannot attack the barricade for the full 5s!
      if (frozen) {
        z.root.position.x = z.pos.x;
        z.root.position.z = z.pos.z;
        continue;
      }

      // Stop right at the visible front yard barricade (z = -3.75) so NO zombie EVER hides under the window sill!
      const stopZ = z.cfg.isBoss ? -4.2 : -3.75;
      const reachedWall = z.pos.z >= stopZ;

      if (!reachedWall) {
        let desiredX = z.targetX;
        if (z.pos.z < -19.5) {
          // Cross cleanly through the open cemetery entrance and lit street
          desiredX = THREE.MathUtils.clamp(z.pos.x, -4.6, 4.6);
        } else {
          // Inside the front yard: keep every zombie comfortably visible inside the fence corridor!
          const yardT = Math.max(0, Math.min(1, (-z.pos.z - 3.3) / 14.5));
          const maxSafeX = THREE.MathUtils.lerp(2.45, 5.1, yardT);
          if (z.cfg.crawler) {
            // Crawlers sweep visibly along the inside of the left/right fence then angle cleanly toward the barricade
            desiredX = z.fenceSide * (maxSafeX - 0.35);
          } else {
            desiredX = THREE.MathUtils.clamp(z.targetX, -maxSafeX + 0.5, maxSafeX - 0.5);
          }
        }

        const dx = desiredX - z.pos.x;
        const dz = stopZ - z.pos.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const staggerResist = z.armorHp > 0 ? 0.22 : 0.42;
        const moveSpeed = z.cfg.speed * (z.speedMult || 1.0) * speedMult * (1 - z.stagger * staggerResist);

        z.pos.x += (dx / dist) * moveSpeed * dt;
        z.pos.z += (dz / dist) * moveSpeed * dt;

        // Knockback velocity decay
        z.pos.x += z.vel.x * dt;
        z.pos.z += z.vel.z * dt;
        z.vel.multiplyScalar(Math.pow(0.015, dt));

        if (z.pos.z > -18.0) {
          const yt = Math.max(0, Math.min(1, (-z.pos.z - 3.3) / 14.5));
          const limit = THREE.MathUtils.lerp(2.55, 5.3, yt);
          z.pos.x = THREE.MathUtils.clamp(z.pos.x, -limit, limit);
        }

        z.root.position.x = z.pos.x;
        z.root.position.z = z.pos.z;
        const faceYaw = Math.atan2(dx, dz);
        z.root.rotation.y = THREE.MathUtils.lerp(z.root.rotation.y, faceYaw, Math.min(1, dt * 8));

        z.walkPhase += dt * z.cfg.speed * (z.cfg.crawler ? 4.4 : 2.9) * speedMult;
        const sw = Math.sin(z.walkPhase);

        if (z.cfg.crawler) {
          z.bodyPivot.position.y = -0.32 + Math.abs(sw) * 0.08;
          z.bodyPivot.rotation.x = 0.68 - z.stagger * 0.65;
          z.bodyPivot.rotation.z = sw * 0.14;
          if (!z.lostArm) z.leftArm.rotation.x = -1.65 + sw * 0.65;
          z.rightArm.rotation.x = -1.65 - sw * 0.65;
          z.leftLeg.rotation.x = -sw * 0.75;
          z.rightLeg.rotation.x = sw * 0.75;
          z.headGroup.rotation.x = -0.55;
        } else {
          z.bodyPivot.position.y = Math.abs(sw) * 0.065;
          z.bodyPivot.rotation.x = 0.08 - z.stagger * 0.75;
          z.bodyPivot.rotation.z = sw * 0.095;
          z.leftLeg.rotation.x = sw * 0.58;
          z.rightLeg.rotation.x = -sw * 0.58;
          if (!z.lostArm) z.leftArm.rotation.x = -1.32 + Math.sin(z.walkPhase + 0.5) * 0.22;
          z.rightArm.rotation.x = -1.25 - Math.sin(z.walkPhase) * 0.22;
          z.headGroup.rotation.z = Math.sin(z.walkPhase * 0.5) * 0.14;
          z.headGroup.rotation.x = -z.stagger * 0.35;
        }
      } else {
        // Reached the visible front yard wooden barricade — attack!
        z.attackCooldown -= dt;
        z.walkPhase += dt * 7.5 * speedMult;
        const atk = Math.sin(z.walkPhase);
        z.bodyPivot.rotation.x = 0.22 + atk * 0.24 - z.stagger * 0.5;
        if (!z.lostArm) z.leftArm.rotation.x = -1.75 + atk * 0.55;
        z.rightArm.rotation.x = -1.75 - atk * 0.55;
        z.root.position.x = z.pos.x;
        z.root.position.z = z.pos.z;

        if (z.attackCooldown <= 0) {
          const baseCd = z.cfg.isBoss ? 1.35 : 0.95;
          z.attackCooldown = baseCd / (z.attackRateMult || 1.0);
          if (onReachWall) onReachWall(z.cfg.damage, z);
        }
      }
    }

    // Update popped flying heads, arms, cones & buckets physics debris with smooth shrink fade!
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.vel.y -= 19 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.rot.x * dt;
      d.mesh.rotation.y += d.rot.y * dt;
      d.mesh.rotation.z += d.rot.z * dt;
      if (d.mesh.position.y < 0.18) {
        d.mesh.position.y = 0.18;
        d.vel.y *= -0.42;
        d.vel.x *= 0.68;
        d.vel.z *= 0.68;
        d.rot.multiplyScalar(0.62);
      }
      if (d.age > d.maxAge - 0.6) {
        const s = Math.max(0.01, (d.maxAge - d.age) / 0.6) * d.baseScale;
        d.mesh.scale.setScalar(s);
      }
      if (d.age > d.maxAge) {
        this.scene.remove(d.mesh);
        this.debris.splice(i, 1);
      }
    }
  }
}
