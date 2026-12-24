import * as THREE from 'three';
import { createSmokePuffTexture, createGlowTexture } from './textures.js';

const UP = new THREE.Vector3(0, 1, 0);
const FWD = new THREE.Vector3(0, 0, 1);

/**
 * High-performance pooled VFX manager built for 1200–2400 RPM sustained fire:
 * - Motion-blurred glowing pea tracer streaks (normal / fire / ice / overdrive)
 * - Billowing volumetric gunsmoke & barrel steam clouds
 * - Bright orange-gold impact sparks (asphalt, concrete, iron buckets)
 * - Vibrant pea juice splatters & ground dirt puffs
 * - Cherry Bomb / Jalapeno fiery explosions + transient explosion lighting
 */
export class VFXManager {
  constructor(scene) {
    this.scene = scene;
    this.smokeTex = createSmokePuffTexture();
    this.glowTex = createGlowTexture();

    // =========================================================================
    // 1. POOLED HIGH-VELOCITY PEA PROJECTILES (sleek motion-blurred luminous tracers!)
    // =========================================================================
    this.peas = [];
    this.peaGeo = new THREE.SphereGeometry(0.068, 12, 10);
    this.peaHaloGeo = new THREE.PlaneGeometry(0.24, 0.85);

    this.peaMaterials = {
      normal: new THREE.MeshBasicMaterial({ color: '#8eff2c' }),
      fire: new THREE.MeshBasicMaterial({ color: '#ff8a1f' }),
      ice: new THREE.MeshBasicMaterial({ color: '#5eeeff' }),
      frostfire: new THREE.MeshBasicMaterial({ color: '#ff66e8' }),
      overdrive: new THREE.MeshBasicMaterial({ color: '#c8ff3d' }),
    };

    this.peaGlowColors = {
      normal: new THREE.Color('#6ee81c'),
      fire: new THREE.Color('#ff5a10'),
      ice: new THREE.Color('#38dcff'),
      frostfire: new THREE.Color('#ff4fd8'),
      overdrive: new THREE.Color('#b4ff29'),
    };

    const MAX_PEAS = 300;
    for (let i = 0; i < MAX_PEAS; i++) {
      const group = new THREE.Group();
      const core = new THREE.Mesh(this.peaGeo, this.peaMaterials.normal);
      // Sleek luminous motion-blur capsule (crisp near muzzle, blazing streak downrange!)
      core.scale.set(1.0, 1.0, 3.1);
      group.add(core);

      const haloMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#82f52a',
        transparent: true,
        opacity: 0.56,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.scale.set(0.36, 0.36, 1);
      group.add(halo);

      group.visible = false;
      scene.add(group);

      this.peas.push({
        active: false,
        group,
        core,
        halo,
        haloMat,
        pos: new THREE.Vector3(),
        prevPos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1.2,
        mode: 'normal',
        damage: 20,
        pierce: 0,
        fireStacks: 0,
        iceStacks: 0,
        owner: 'local',
        visualOnly: false,
        hitIds: new Set(),
      });
    }

    // =========================================================================
    // 2. BILLOWING BARREL GUNSMOKE & STEAM CLOUDS (Signature video effect!)
    // =========================================================================
    this.smokes = [];
    const MAX_SMOKE = 150;
    for (let i = 0; i < MAX_SMOKE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.smokeTex,
        color: '#d4dce6',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);

      this.smokes.push({
        active: false,
        sprite,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 1.4,
        startScale: 0.3,
        endScale: 2.0,
        peakOpacity: 0.35,
        rotSpeed: 0,
        baseColor: new THREE.Color('#cfd8e3'),
        tintColor: new THREE.Color('#c8ff82'),
        tintFade: 0,
      });
    }

