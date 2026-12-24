import * as THREE from 'three';
import {
  createTerracottaTextures,
  createHelmetTextures,
  createPlantSkinTextures,
  createMuzzleFlashTexture,
  createGlowTexture,
} from './textures.js';

/**
 * Creates a single sculpted, glossy Peashooter leaf geometry arching gracefully over the pot rim.
 */
function createPlumpLeafGeometry() {
  const geo = new THREE.SphereGeometry(0.22, 16, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    y *= 0.42;
    z *= 1.52;
    const nz = (z + 0.34) / 0.68;
    const widthCurve = Math.sin(Math.max(0.05, Math.min(0.98, nz)) * Math.PI);
    x *= 0.72 + widthCurve * 0.56;

    // Arch UP slightly near base then droop cleanly OUTSIDE the terracotta pot rim (zero clipping!)
    const forwardDist = Math.max(0, z + 0.14);
    y += Math.sin(Math.min(1, forwardDist / 0.45) * Math.PI) * 0.09;
    y -= Math.pow(Math.max(0, forwardDist - 0.16), 1.9) * 0.52;
    y += Math.abs(x) * 0.08;

    pos.setXYZ(i, x, y, z + 0.21);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Authentic olive-drab M1 steel combat helmet with CORRECT outward-facing normals
 * (bottom-to-top LatheGeometry profile so the chunky dome & flared rim render solid & smooth!)
 */
function createCombatHelmetGeometry() {
  // Ordered strictly bottom-to-top (+Y ascending) so Three.js LatheGeometry faces point OUTWARD!
  const points = [
    new THREE.Vector2(0.355, -0.055), // Inner rim underside
    new THREE.Vector2(0.395, -0.105), // Rolled steel bottom lip
    new THREE.Vector2(0.418, -0.092), // Outer flared combat rim
    new THREE.Vector2(0.392, -0.048),
    new THREE.Vector2(0.368, 0.025),
    new THREE.Vector2(0.348, 0.115),
    new THREE.Vector2(0.305, 0.205),
    new THREE.Vector2(0.232, 0.275),
    new THREE.Vector2(0.132, 0.315),
    new THREE.Vector2(0.0, 0.328),    // Smooth rounded steel crown
  ];
  const geo = new THREE.LatheGeometry(points, 40);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Classic M1 steel pot helmet elongation (slightly longer front-to-back)
    z *= 1.13;
    if (y < 0.06) {
      if (z > 0.04) {
        // Deeper rear neck skirt (+Z is back toward camera, exact silhouette in video!)
        y -= z * 0.19;
        z *= 1.07;
      } else if (z < -0.08) {
        // Subtle front visor bill (-Z is forward toward yard)
        z *= 1.11;
        y += 0.03;
      }
      if (Math.abs(x) > 0.25) {
        x *= 1.06;
      }
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth outward-facing terracotta flower pot (bottom-to-top profile!)
 */
function createTerracottaPotGeometry() {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.23, 0.0),
    new THREE.Vector2(0.315, 0.275),
    new THREE.Vector2(0.362, 0.295), // Rim ledge bottom
    new THREE.Vector2(0.375, 0.375), // Rim outer top
    new THREE.Vector2(0.335, 0.382), // Rim top face
    new THREE.Vector2(0.315, 0.315), // Inner wall down to soil
  ];
  const geo = new THREE.LatheGeometry(pts, 32);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Iconic Peashooter flared trumpet snout (pointing along -Z with outward-facing normals)
 */
function createPeaSnoutGeometry() {
  const pts = [
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.11, 0.15),
    new THREE.Vector2(0.13, 0.28),
    new THREE.Vector2(0.195, 0.38),
    new THREE.Vector2(0.235, 0.435), // Thick plump outer lip
    new THREE.Vector2(0.222, 0.475),
    new THREE.Vector2(0.175, 0.472), // Rolled inner rim
    new THREE.Vector2(0.145, 0.41),
    new THREE.Vector2(0.125, 0.24),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateX(-Math.PI / 2); // Points along -Z
  geo.computeVertexNormals();
  return geo;
}

/**
 * Single terracotta pot + high-detail Gatling Pea turret rig
 */
class SingleGatlingPea {
  constructor(side, shared) {
    this.side = side; // -1 = left, +1 = right
    this.root = new THREE.Group();
    this.recoil = 0;
    this.recoilVel = 0;
    this.barrelAngle = 0;
    this.barrelSpinVel = 0;
    this.muzzleFlashLife = 0;
    this.idlePhase = side < 0 ? 0.0 : 2.1;

    // 1. Terracotta Flower Pot
    const pot = new THREE.Mesh(shared.potGeo, shared.potMat);
    pot.castShadow = true;
    pot.receiveShadow = true;
    this.root.add(pot);

    // Rich dark soil bed tucked below the rim
    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.318, 0.30, 0.06, 22),
      shared.soilMat
    );
    soil.position.y = 0.335;
    soil.receiveShadow = true;
    this.root.add(soil);

    // 2. 4 Plump Glossy Basal Leaves seated cleanly ABOVE the pot rim (zero Z-clipping!)
    this.leaves = [];
    const leafAngles = [Math.PI * 0.24, Math.PI * 0.76, Math.PI * 1.24, Math.PI * 1.76];
    leafAngles.forEach((ang, idx) => {
      const leaf = new THREE.Mesh(shared.leafGeo, shared.plantMat);
      leaf.position.set(0, 0.425, 0);
      leaf.rotation.y = ang + (idx % 2 === 0 ? 0.06 : -0.06);
      leaf.rotation.x = 0.06;
      leaf.castShadow = true;
      leaf.receiveShadow = true;
      this.root.add(leaf);
      this.leaves.push(leaf);
    });

    // 3. Articulated Curved Green Stem
    this.stemPivot = new THREE.Group();
    this.stemPivot.position.set(0, 0.37, 0);
    this.root.add(this.stemPivot);

    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * -0.025, 0.19, 0.045),
      new THREE.Vector3(side * -0.012, 0.37, 0.02),
      new THREE.Vector3(0, 0.51, 0),
    ]);
    const stemGeo = new THREE.TubeGeometry(stemCurve, 14, 0.056, 12, false);
    const stem = new THREE.Mesh(stemGeo, shared.stemMat);
    stem.castShadow = true;
    stem.receiveShadow = true;
    this.stemPivot.add(stem);

    // Neck leaf collar right below the head
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115, 0.072, 0.085, 14),
      shared.plantDarkMat
    );
    collar.position.set(0, 0.495, 0);
    this.stemPivot.add(collar);

    // 4. Aiming Head Pivot
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, 0.58, 0);
    this.stemPivot.add(this.headPivot);

    this.headRecoilGroup = new THREE.Group();
    this.headPivot.add(this.headRecoilGroup);

    // Bulbous organic Peashooter cranium
    const craniumGeo = new THREE.SphereGeometry(0.305, 28, 22);
    craniumGeo.scale(0.97, 0.94, 1.05);
    const cranium = new THREE.Mesh(craniumGeo, shared.plantMat);
    cranium.position.set(0, 0.13, 0.01);
    cranium.castShadow = true;
    cranium.receiveShadow = true;
    this.headRecoilGroup.add(cranium);

    // Glossy cartoon eyes tucked beneath helmet visor
    const eyeGeo = new THREE.SphereGeometry(0.055, 12, 10);
    const pupilSpecGeo = new THREE.SphereGeometry(0.018, 8, 8);
    [-1, 1].forEach((es) => {
      const eye = new THREE.Mesh(eyeGeo, shared.eyeMat);
      eye.position.set(es * 0.135, 0.175, -0.235);
      eye.scale.set(0.85, 1.15, 0.65);
      this.headRecoilGroup.add(eye);

      const glint = new THREE.Mesh(pupilSpecGeo, shared.whiteMat);
      glint.position.set(es * 0.125, 0.20, -0.268);
      this.headRecoilGroup.add(glint);
    });

    // Flared organic Peashooter snout (slightly longer so muzzle & Gatling barrels show vividly!)
    this.snoutGroup = new THREE.Group();
    this.snoutGroup.position.set(0, 0.11, -0.21);
    this.headRecoilGroup.add(this.snoutGroup);

    const snoutMesh = new THREE.Mesh(shared.snoutGeo, shared.plantMat);
    snoutMesh.castShadow = true;
    snoutMesh.receiveShadow = true;
    this.snoutGroup.add(snoutMesh);

    const throat = new THREE.Mesh(
      new THREE.CircleGeometry(0.145, 18),
      shared.throatMat
    );
    throat.position.set(0, 0, -0.40);
    throat.rotation.y = Math.PI;
    this.snoutGroup.add(throat);

    // 5. ROTARY 4-BARREL GATLING ASSEMBLY protruding slightly from the flared snout!
    this.barrelCluster = new THREE.Group();
    this.barrelCluster.position.set(0, 0, -0.32);
    this.snoutGroup.add(this.barrelCluster);

    this.barrelHeatMat = new THREE.MeshStandardMaterial({
      color: '#2a322b',
      roughness: 0.4,
      metalness: 0.78,
      emissive: new THREE.Color('#ff3c08'),
      emissiveIntensity: 0.0,
    });

    const singleBarrelGeo = new THREE.CylinderGeometry(0.032, 0.034, 0.34, 10);
    singleBarrelGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const brl = new THREE.Mesh(singleBarrelGeo, this.barrelHeatMat);
      brl.position.set(Math.cos(a) * 0.072, Math.sin(a) * 0.072, -0.09);
      this.barrelCluster.add(brl);
    }
    const clampRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.078, 0.017, 8, 18),
      this.barrelHeatMat
    );
    clampRing.position.set(0, 0, -0.20);
    this.barrelCluster.add(clampRing);

    // 6. SOLID OLIVE-DRAB MILITARY M1 HELMET + SMOOTH CHIN STRAP!
    this.helmetGroup = new THREE.Group();
    this.helmetGroup.position.set(0, 0.205, 0.015);
    this.headRecoilGroup.add(this.helmetGroup);

    const helmetMesh = new THREE.Mesh(shared.helmetGeo, shared.helmetMat);
    helmetMesh.castShadow = true;
    helmetMesh.receiveShadow = true;
    this.helmetGroup.add(helmetMesh);

    // Smoothly contoured dark leather chin strap hugging under the cheek & jaw
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.31, -0.03, 0.01),
      new THREE.Vector3(-0.265, -0.18, -0.025),
      new THREE.Vector3(-0.14, -0.305, -0.05),
      new THREE.Vector3(0.0, -0.33, -0.055),
      new THREE.Vector3(0.14, -0.305, -0.05),
      new THREE.Vector3(0.265, -0.18, -0.025),
      new THREE.Vector3(0.31, -0.03, 0.01),
    ]);
    const strap = new THREE.Mesh(
      new THREE.TubeGeometry(strapCurve, 24, 0.019, 8, false),
      shared.strapMat
    );
    this.helmetGroup.add(strap);

    // Subtle painted squad stripe on back of helmet (cool cyan-lime for 1P Left, warm amber for 2P Right)
    const stripeMat = new THREE.MeshBasicMaterial({
      color: side < 0 ? '#7eff54' : '#ffaa38',
      transparent: true,
      opacity: 0.72,
    });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.02), stripeMat);
    stripe.position.set(0, 0.03, 0.425);
    this.helmetGroup.add(stripe);
    this.squadStripe = stripe;
    this.squadStripe.visible = false;

    // 7. Muzzle Anchor + Starburst Flash Sprite + Dynamic Muzzle PointLight
    this.muzzleAnchor = new THREE.Object3D();
    this.muzzleAnchor.position.set(0, 0.0, -0.56);
    this.snoutGroup.add(this.muzzleAnchor);

    this.flashMat = new THREE.SpriteMaterial({
      map: shared.flashTex,
      color: '#c8ff64',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.flashSprite = new THREE.Sprite(this.flashMat);
    this.flashSprite.position.set(0, 0, -0.58);
    this.flashSprite.scale.set(0.56, 0.56, 1);
    this.snoutGroup.add(this.flashSprite);

    this.muzzleLight = new THREE.PointLight('#a6ff40', 0, 12, 1.7);
    this.muzzleLight.position.set(0, 0.05, -0.7);
    this.snoutGroup.add(this.muzzleLight);
  }

  getMuzzleWorldPosition(outVec) {
    return this.muzzleAnchor.getWorldPosition(outVec);
  }

  triggerFire(mode = 'normal', rpmRatio = 0.5) {
    this.recoil = Math.min(0.20, this.recoil + 0.08 + rpmRatio * 0.038);
    this.barrelSpinVel = 24 + rpmRatio * 36;
    this.muzzleFlashLife = 0.045;

    const modeColors = {
      normal: '#beff4d',
      fire: '#ff8a24',
      ice: '#72ecff',
      frostfire: '#ff70eb',
      overdrive: '#eaff5c',
    };
    const c = modeColors[mode] || modeColors.normal;
    this.flashMat.color.set(c);
    this.muzzleLight.color.set(c);
    this.flashMat.rotation = Math.random() * Math.PI * 2;
    const fScale = (mode === 'fire' || mode === 'overdrive' ? 0.76 : 0.56) * (0.85 + Math.random() * 0.35);
    this.flashSprite.scale.set(fScale, fScale, 1);
    this.muzzleLight.intensity = mode === 'fire' ? 6.8 : mode === 'overdrive' ? 7.2 : 4.2;
  }

  update(dt, time, aimTargetWorld, heat, isFiring) {
    const springK = 380;
    const damping = 23;
    const acc = -springK * this.recoil - damping * this.recoilVel;
    this.recoilVel += acc * dt;
    this.recoil = Math.max(-0.035, Math.min(0.22, this.recoil + this.recoilVel * dt));

    const headWorld = new THREE.Vector3();
    this.headPivot.getWorldPosition(headWorld);
    const toTarget = aimTargetWorld.clone().sub(headWorld);
    const flatDist = Math.max(0.01, Math.hypot(toTarget.x, toTarget.z));
    const desiredYaw = Math.atan2(-toTarget.x, -toTarget.z);
    const desiredPitch = Math.atan2(toTarget.y, flatDist);

    const trackLerp = Math.min(1, dt * 22);
    this.headPivot.rotation.order = 'YXZ';
    this.headPivot.rotation.y = THREE.MathUtils.lerp(this.headPivot.rotation.y, desiredYaw, trackLerp);
    this.headPivot.rotation.x = THREE.MathUtils.lerp(
      this.headPivot.rotation.x,
      THREE.MathUtils.clamp(desiredPitch, -0.56, 0.45),
      trackLerp
    );

    const sway = Math.sin(time * 2.4 + this.idlePhase) * 0.022;
    const fireJitterX = isFiring ? (Math.random() - 0.5) * 0.034 : 0;
    const fireJitterY = isFiring ? (Math.random() - 0.5) * 0.026 : 0;

    this.stemPivot.rotation.z = THREE.MathUtils.lerp(
      this.stemPivot.rotation.z,
      -desiredYaw * 0.14 + sway + fireJitterX,
      Math.min(1, dt * 16)
    );
    this.stemPivot.rotation.x = THREE.MathUtils.lerp(
      this.stemPivot.rotation.x,
      this.recoil * 0.72 + fireJitterY,
      Math.min(1, dt * 28)
    );

    this.headRecoilGroup.position.z = this.recoil * 0.76;
    this.headRecoilGroup.position.y = Math.sin(time * 2.6 + this.idlePhase) * 0.012 + (isFiring ? (Math.random() - 0.5) * 0.016 : 0);
    this.headRecoilGroup.rotation.x = this.recoil * 0.45;

    const stretch = 1 + this.recoil * 0.85;
    const squash = 1 - this.recoil * 0.42;
    this.snoutGroup.scale.set(stretch, stretch, Math.max(0.72, squash));

    this.helmetGroup.rotation.z = (isFiring ? (Math.random() - 0.5) * 0.052 : 0) + Math.sin(time * 3 + this.idlePhase) * 0.009;
    this.helmetGroup.rotation.x = -this.recoil * 0.32;
    this.helmetGroup.position.y = 0.205 + this.recoil * 0.05;

    this.barrelAngle += this.barrelSpinVel * dt;
    this.barrelSpinVel = Math.max(0, this.barrelSpinVel - dt * 26);
    this.barrelCluster.rotation.z = this.barrelAngle;

    const heatGlow = Math.pow(Math.max(0, heat - 0.14) / 0.86, 1.65) * 4.2;
    this.barrelHeatMat.emissiveIntensity = heatGlow;

    if (this.muzzleFlashLife > 0) {
      this.muzzleFlashLife = Math.max(0, this.muzzleFlashLife - dt);
      const t = this.muzzleFlashLife / 0.045;
      this.flashMat.opacity = t * 0.88;
      this.muzzleLight.intensity *= 0.78;
    } else {
      this.flashMat.opacity = 0;
      this.muzzleLight.intensity = 0;
    }
  }
}

