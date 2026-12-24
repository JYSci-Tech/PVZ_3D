import * as THREE from 'three';
import { createGlowTexture } from './textures.js';

const DROP_TYPES = [
  {
    type: 'fire',
    label: '🔥 烈焰火炬 (+1层 · 可叠加)',
    color: '#ff7b1c',
    crateColor: '#7a2f14',
    chuteColor: '#ffae42',
  },
  {
    type: 'ice',
    label: '❄️ 寒冰风暴 (+1层 · 可叠加)',
    color: '#4de8ff',
    crateColor: '#1b4e6b',
    chuteColor: '#9cf5ff',
  },
  {
    type: 'overdrive',
    label: '⚡ 极速超频 (+1层 · 可叠加)',
    color: '#e8ff3b',
    crateColor: '#546614',
    chuteColor: '#f2ff82',
  },
  {
    type: 'repair',
    label: '❤️ 坚果防线修补 +65 阳光',
    color: '#5eff78',
    crateColor: '#255c2e',
    chuteColor: '#a8ffba',
  },
];

/**
 * Beach Head style Parachute Supply Crates ("捡补给"!)
 * Drift softly from the night sky with glowing beacons — shoot them in mid-air to activate power-ups!
 */
let nextDropId = 1;

export class SupplyManager {
  constructor(scene) {
    this.scene = scene;
    this.drops = [];
    this.glowTex = createGlowTexture();
  }

  spawnDrop(forcedType = null, forcedId = null, forcedPos = null) {
    const info = forcedType
      ? DROP_TYPES.find((d) => d.type === forcedType) || DROP_TYPES[0]
      : DROP_TYPES[Math.floor(Math.random() * DROP_TYPES.length)];
    const id = forcedId != null ? forcedId : nextDropId++;

    const root = new THREE.Group();

    // Wooden supply crate with glowing emblem bands
    const crateMat = new THREE.MeshStandardMaterial({
      color: info.crateColor,
      roughness: 0.65,
      emissive: new THREE.Color(info.color),
      emissiveIntensity: 0.35,
    });
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), crateMat);
    crate.castShadow = true;
    root.add(crate);

    const bandMat = new THREE.MeshBasicMaterial({ color: info.color });
    const bandA = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 1.0), bandMat);
    const bandB = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.0, 1.0), bandMat);
    root.add(bandA, bandB);

    // Glowing parachute canopy above the crate
    const chuteGeo = new THREE.SphereGeometry(1.35, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const chuteMat = new THREE.MeshStandardMaterial({
      color: info.chuteColor,
      emissive: new THREE.Color(info.color),
      emissiveIntensity: 0.25,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const chute = new THREE.Mesh(chuteGeo, chuteMat);
    chute.position.y = 2.0;
    root.add(chute);

    // Parachute rigging cords
    const cordMat = new THREE.LineBasicMaterial({ color: '#d8e0ea', transparent: true, opacity: 0.6 });
    const corners = [
      [-1.1, 2.0, 0], [1.1, 2.0, 0], [0, 2.0, -1.1], [0, 2.0, 1.1],
    ];
    corners.forEach(([cx, cy, cz]) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(cx, cy, cz),
        new THREE.Vector3(cx * 0.32, 0.45, cz * 0.32),
      ]);
      root.add(new THREE.Line(geo, cordMat));
    });

    // Beacon glow sprite so player immediately spots supply drops in the dark night sky!
    const beacon = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: info.color,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    beacon.scale.set(2.8, 2.8, 1);
    root.add(beacon);

    const x = forcedPos ? forcedPos.x : (Math.random() - 0.5) * 11.5;
    const y = forcedPos ? forcedPos.y : 15.5;
    const z = forcedPos ? forcedPos.z : -10.5 - Math.random() * 14.5;
    root.position.set(x, y, z);
    this.scene.add(root);

    const drop = {
      id,
      info,
      root,
      crate,
      chute,
      beacon,
      baseX: x,
      netPos: new THREE.Vector3(x, y, z),
      phase: Math.random() * Math.PI * 2,
      age: 0,
      landed: false,
      landedTimer: 0,
    };
    this.drops.push(drop);
    return drop;
  }

  getSyncSnapshot() {
    return this.drops.map((d) => ({
      id: d.id,
      t: d.info.type,
      x: Math.round(d.root.position.x * 100) / 100,
      y: Math.round(d.root.position.y * 100) / 100,
      z: Math.round(d.root.position.z * 100) / 100,
      l: d.landed ? 1 : 0,
    }));
  }

  syncFromSnapshot(list) {
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      seen.add(item.id);
      let d = this.drops.find((x) => x.id === item.id);
      if (!d) {
        d = this.spawnDrop(item.t, item.id, new THREE.Vector3(item.x, item.y, item.z));
      }
      d.netPos.set(item.x, item.y, item.z);
      d.landed = Boolean(item.l);
      d.chute.visible = !d.landed;
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      if (!seen.has(this.drops[i].id)) {
        this.scene.remove(this.drops[i].root);
        this.drops.splice(i, 1);
      }
    }
  }

  updateGuest(dt) {
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      d.age += dt;
      d.root.position.lerp(d.netPos, Math.min(1, dt * 12));
      d.beacon.scale.setScalar(2.5 + Math.sin(d.age * 5.5) * 0.45);
      d.root.rotation.y += dt * 0.7;
    }
  }

  /**
   * Check if a fired pea segment hits any active supply crate!
   */
  testProjectileSegment(prevPos, currPos) {
    const seg = new THREE.Vector3().subVectors(currPos, prevPos);
    const lenSq = seg.lengthSq();
    if (lenSq < 1e-8) return null;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const center = d.root.position;
      const proj = Math.max(0, Math.min(1, -prevPos.clone().sub(center).dot(seg) / lenSq));
      const hitPt = prevPos.clone().addScaledVector(seg, proj);
      // Generous 1.35m hit radius so players can cleanly shoot parachute crates out of the air!
      if (hitPt.distanceTo(center) <= 1.35) {
        this.scene.remove(d.root);
        this.drops.splice(i, 1);
        return { info: d.info, point: center.clone() };
      }
    }
    return null;
  }

  clearAll() {
    this.drops.forEach((d) => this.scene.remove(d.root));
    this.drops = [];
  }

  update(dt) {
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      d.beacon.scale.setScalar(2.5 + Math.sin(d.age * 5.5) * 0.45);

      if (!d.landed) {
        d.root.position.y -= 1.35 * dt;
        d.root.position.x = d.baseX + Math.sin(d.age * 1.45 + d.phase) * 1.15;
        d.root.rotation.z = Math.cos(d.age * 1.45 + d.phase) * 0.16;
        d.root.rotation.y += dt * 0.55;

        if (d.root.position.y <= 0.55) {
          d.root.position.y = 0.55;
          d.landed = true;
          d.chute.visible = false;
          d.root.rotation.z = 0;
        }
      } else {
        d.landedTimer += dt;
        d.crate.rotation.y += dt * 1.1;
        // Despawn if ignored on the ground for 16s
        if (d.landedTimer > 16) {
          this.scene.remove(d.root);
          this.drops.splice(i, 1);
        }
      }
    }
  }
}