    // =========================================================================
    // 3. BRIGHT IMPACT SPARKS & PEA JUICE SPLATTERS
    // =========================================================================
    this.sparks = [];
    const sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.26);
    const MAX_SPARKS = 220;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: '#ffba42',
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      scene.add(mesh);

      this.sparks.push({
        active: false,
        mesh,
        mat,
        vel: new THREE.Vector3(),
        age: 0,
        maxAge: 0.35,
        gravity: 16,
        stretch: 1,
      });
    }

    // =========================================================================
    // 4. SHOCKWAVES & EXPLOSION FLASHES (Cherry Bomb / Jalapeno)
    // =========================================================================
    this.shockwaves = [];
    this.explosionLight = new THREE.PointLight('#ff6a18', 0, 28, 1.4);
    this.explosionLight.position.set(0, 2, -12);
    scene.add(this.explosionLight);
    this.explosionLightLife = 0;

    // Flying Cherry Bomb projectiles in flight
    this.bombs = [];
  }

  spawnPea(origin, direction, { mode = 'normal', damage = 20, speed = 64, pierce = 0, fireStacks = 0, iceStacks = 0, caliberScale = 1.0, owner = 'local', visualOnly = false } = {}) {
    const p = this.peas.find((x) => !x.active);
    if (!p) return null;

    p.active = true;
    p.age = 0;
    p.maxAge = 1.15;
    p.mode = mode;
    p.damage = damage;
    p.pierce = pierce;
    p.fireStacks = fireStacks;
    p.iceStacks = iceStacks;
    p.owner = owner;
    p.visualOnly = visualOnly;
    p.hitIds.clear();

    p.pos.copy(origin);
    p.prevPos.copy(origin);
    p.vel.copy(direction).normalize().multiplyScalar(speed);

    p.core.material = this.peaMaterials[mode] || this.peaMaterials.normal;
    const isBig = mode === 'fire' || mode === 'frostfire';
    // Visually scale up pea caliber & halo as Damage Level upgrades (Lv.1 -> Lv.10 feels visibly mighty!)
    const cal = Math.max(1.0, Math.min(1.85, caliberScale));
    const widthScale = (isBig ? 1.22 : 1.0) * cal;
    const lenScale = (mode === 'overdrive' || mode === 'frostfire' ? 4.3 : 3.2) * (0.9 + cal * 0.25);
    p.core.scale.set(widthScale, widthScale, lenScale);
    p.haloMat.color.copy(this.peaGlowColors[mode] || this.peaGlowColors.normal);
    p.halo.scale.setScalar((isBig ? 0.58 : mode === 'overdrive' ? 0.46 : 0.36) * cal);

    p.group.position.copy(origin);
    p.group.quaternion.setFromUnitVectors(FWD, direction.clone().normalize());
    p.group.visible = true;
    return p;
  }

  /**
   * Emits soft translucent wispy gunsmoke/steam from Gatling Pea muzzles without blocking the center crosshair
   */
  spawnBarrelSmoke(origin, forwardDir, { mode = 'normal', isSteam = false, intensity = 1, side = 0 } = {}) {
    const s = this.smokes.find((x) => !x.active);
    if (!s) return;

    s.active = true;
    s.age = 0;
    s.maxAge = isSteam ? 0.85 + Math.random() * 0.45 : 0.72 + Math.random() * 0.48;
    s.startScale = isSteam ? 0.20 : 0.22;
    s.endScale = isSteam ? 1.05 + Math.random() * 0.42 : 1.18 + Math.random() * 0.52;
    s.peakOpacity = (isSteam ? 0.14 : 0.13) * intensity;
    s.rotSpeed = (Math.random() - 0.5) * 1.4;
    s.mat.rotation = Math.random() * Math.PI * 2;

    s.sprite.position.copy(origin);
    s.sprite.position.x += (Math.random() - 0.5) * 0.12;
    s.sprite.position.y += (Math.random() - 0.5) * 0.08;
    s.sprite.position.z += (Math.random() - 0.5) * 0.10;

    if (isSteam) {
      s.vel.set(
        side * 0.35 + (Math.random() - 0.5) * 0.4,
        1.15 + Math.random() * 0.65,
        (Math.random() - 0.5) * 0.32
      );
      s.baseColor.set('#c4ceda');
      s.tintColor.set('#dfe7f0');
      s.tintFade = 0;
    } else {
      const fwdSpeed = 1.8 + Math.random() * 1.4;
      s.vel.copy(forwardDir).multiplyScalar(fwdSpeed);
      // Billow gently outward & upward away from the exact center crosshair!
      s.vel.x += side * (0.65 + Math.random() * 0.45) + (Math.random() - 0.5) * 0.65;
      s.vel.y += 0.95 + Math.random() * 0.85;

      s.baseColor.set(mode === 'frostfire' ? '#b89ec8' : mode === 'fire' ? '#a89282' : mode === 'ice' ? '#a8d4e5' : '#b2bcc8');
      s.tintColor.set(
        mode === 'frostfire' ? '#ff70eb' : mode === 'fire' ? '#ff8e36' : mode === 'ice' ? '#7ce8ff' : '#a8f260'
      );
      s.tintFade = 0.35;
    }

    s.sprite.scale.setScalar(s.startScale);
    s.mat.opacity = 0;
    s.sprite.visible = true;
  }

  /**
   * Bright golden-orange ricochet/metallic sparks (exact match to road & armor hits in video!)
   */
  spawnSparks(origin, normal, { count = 7, color = '#ffbe4a', speed = 9, gravity = 18 } = {}) {
    let spawned = 0;
    for (let i = 0; i < this.sparks.length && spawned < count; i++) {
      const sp = this.sparks[i];
      if (sp.active) continue;
      sp.active = true;
      sp.age = 0;
      sp.maxAge = 0.16 + Math.random() * 0.24;
      sp.gravity = gravity;
      sp.stretch = 0.75 + Math.random() * 0.9;

      sp.mesh.position.copy(origin);
      const spread = new THREE.Vector3(
        (Math.random() - 0.5) * 1.6,
        0.35 + Math.random() * 1.2,
        (Math.random() - 0.5) * 1.6
      );
      if (normal) spread.addScaledVector(normal, 0.9);
      spread.normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.85));
      sp.vel.copy(spread);

      sp.mat.color.set(color);
      sp.mat.opacity = 1;
      sp.mesh.scale.set(1, 1, sp.stretch);
      sp.mesh.visible = true;
      spawned++;
    }
  }

  /**
   * Vibrant pea splash droplets on zombie impact
   */
  spawnPeaSplash(origin, mode = 'normal', headshot = false) {
    const color = mode === 'frostfire'
      ? '#ff70e8'
      : mode === 'fire'
        ? '#ff8624'
        : mode === 'ice'
          ? '#7cf5ff'
          : headshot
            ? '#d6ff4d'
            : '#8de82e';
    this.spawnSparks(origin, UP, {
      count: headshot ? 11 : 6,
      color,
      speed: headshot ? 8.5 : 5.8,
      gravity: 14,
    });
    if (mode === 'fire') {
      this.spawnBarrelSmoke(origin, UP, { mode: 'fire', isSteam: false, intensity: 0.7 });
    }
  }

  /**
   * Dramatic kill burst: ghostly green-gray mist puff + juicy splash sparks on zombie death!
   */
  spawnDeathBurst(origin, { headshot = false, mode = 'normal' } = {}) {
    this.spawnSparks(origin, UP, {
      count: headshot ? 18 : 12,
      color: mode === 'fire' ? '#ff8a24' : mode === 'ice' ? '#70f2ff' : headshot ? '#e6ff54' : '#95f03a',
      speed: headshot ? 9.5 : 6.8,
      gravity: 16,
    });
    for (let k = 0; k < 3; k++) {
      const s = this.smokes.find((x) => !x.active);
      if (!s) break;
      s.active = true;
      s.age = 0;
      s.maxAge = 0.65 + Math.random() * 0.3;
      s.startScale = 0.35;
      s.endScale = 1.65 + Math.random() * 0.55;
      s.peakOpacity = 0.28;
      s.rotSpeed = (Math.random() - 0.5) * 2.2;
      s.sprite.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.4));
      s.vel.set((Math.random() - 0.5) * 1.4, 1.1 + Math.random() * 1.0, (Math.random() - 0.5) * 1.4);
      s.baseColor.set(mode === 'fire' ? '#5e453b' : '#586e54');
      s.tintColor.set(mode === 'fire' ? '#ff7c22' : '#96eb52');
      s.tintFade = 0.55;
      s.sprite.visible = true;
    }
  }

  /**
   * Ground impact dust + orange ricochet sparks on asphalt/concrete/dirt
   */
  spawnSurfaceImpact(origin, surface = 'dirt', mode = 'normal') {
    if (surface === 'asphalt' || surface === 'concrete') {
      this.spawnSparks(origin, UP, {
        count: 8,
        color: mode === 'ice' ? '#8ef4ff' : '#ffc34d',
        speed: 9.5,
        gravity: 20,
      });
    } else {
      this.spawnSparks(origin, UP, {
        count: 5,
        color: mode === 'fire' ? '#ff9436' : '#a8e84c',
        speed: 5.5,
        gravity: 16,
      });
    }

    // Small dust puff
    const s = this.smokes.find((x) => !x.active);
    if (s) {
      s.active = true;
      s.age = 0;
      s.maxAge = 0.52;
      s.startScale = 0.22;
      s.endScale = 0.95;
      s.peakOpacity = 0.28;
      s.rotSpeed = (Math.random() - 0.5) * 2;
      s.sprite.position.copy(origin).add(new THREE.Vector3(0, 0.1, 0));
      s.vel.set((Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7);
      s.baseColor.set(surface === 'dirt' ? '#7a6852' : '#9ea6b2');
      s.tintColor.set('#ffffff');
      s.tintFade = 0;
      s.sprite.visible = true;
    }
  }

  /**
   * Dramatic Global 5-Second Absolute-Zero Freeze Ultimate VFX!
   * Sweeps an expanding arctic shockwave across the whole battlefield + crystalline snow mist & light flash!
   */
  spawnGlobalFreeze() {
    this.explosionLight.position.set(0, 5.5, -16);
    this.explosionLight.color.set('#58e8ff');
    this.explosionLight.intensity = 34;
    this.explosionLightLife = 0.72;

    // Twin expanding ground frost shockwaves sweeping the entire yard & road!
    [0.0, 0.14].forEach((offset, idx) => {
      const ringGeo = new THREE.RingGeometry(0.6, 1.45, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? '#8ef6ff' : '#d6fcff',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.18 + offset, -6.5);
      this.scene.add(ring);
      this.shockwaves.push({
        mesh: ring,
        mat: ringMat,
        age: 0,
        maxAge: idx === 0 ? 0.75 : 0.95,
        maxScale: idx === 0 ? 32 : 42,
      });
    });

    // Billowing arctic frost mist drifting over the yard & street
    for (let i = 0; i < 24; i++) {
      const s = this.smokes.find((x) => !x.active);
      if (!s) break;
      s.active = true;
      s.age = 0;
      s.maxAge = 1.6 + Math.random() * 1.1;
      s.startScale = 1.2;
      s.endScale = 4.8 + Math.random() * 2.4;
      s.peakOpacity = 0.32;
      s.rotSpeed = (Math.random() - 0.5) * 1.6;
      s.sprite.position.set((Math.random() - 0.5) * 20, 0.8 + Math.random() * 2.4, -6 - Math.random() * 26);
      s.vel.set((Math.random() - 0.5) * 2.2, 0.6 + Math.random() * 1.1, (Math.random() - 0.5) * 1.8);
      s.baseColor.set('#9eeeff');
      s.tintColor.set('#e8fcff');
      s.tintFade = 0.85;
      s.sprite.visible = true;
    }

    // Glittering cyan ice shards bursting across the street!
    for (let k = 0; k < 4; k++) {
      const origin = new THREE.Vector3((k - 1.5) * 5.2, 1.2, -14 - (k % 2) * 8);
      this.spawnSparks(origin, UP, {
        count: 14,
        color: '#9cf6ff',
        speed: 12,
        gravity: 8,
      });
    }
  }

  /**
   * Dramatic Cherry Bomb / Jalapeno fiery explosion!
   */
  spawnExplosion(origin, { radius = 6.5, color = '#ff6a18' } = {}) {
    // Dynamic blinding warm flash illuminating the whole night yard!
    this.explosionLight.position.copy(origin).add(new THREE.Vector3(0, 1.8, 0));
    this.explosionLight.color.set(color);
    this.explosionLight.intensity = 28;
    this.explosionLightLife = 0.45;

    // Crimson-orange fiery core flash sphere for Cherry Bomb / Jalapeno impact!
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ff5c1a',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), coreMat);
    coreMesh.position.set(origin.x, origin.y + 0.7, origin.z);
    this.scene.add(coreMesh);
    this.shockwaves.push({ mesh: coreMesh, mat: coreMat, age: 0, maxAge: 0.36, maxScale: radius * 0.45 });

    // Expanding ground shockwave ring
    const ringGeo = new THREE.RingGeometry(0.4, 0.95, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ff6e24',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(origin.x, 0.14, origin.z);
    this.scene.add(ring);
    this.shockwaves.push({ mesh: ring, mat: ringMat, age: 0, maxAge: 0.52, maxScale: radius * 1.15 });

    // Dramatic red-orange fireball & billowing dark smoke mushroom plume!
    for (let i = 0; i < 22; i++) {
      const s = this.smokes.find((x) => !x.active);
      if (!s) break;
      s.active = true;
      s.age = 0;
      s.maxAge = 0.95 + Math.random() * 0.85;
      s.startScale = 0.85;
      s.endScale = 3.8 + Math.random() * 2.4;
      s.peakOpacity = 0.72;
      s.rotSpeed = (Math.random() - 0.5) * 2.4;
      s.sprite.position.copy(origin).add(new THREE.Vector3((Math.random() - 0.5) * 1.4, 0.65, (Math.random() - 0.5) * 1.4));
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 5.6;
      s.vel.set(Math.cos(ang) * spd, 2.8 + Math.random() * 5.2, Math.sin(ang) * spd);
      s.baseColor.set('#332826');
      s.tintColor.set(i % 2 === 0 ? '#ff3c12' : '#ff9c28');
      s.tintFade = 0.96;
      s.sprite.visible = true;
    }

    // Shower of fiery embers
    this.spawnSparks(origin.clone().add(new THREE.Vector3(0, 0.6, 0)), UP, {
      count: 34,
      color: '#ffaa2e',
      speed: 15,
      gravity: 16,
    });
  }

  /**
   * Launches a physical arcing Cherry Bomb toward targetPoint, calling onDetonate(pos) on impact!
   */
  launchCherryBomb(startPos, targetPos, onDetonate) {
    const group = new THREE.Group();
    const cherryMat = new THREE.MeshStandardMaterial({
      color: '#c9141c',
      emissive: '#ff2a00',
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: '#396b1f', roughness: 0.7 });

    const leftBerry = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), cherryMat);
    leftBerry.position.set(-0.22, 0, 0);
    const rightBerry = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), cherryMat);
    rightBerry.position.set(0.22, -0.02, 0.06);
    const stemL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 6), stemMat);
    stemL.position.set(-0.11, 0.34, 0);
    stemL.rotation.z = -0.35;
    const stemR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 6), stemMat);
    stemR.position.set(0.11, 0.34, 0.03);
    stemR.rotation.z = 0.35;

    group.add(leftBerry, rightBerry, stemL, stemR);
    group.position.copy(startPos);
    this.scene.add(group);

    const flightTime = 0.55;
    const gravity = 24;
    const vel = new THREE.Vector3(
      (targetPos.x - startPos.x) / flightTime,
      (targetPos.y - startPos.y + 0.5 * gravity * flightTime * flightTime) / flightTime,
      (targetPos.z - startPos.z) / flightTime
    );

    this.bombs.push({
      group,
      pos: startPos.clone(),
      vel,
      gravity,
      age: 0,
      flightTime,
      onDetonate,
    });
  }

  /**
   * Updates all active smoke, sparks, shockwaves, lighting & arcing bombs
   * (Peas are stepped & collision-tested inside game.js so damage/hitmarkers stay crisp)
   */
  update(dt) {
    // 1. Update billowing smoke clouds
    for (let i = 0; i < this.smokes.length; i++) {
      const s = this.smokes[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const t = s.age / s.maxAge;
      // Gentle atmospheric drag + buoyancy rise
      s.vel.multiplyScalar(Math.pow(0.22, dt));
      s.vel.y += 0.38 * dt;
      s.sprite.position.addScaledVector(s.vel, dt);

      const scale = THREE.MathUtils.lerp(s.startScale, s.endScale, 1 - Math.pow(1 - t, 2.1));
      s.sprite.scale.setScalar(scale);
      s.mat.rotation += s.rotSpeed * dt;

      // Smooth fade-in then long wispy fade-out
      const fadeIn = Math.min(1, t / 0.14);
      const fadeOut = Math.pow(1 - t, 1.35);
      s.mat.opacity = s.peakOpacity * fadeIn * fadeOut;

      // Muzzle tint fades quickly to cool moonlit smoke gray
      const tintAmt = Math.max(0, 1 - t * 3.2) * s.tintFade;
      s.mat.color.copy(s.baseColor).lerp(s.tintColor, tintAmt);
    }

    // 2. Update sparks
    const tmpDir = new THREE.Vector3();
    for (let i = 0; i < this.sparks.length; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      sp.age += dt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      sp.vel.y -= sp.gravity * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.mesh.position.y < 0.04) {
        sp.mesh.position.y = 0.04;
        sp.vel.y *= -0.45;
        sp.vel.x *= 0.7;
        sp.vel.z *= 0.7;
      }

      const speed = sp.vel.length();
      if (speed > 0.01) {
        tmpDir.copy(sp.vel).divideScalar(speed);
        sp.mesh.quaternion.setFromUnitVectors(FWD, tmpDir);
        sp.mesh.scale.set(1, 1, Math.min(2.2, sp.stretch * (0.4 + speed * 0.12)));
      }
      sp.mat.opacity = 1 - sp.age / sp.maxAge;
    }

    // 3. Shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age >= sw.maxAge) {
        this.scene.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = sw.age / sw.maxAge;
      sw.mesh.scale.setScalar(1 + t * sw.maxScale);
      sw.mat.opacity = (1 - t) * 0.85;
    }

    // 4. Explosion flash light decay
    if (this.explosionLightLife > 0) {
      this.explosionLightLife = Math.max(0, this.explosionLightLife - dt);
      this.explosionLight.intensity = (this.explosionLightLife / 0.45) * 28;
    } else {
      this.explosionLight.intensity = 0;
    }

    // 5. Arcing Cherry Bombs
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.age += dt;
      b.vel.y -= b.gravity * dt;
      b.pos.addScaledVector(b.vel, dt);
      b.group.position.copy(b.pos);
      b.group.rotation.x += dt * 7;
      b.group.rotation.z += dt * 4;
      // Swell ominously right before exploding!
      const pulse = 1 + Math.pow(b.age / b.flightTime, 2) * 0.65;
      b.group.scale.setScalar(pulse);

      if (b.age >= b.flightTime || b.pos.y <= 0.15) {
        const detPos = b.pos.clone();
        detPos.y = Math.max(0.15, detPos.y);
        this.scene.remove(b.group);
        this.bombs.splice(i, 1);
        this.spawnExplosion(detPos, { radius: 7.2, color: '#ff5218' });
        if (b.onDetonate) b.onDetonate(detPos);
      }
    }
  }
}