/**
 * Twin Gatling Pea Turret System flanking the wooden window sill
 */
export class TwinGatlingPeas {
  constructor(scene) {
    const potTex = createTerracottaTextures();
    const helmetTex = createHelmetTextures();
    const skinTex = createPlantSkinTextures();

    const shared = {
      potMat: new THREE.MeshStandardMaterial({
        map: potTex.map,
        bumpMap: potTex.bumpMap,
        bumpScale: 0.032,
        roughness: 0.78,
        side: THREE.DoubleSide,
      }),
      soilMat: new THREE.MeshStandardMaterial({
        color: '#281b12',
        roughness: 0.98,
      }),
      plantMat: new THREE.MeshStandardMaterial({
        map: skinTex.map,
        bumpMap: skinTex.bumpMap,
        bumpScale: 0.016,
        roughness: 0.44,
        metalness: 0.02,
      }),
      stemMat: new THREE.MeshStandardMaterial({
        color: '#75c237',
        roughness: 0.48,
      }),
      plantDarkMat: new THREE.MeshStandardMaterial({
        color: '#46861d',
        roughness: 0.56,
      }),
      helmetMat: new THREE.MeshStandardMaterial({
        map: helmetTex.map,
        bumpMap: helmetTex.bumpMap,
        bumpScale: 0.028,
        roughness: 0.62,
        metalness: 0.22,
        side: THREE.DoubleSide,
      }),
      strapMat: new THREE.MeshStandardMaterial({
        color: '#1b1e19',
        roughness: 0.86,
      }),
      eyeMat: new THREE.MeshStandardMaterial({
        color: '#111214',
        roughness: 0.14,
        metalness: 0.1,
      }),
      whiteMat: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      throatMat: new THREE.MeshBasicMaterial({ color: '#102409' }),
      potGeo: createTerracottaPotGeometry(),
      leafGeo: createPlumpLeafGeometry(),
      helmetGeo: createCombatHelmetGeometry(),
      snoutGeo: createPeaSnoutGeometry(),
      flashTex: createMuzzleFlashTexture(),
      glowTex: createGlowTexture(),
    };

    this.left = new SingleGatlingPea(-1, shared);
    this.right = new SingleGatlingPea(1, shared);

    // Compact, iconic windowsill framing matching the Bilibili video (both pots, leaves, stems & solid helmets 100% visible without ever blocking aim!)
    this.left.root.scale.setScalar(0.66);
    this.right.root.scale.setScalar(0.66);
    this.left.root.position.set(-0.90, 1.53, -0.42);
    this.right.root.position.set(0.90, 1.53, -0.42);

    scene.add(this.left.root);
    scene.add(this.right.root);
    this.nextSide = -1;
  }

  setCoopBadgesVisible(visible) {
    this.left.squadStripe.visible = visible;
    this.right.squadStripe.visible = visible;
  }

  fireSide(side, mode, rpmRatio) {
    const unit = side < 0 ? this.left : this.right;
    unit.triggerFire(mode, rpmRatio);
    const muzzlePos = new THREE.Vector3();
    unit.getMuzzleWorldPosition(muzzlePos);
    return { muzzlePos, side: side < 0 ? -1 : 1 };
  }

  fireNext(mode, rpmRatio) {
    const side = this.nextSide;
    this.nextSide *= -1;
    return this.fireSide(side, mode, rpmRatio);
  }

  getMuzzle(side) {
    const out = new THREE.Vector3();
    (side < 0 ? this.left : this.right).getMuzzleWorldPosition(out);
    return out;
  }

  getBothMuzzles() {
    return [this.getMuzzle(-1), this.getMuzzle(1)];
  }

  update(dt, time, aimTargetWorld, heat, isFiring) {
    this.left.update(dt, time, aimTargetWorld, heat, isFiring);
    this.right.update(dt, time, aimTargetWorld, heat, isFiring);
  }

  updateIndependent(dt, time, leftState, rightState) {
    this.left.update(dt, time, leftState.aimTarget, leftState.heat, leftState.isFiring);
    this.right.update(dt, time, rightState.aimTarget, rightState.heat, rightState.isFiring);
  }
}
