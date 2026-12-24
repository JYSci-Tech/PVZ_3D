import * as THREE from 'three';
import {
  createWoodTextures,
  createYardGroundTextures,
  createAsphaltTextures,
  createSidewalkTextures,
  createStonePillarTextures,
  createGlowTexture,
} from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Custom twilight/moonlit sky dome shader matching the moody slate-blue & lavender-mist horizon in the video
 */
function createNightSkyDome() {
  const geo = new THREE.SphereGeometry(140, 32, 24);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color('#232d4f') },
      uMidColor: { value: new THREE.Color('#44527a') },
      uHorizonColor: { value: new THREE.Color('#707e9e') },
      uMoonDir: { value: new THREE.Vector3(-0.35, 0.42, -0.84).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uMoonDir;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);

        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.78, h));

        // Soft misty moon glow behind the horizon clouds
        float moonDot = max(dot(dir, uMoonDir), 0.0);
        col += vec3(0.42, 0.48, 0.65) * pow(moonDot, 16.0) * 0.45;
        col += vec3(0.75, 0.82, 0.96) * smoothstep(0.9975, 0.9993, moonDot) * 0.85;

        // Subtle high-altitude stars
        if (h > 0.18) {
          vec2 grid = floor(dir.xz / (dir.y + 0.35) * 90.0);
          float s = hash(grid);
          if (s > 0.995) {
            float twinkle = (s - 0.995) / 0.005;
            col += vec3(0.72, 0.80, 1.0) * twinkle * smoothstep(0.18, 0.55, h) * 0.55;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/**
 * Stylized-realistic voluminous foliage tree (Pixar / Unreal look matching the video!)
 */
function createStylizedTree({ scale = 1, seed = 1, detailed = false, barkMat }) {
  const rand = seededRand(seed);
  const group = new THREE.Group();

  // Slightly crooked organic trunk
  const trunkH = (3.4 + rand() * 0.9) * scale;
  const trunkGeo = new THREE.CylinderGeometry(0.28 * scale, 0.52 * scale, trunkH, 9, 4);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + trunkH * 0.5) / trunkH;
    pos.setX(i, pos.getX(i) + Math.sin(t * 2.5 + seed) * 0.14 * scale);
    pos.setZ(i, pos.getZ(i) + Math.cos(t * 2.0 + seed) * 0.1 * scale);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Main branches
  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI * 2 + rand() * 0.7;
    const brGeo = new THREE.CylinderGeometry(0.11 * scale, 0.22 * scale, 1.8 * scale, 7);
    const br = new THREE.Mesh(brGeo, barkMat);
    br.position.set(Math.cos(ang) * 0.45 * scale, trunkH * 0.88, Math.sin(ang) * 0.45 * scale);
    br.rotation.z = -Math.cos(ang) * 0.55;
    br.rotation.x = Math.sin(ang) * 0.55;
    group.add(br);
  }

  // Lush layered foliage canopy (soft rounded Pixar/Unreal tree silhouette catching cool moonlight!)
  const palette = [
    new THREE.MeshStandardMaterial({ color: '#466e2c', roughness: 0.85, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: '#588636', roughness: 0.82, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: '#335320', roughness: 0.9, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: '#699941', roughness: 0.8, metalness: 0.02 }),
  ];

  const baseGeo = new THREE.IcosahedronGeometry(1, detailed ? 2 : 1);
  const blobCount = detailed ? 28 : 16;

  // Classic bell/dome silhouette matching the video's iconic rounded night trees
  for (let i = 0; i < blobCount; i++) {
    const layer = rand();
    const ang = rand() * Math.PI * 2;
    const rad = (0.35 + (1 - layer) * 1.45) * scale;
    const bx = Math.cos(ang) * rad * (0.55 + rand() * 0.55);
    const bz = Math.sin(ang) * rad * (0.55 + rand() * 0.55);
    const by = trunkH * 0.92 + layer * 2.4 * scale + (rand() - 0.5) * 0.5 * scale;
    const size = (0.85 + rand() * 0.95) * scale * (detailed ? 0.85 : 1.05);

    const matIdx = layer > 0.65 ? 3 : layer > 0.3 ? (rand() > 0.45 ? 1 : 0) : 2;
    const blob = new THREE.Mesh(baseGeo, palette[matIdx]);
    blob.position.set(bx, by, bz);
    blob.scale.set(size * (0.9 + rand() * 0.3), size * (0.8 + rand() * 0.28), size * (0.9 + rand() * 0.3));
    blob.rotation.set(rand() * 3, rand() * 3, rand() * 3);
    blob.castShadow = true;
    blob.receiveShadow = true;
    group.add(blob);
  }

  return group;
}

/**
 * Builds the entire atmospheric night suburban yard, window bunker embrasure,
 * picket fences, asphalt road, wrought-iron cemetery fence, trees, power lines & fireflies.
 */
export function buildNightScene(scene) {
  const rand = seededRand(4242);

  // Moody twilight-night mist matching the video's bluish-violet atmospheric depth
  scene.background = new THREE.Color('#394568');
  scene.fog = new THREE.FogExp2('#4b5878', 0.0175);

  const sky = createNightSkyDome();
  scene.add(sky);

  // =========================================================================
  // LIGHTING (Cool Moonlit Exterior vs Warm Amber Interior Porch Contrast!)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight('#788ec2', '#262e20', 1.05);
  scene.add(hemiLight);

  // Cool moonlight key light casting crisp-soft night shadows
  const moonLight = new THREE.DirectionalLight('#b4cbfa', 1.85);
  moonLight.position.set(-14, 24, -18);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  moonLight.shadow.camera.near = 2;
  moonLight.shadow.camera.far = 70;
  moonLight.shadow.camera.left = -22;
  moonLight.shadow.camera.right = 22;
  moonLight.shadow.camera.top = 22;
  moonLight.shadow.camera.bottom = -22;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);

  // Cool rim fill light from down the street so zombie silhouettes & eyes pop at distance
  const streetFill = new THREE.DirectionalLight('#7e94c8', 0.72);
  streetFill.position.set(12, 10, -34);
  scene.add(streetFill);

  // WARM COZY INTERIOR HOUSE LIGHT (hits the wooden window sill, terracotta pots, and helmets!)
  const interiorWarmLight = new THREE.PointLight('#ff9a42', 9.5, 10.5, 1.5);
  interiorWarmLight.position.set(0, 2.75, 2.15);
  scene.add(interiorWarmLight);

  // Subtle side warm rim lights for the left & right wooden porch beams
  const sillRimLeft = new THREE.PointLight('#ffa756', 2.4, 5.5, 1.8);
  sillRimLeft.position.set(-1.9, 2.0, 0.85);
  scene.add(sillRimLeft);

  const sillRimRight = new THREE.PointLight('#ffa756', 2.4, 5.5, 1.8);
  sillRimRight.position.set(1.9, 2.0, 0.85);
  scene.add(sillRimRight);

  // =========================================================================
  // PROCEDURAL MATERIALS
  // =========================================================================
  const yardTex = createYardGroundTextures();
  const asphaltTex = createAsphaltTextures();
  const sidewalkTex = createSidewalkTextures();
  const stoneTex = createStonePillarTextures();

  const sillWoodTex = createWoodTextures({
    baseColor: '#785537',
    grainColor: '#3c2514',
    highlightColor: '#9c7552',
    planks: 6,
    vertical: true,
    seed: 201,
    repeatX: 2,
    repeatY: 1,
  });

  const pillarWoodTex = createWoodTextures({
    baseColor: '#563923',
    grainColor: '#28170b',
    highlightColor: '#745136',
    planks: 4,
    vertical: true,
    seed: 202,
    repeatX: 1,
    repeatY: 2,
  });

  const fenceWoodTex = createWoodTextures({
    baseColor: '#8d929c',
    grainColor: '#535863',
    highlightColor: '#b0b5be',
    planks: 4,
    vertical: true,
    mossBottom: true,
    seed: 203,
    repeatX: 1,
    repeatY: 1,
  });

  const barkTex = createWoodTextures({
    baseColor: '#3c2d22',
    grainColor: '#1d140e',
    highlightColor: '#574334',
    planks: 5,
    vertical: true,
    seed: 209,
    repeatX: 1,
    repeatY: 2,
  });

  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.08,
    roughness: 0.94,
  });

  const sillMat = new THREE.MeshStandardMaterial({
    map: sillWoodTex.map,
    bumpMap: sillWoodTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.82,
    metalness: 0.04,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    map: pillarWoodTex.map,
    bumpMap: pillarWoodTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
  });

  const fenceMat = new THREE.MeshStandardMaterial({
    map: fenceWoodTex.map,
    bumpMap: fenceWoodTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.86,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.9,
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b2029',
    roughness: 0.52,
    metalness: 0.72,
  });

  // =========================================================================
  // GROUND: FRONT YARD, SIDEWALKS, ASPHALT STREET, CEMETERY HILL
  // =========================================================================
  // Interactive targetable environment meshes (for bullet impact sparks & dust!)
  const envColliders = [];

  // Front Yard (z = 1.5 to -18.2, x = -18 to +18)
  const yardGeo = new THREE.PlaneGeometry(36, 20, 36, 24);
  yardGeo.rotateX(-Math.PI / 2);
  const yPos = yardGeo.attributes.position;
  for (let i = 0; i < yPos.count; i++) {
    const x = yPos.getX(i);
    const z = yPos.getZ(i);
    // Gentle organic undulation in the yard, flat right near sidewalk edge
    const edgeFade = Math.min(1, Math.max(0, (z + 9.2) / 3.0)) * Math.min(1, Math.max(0, (9.2 - z) / 3.0));
    const hill = (Math.sin(x * 0.45) * Math.cos(z * 0.38) * 0.08 + Math.sin(x * 1.1 + z * 0.9) * 0.03) * edgeFade;
    yPos.setY(i, hill);
  }
  yardGeo.computeVertexNormals();
  const yardMat = new THREE.MeshStandardMaterial({
    map: yardTex.map,
    bumpMap: yardTex.bumpMap,
    bumpScale: 0.07,
    roughness: 0.95,
    metalness: 0.02,
  });
  const yardMesh = new THREE.Mesh(yardGeo, yardMat);
  yardMesh.position.set(0, 0, -8.2);
  yardMesh.receiveShadow = true;
  yardMesh.userData.surface = 'dirt';
  scene.add(yardMesh);
  envColliders.push(yardMesh);

  // Endless nocturnal base ground plane so hard left/right panning NEVER reveals any world edge!
  const worldBase = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 220),
    new THREE.MeshStandardMaterial({ color: '#27361e', roughness: 0.98 })
  );
  worldBase.rotation.x = -Math.PI / 2;
  worldBase.position.set(0, -0.08, -40);
  worldBase.receiveShadow = true;
  scene.add(worldBase);

  // Near Sidewalk (z = -18.2 to -20.2)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex.map,
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.86,
  });
  const nearWalk = new THREE.Mesh(new THREE.BoxGeometry(180, 0.16, 2.2), sidewalkMat);
  nearWalk.position.set(0, 0.06, -18.9);
  nearWalk.receiveShadow = true;
  nearWalk.userData.surface = 'concrete';
  scene.add(nearWalk);
  envColliders.push(nearWalk);

  // Horizontal Asphalt Road (z = -20.0 to -26.8)
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.03,
    roughness: 0.68,
    metalness: 0.08,
  });
  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 6.8), asphaltMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0.01, -23.4);
  roadMesh.receiveShadow = true;
  roadMesh.userData.surface = 'asphalt';
  scene.add(roadMesh);
  envColliders.push(roadMesh);

  // Far Sidewalk (z = -26.8 to -29.0)
  const farWalk = new THREE.Mesh(new THREE.BoxGeometry(180, 0.16, 2.3), sidewalkMat);
  farWalk.position.set(0, 0.06, -27.9);
  farWalk.receiveShadow = true;
  farWalk.userData.surface = 'concrete';
  scene.add(farWalk);
  envColliders.push(farWalk);

  // Misty Cemetery / Park Ground beyond the road (z = -29 to -95)
  const parkGeo = new THREE.PlaneGeometry(110, 70, 24, 20);
  parkGeo.rotateX(-Math.PI / 2);
  const pPos = parkGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const z = pPos.getZ(i);
    // Gentle rolling graveyard hill rising slightly into the fog
    const rise = Math.max(0, (-z - 3) * 0.045);
    const wave = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.55;
    pPos.setY(i, rise + wave * 0.45);
  }
  parkGeo.computeVertexNormals();
  const parkMat = new THREE.MeshStandardMaterial({
    color: '#2d3f22',
    roughness: 0.96,
  });
  const parkMesh = new THREE.Mesh(parkGeo, parkMat);
  parkMesh.position.set(0, -0.05, -63);
  parkMesh.receiveShadow = true;
  parkMesh.userData.surface = 'dirt';
  scene.add(parkMesh);
  envColliders.push(parkMesh);

  // =========================================================================
  // COZY WOODEN WINDOW / PORCH EMBRASURE (THE PLAYER'S BUNKER POSITION!)
  // =========================================================================
  const houseGroup = new THREE.Group();

  // Main wooden windowsill plank deck where the Twin Gatling Peas sit
  const sillTop = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 1.65), sillMat);
  sillTop.position.set(0, 1.4, -0.18);
  sillTop.castShadow = true;
  sillTop.receiveShadow = true;
  houseGroup.add(sillTop);

  // Individual slightly uneven weathered planks layered on top of the sill for rich close-up detail!
  for (let i = -7; i <= 7; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.045, 1.72), sillMat);
    plank.position.set(i * 0.43, 1.505 + (rand() - 0.5) * 0.008, -0.18 + (rand() - 0.5) * 0.03);
    plank.rotation.y = (rand() - 0.5) * 0.018;
    plank.castShadow = true;
    plank.receiveShadow = true;
    houseGroup.add(plank);
  }

  // Lower house porch wall beneath the sill
  const wallMat = new THREE.MeshStandardMaterial({ color: '#473628', roughness: 0.92 });
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(12.5, 1.45, 0.7), wallMat);
  lowerWall.position.set(0, 0.72, 0.25);
  lowerWall.receiveShadow = true;
  houseGroup.add(lowerWall);

  // Sturdy Left & Right Wooden Porch Pillars framing the edge when panning left/right
  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.6, 0.46), pillarMat);
  leftPillar.position.set(-3.12, 2.3, -0.32);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;
  houseGroup.add(leftPillar);

  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 4.6, 0.46), pillarMat);
  rightPillar.position.set(3.12, 2.3, -0.32);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;
  houseGroup.add(rightPillar);

  // Side warm plaster interior walls (visible at extreme yaw like 00:54 & 00:59!)
  const interiorPlaster = new THREE.MeshStandardMaterial({ color: '#78624b', roughness: 0.9 });
  const leftInterior = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 3.0), interiorPlaster);
  leftInterior.position.set(-3.42, 2.3, 1.15);
  houseGroup.add(leftInterior);

  const rightInterior = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 3.0), interiorPlaster);
  rightInterior.position.set(3.42, 2.3, 1.15);
  houseGroup.add(rightInterior);

  // Top porch roof overhang beam
  const roofBeam = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 1.6), pillarMat);
  roofBeam.position.set(0, 4.35, 0.05);
  houseGroup.add(roofBeam);

  // Diagonal guy-wires / ropes tying the porch awning down to the yard edge (signature detail from video!)
  const wireMat = new THREE.MeshStandardMaterial({ color: '#2b221a', roughness: 0.8 });
  const makeGuyWire = (a, b) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), wireMat);
    wire.position.copy(a).addScaledVector(dir, 0.5);
    wire.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    houseGroup.add(wire);
  };
  makeGuyWire(new THREE.Vector3(-2.95, 4.05, -0.38), new THREE.Vector3(-2.22, 1.5, -0.78));
  makeGuyWire(new THREE.Vector3(2.95, 4.05, -0.38), new THREE.Vector3(2.22, 1.5, -0.78));

  scene.add(houseGroup);

  // =========================================================================
  // CROOKED PALE WEATHERED WOODEN PICKET FENCES (LEFT & RIGHT OF YARD!)
  // =========================================================================
  const buildWoodenFence = (side) => {
    const fGroup = new THREE.Group();
    const startX = side * 3.1;
    const endX = side * 6.5;
    const startZ = -0.3;
    const endZ = -17.6;
    const plankCount = 44;

    // Horizontal rails behind planks
    const railDir = new THREE.Vector3(endX - startX, 0, endZ - startZ);
    const railLen = railDir.length();
    const railAngle = Math.atan2(railDir.x, railDir.z);

    [0.52, 1.18].forEach((ry) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, railLen), fenceMat);
      rail.position.set((startX + endX) * 0.5 + side * 0.08, ry, (startZ + endZ) * 0.5);
      rail.rotation.y = railAngle;
      rail.castShadow = true;
      rail.receiveShadow = true;
      fGroup.add(rail);
    });

    // Individual slightly irregular hand-crafted planks (matches video's rustic uneven fence!)
    for (let i = 0; i < plankCount; i++) {
      const t = i / (plankCount - 1);
      const px = THREE.MathUtils.lerp(startX, endX, t);
      const pz = THREE.MathUtils.lerp(startZ, endZ, t);
      const h = 1.48 + (rand() - 0.5) * 0.22;
      const w = 0.34 + (rand() - 0.5) * 0.04;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.055, h, w), fenceMat);
      plank.position.set(px + (rand() - 0.5) * 0.03, h * 0.5 - 0.04, pz);
      plank.rotation.y = railAngle + (rand() - 0.5) * 0.07;
      plank.rotation.x = (rand() - 0.5) * 0.05;
      plank.rotation.z = side * (0.04 + (rand() - 0.5) * 0.06);
      plank.castShadow = true;
      plank.receiveShadow = true;
      plank.userData.surface = 'wood';
      fGroup.add(plank);
    }

    // Invisible simplified collider plane for wood impact sparks/splinters
    const fCol = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 1.65, railLen),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    fCol.position.set((startX + endX) * 0.5, 0.82, (startZ + endZ) * 0.5);
    fCol.rotation.y = railAngle;
    fCol.userData.surface = 'wood';
    scene.add(fCol);
    envColliders.push(fCol);

    scene.add(fGroup);
  };
  buildWoodenFence(-1);
  buildWoodenFence(1);

  // =========================================================================
  // WROUGHT-IRON CEMETERY / PARK FENCE WITH STONE PILLARS ACROSS THE STREET!
  // =========================================================================
  const ironFenceZ = -28.9;
  const pillarXs = [-26, -18, -10.5, -3.8, 3.8, 10.5, 18, 26];

  pillarXs.forEach((px) => {
    const pGroup = new THREE.Group();
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.86, 2.75, 0.86), stoneMat);
    col.position.y = 1.375;
    col.castShadow = true;
    col.receiveShadow = true;
    col.userData.surface = 'concrete';
    pGroup.add(col);
    envColliders.push(col);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.22, 1.06), stoneMat);
    cap.position.y = 2.82;
    cap.castShadow = true;
    pGroup.add(cap);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.35, 4), stoneMat);
    finial.position.y = 3.08;
    finial.rotation.y = Math.PI * 0.25;
    pGroup.add(finial);

    pGroup.position.set(px, 0, ironFenceZ);
    scene.add(pGroup);
  });

  // Wrought-iron fence segments between pillars (leave central gap x = -3.8..+3.8 open/half-open gate!)
  const fenceSpans = [
    [-26, -18],
    [-18, -10.5],
    [-10.5, -3.8],
    [3.8, 10.5],
    [10.5, 18],
    [18, 26],
  ];
  const picketGeo = new THREE.CylinderGeometry(0.028, 0.028, 2.25, 5);
  const spearGeo = new THREE.ConeGeometry(0.055, 0.18, 4);

  fenceSpans.forEach(([x1, x2]) => {
    const spanLen = x2 - x1;
    const midX = (x1 + x2) * 0.5;

    // Low concrete curb wall under iron pickets
    const wall = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.52, 0.35), stoneMat);
    wall.position.set(midX, 0.26, ironFenceZ);
    wall.receiveShadow = true;
    scene.add(wall);

    // Horizontal iron bars
    [0.72, 2.25].forEach((hy) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.07, 0.07), ironMat);
      bar.position.set(midX, hy, ironFenceZ);
      scene.add(bar);
    });

    // Vertical pickets
    const count = Math.floor(spanLen / 0.36);
    for (let i = 1; i < count; i++) {
      const px = x1 + (i / count) * spanLen;
      const p = new THREE.Mesh(picketGeo, ironMat);
      p.position.set(px, 1.5, ironFenceZ);
      scene.add(p);
      const sp = new THREE.Mesh(spearGeo, ironMat);
      sp.position.set(px, 2.7, ironFenceZ);
      scene.add(sp);
    }
  });

  // Half-ajar wrought iron gates at the central cemetery entrance
  [-1, 1].forEach((side) => {
    const gate = new THREE.Group();
    const w = 3.2;
    [0.55, 2.2].forEach((hy) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.07), ironMat);
      bar.position.set(-side * w * 0.5, hy, 0);
      gate.add(bar);
    });
    for (let i = 1; i <= 8; i++) {
      const gx = -side * (i / 9) * w;
      const p = new THREE.Mesh(picketGeo, ironMat);
      p.position.set(gx, 1.45, 0);
      gate.add(p);
    }
    gate.position.set(side * 3.4, 0, ironFenceZ);
    // Swung open inward toward the cemetery so zombies pour straight through!
    gate.rotation.y = side * 1.18;
    scene.add(gate);
  });

  // =========================================================================
  // LUSH STYLIZED TREES, BUSHES, GRAVESTONES & DISTANT CONIFER TREELINE
  // =========================================================================
  // 2 Big Foreground Overhanging Trees flanking left & right edges of the yard (exact video framing!)
  const fgLeftTree = createStylizedTree({ scale: 1.52, seed: 31, detailed: true, barkMat });
  fgLeftTree.position.set(-8.6, 0, -6.5);
  scene.add(fgLeftTree);

  const fgRightTree = createStylizedTree({ scale: 1.56, seed: 47, detailed: true, barkMat });
  fgRightTree.position.set(8.8, 0, -6.2);
  scene.add(fgRightTree);

  // Iconic Rounded Deciduous Trees right behind the iron cemetery fence across the street!
  const bgTrees = [
    { x: -13.5, z: -33.5, scale: 1.48, seed: 61 },
    { x: -5.4, z: -34.2, scale: 1.42, seed: 73 },
    { x: 4.8, z: -33.6, scale: 1.52, seed: 89 },
    { x: 11.8, z: -35.8, scale: 1.18, seed: 103 },
    { x: 19.5, z: -34.5, scale: 1.55, seed: 117 },
    { x: -21.5, z: -35.0, scale: 1.5, seed: 131 },
  ];
  bgTrees.forEach((cfg) => {
    const t = createStylizedTree({ scale: cfg.scale, seed: cfg.seed, detailed: false, barkMat });
    t.position.set(cfg.x, 0, cfg.z);
    scene.add(t);
  });

  // Low bushes hugging OUTSIDE the picket fences & cemetery fence (never hiding crawlers inside the yard!)
  const bushMatA = new THREE.MeshStandardMaterial({ color: '#2b441d', roughness: 0.9 });
  const bushMatB = new THREE.MeshStandardMaterial({ color: '#3b5a27', roughness: 0.88 });
  const bushGeo = new THREE.IcosahedronGeometry(0.65, 1);

  const bushCoords = [
    [-7.8, -14.8, 1.3], [-8.4, -10.5, 1.15], [7.8, -14.6, 1.35], [8.5, -10.2, 1.15],
    [-9.2, -17.2, 1.6], [9.4, -17.0, 1.7], [-8.2, -30.5, 1.4], [8.2, -30.2, 1.45],
    [-14.5, -30.8, 1.6], [14.8, -30.5, 1.55],
  ];
  bushCoords.forEach(([bx, bz, bs], idx) => {
    for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(bushGeo, (idx + k) % 2 === 0 ? bushMatA : bushMatB);
      b.position.set(bx + (rand() - 0.5) * 1.1, 0.35 * bs, bz + (rand() - 0.5) * 0.9);
      b.scale.set(bs * (0.8 + rand() * 0.5), bs * (0.65 + rand() * 0.35), bs * (0.8 + rand() * 0.5));
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
    }
  });

  // Low weathered wooden/stone barricade line across the front yard at z = -3.35
  // Gives a clear visual defense line AND keeps every attacking zombie comfortably inside the player's field of fire!
  const barricadeGroup = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), pillarMat);
    post.position.set(i * 1.15, 0.28, -3.35);
    post.rotation.z = (rand() - 0.5) * 0.08;
    post.castShadow = true;
    post.receiveShadow = true;
    barricadeGroup.add(post);
  }
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.13, 0.16), sillMat);
  topBar.position.set(0, 0.44, -3.35);
  topBar.castShadow = true;
  topBar.receiveShadow = true;
  barricadeGroup.add(topBar);
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.14), sillMat);
  lowBar.position.set(0, 0.20, -3.35);
  lowBar.castShadow = true;
  lowBar.receiveShadow = true;
  barricadeGroup.add(lowBar);
  scene.add(barricadeGroup);

  // Subtle mossy weed tufts hugging strictly along the left & right wooden picket fence bases
  const tuftMat = new THREE.MeshStandardMaterial({ color: '#395724', roughness: 0.94 });
  const tuftGeo = new THREE.DodecahedronGeometry(0.28, 1);
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const t = rand();
    const gz = THREE.MathUtils.lerp(-1.5, -17.0, t);
    const fenceX = side * THREE.MathUtils.lerp(2.95, 6.25, t);
    const clump = new THREE.Mesh(tuftGeo, tuftMat);
    clump.position.set(fenceX - side * (0.25 + rand() * 0.45), 0.14, gz);
    clump.scale.set(0.85 + rand() * 0.6, 0.55 + rand() * 0.45, 0.85 + rand() * 0.6);
    clump.rotation.set(rand(), rand() * Math.PI, rand());
    clump.receiveShadow = true;
    scene.add(clump);
  }

  // Crooked moonlit tombstones visible beyond the iron cemetery fence
  const tombGeo = new THREE.BoxGeometry(0.72, 1.25, 0.24);
  for (let i = 0; i < 14; i++) {
    const tx = (rand() - 0.5) * 34;
    if (Math.abs(tx) < 2.2) continue;
    const tz = -31.8 - rand() * 14;
    const tomb = new THREE.Mesh(tombGeo, stoneMat);
    tomb.position.set(tx, 0.55, tz);
    tomb.rotation.set((rand() - 0.5) * 0.16, (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.18);
    tomb.castShadow = true;
    scene.add(tomb);
  }

  // Soft distant misty forest treeline silhouettes along horizon (tiered layered pines so no harsh raw triangles!)
  const pineMat = new THREE.MeshStandardMaterial({ color: '#394a5e', roughness: 1.0 });
  const tierBottom = new THREE.ConeGeometry(2.6, 5.2, 7);
  const tierMid = new THREE.ConeGeometry(2.0, 4.5, 7);
  const tierTop = new THREE.ConeGeometry(1.3, 3.6, 7);
  for (let i = 0; i < 38; i++) {
    const px = -64 + i * 3.5 + (rand() - 0.5) * 2.2;
    const pz = -64 - rand() * 20;
    const s = 0.72 + rand() * 0.65;
    const pGroup = new THREE.Group();
    const b = new THREE.Mesh(tierBottom, pineMat);
    b.position.y = 2.6;
    const m = new THREE.Mesh(tierMid, pineMat);
    m.position.y = 5.2;
    const t = new THREE.Mesh(tierTop, pineMat);
    t.position.y = 7.4;
    pGroup.add(b, m, t);
    pGroup.position.set(px, 0, pz);
    pGroup.scale.set(s, s * (0.85 + rand() * 0.35), s);
    scene.add(pGroup);
  }

  // =========================================================================
  // OVERHEAD UTILITY / POWER LINES (ICONIC SUBURBAN NIGHT SILHOUETTE!)
  // =========================================================================
  const cableMat = new THREE.LineBasicMaterial({ color: '#171c28', transparent: true, opacity: 0.72 });
  const cables = [
    { y: 10.6, z: -18.5, sag: 1.15, tilt: 0.7 },
    { y: 11.4, z: -19.2, sag: 1.35, tilt: 0.9 },
    { y: 9.8, z: -17.8, sag: 0.95, tilt: 0.5 },
  ];
  cables.forEach((c) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const x = THREE.MathUtils.lerp(-32, 32, t);
      const parabola = 4 * t * (1 - t);
      const y = c.y + (t - 0.5) * c.tilt * 2 - parabola * c.sag;
      pts.push(new THREE.Vector3(x, y, c.z));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    scene.add(new THREE.Line(lineGeo, cableMat));
  });

  // =========================================================================
  // FLOATING NIGHT FIREFLIES / ATMOSPHERIC SPORES
  // =========================================================================
  const fireflyCount = 42;
  const ffPositions = new Float32Array(fireflyCount * 3);
  const ffBase = [];
  for (let i = 0; i < fireflyCount; i++) {
    const x = (rand() - 0.5) * 24;
    const y = 0.7 + rand() * 4.2;
    const z = -4 - rand() * 28;
    ffPositions[i * 3] = x;
    ffPositions[i * 3 + 1] = y;
    ffPositions[i * 3 + 2] = z;
    ffBase.push({ x, y, z, phase: rand() * Math.PI * 2, speed: 0.5 + rand() * 0.9 });
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPositions, 3));
  const ffMat = new THREE.PointsMaterial({
    map: createGlowTexture(),
    color: '#c9f584',
    size: 0.24,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  scene.add(fireflies);

  return {
    envColliders,
    update(time) {
      // Gentle nocturnal drift of fireflies
      const arr = ffGeo.attributes.position.array;
      for (let i = 0; i < fireflyCount; i++) {
        const b = ffBase[i];
        arr[i * 3] = b.x + Math.sin(time * b.speed + b.phase) * 0.45;
        arr[i * 3 + 1] = b.y + Math.cos(time * b.speed * 1.3 + b.phase) * 0.28;
        arr[i * 3 + 2] = b.z + Math.sin(time * b.speed * 0.7 + b.phase * 1.4) * 0.35;
      }
      ffGeo.attributes.position.needsUpdate = true;

      // Subtle warm porch lamp flicker
      interiorWarmLight.intensity = 9.2 + Math.sin(time * 5.2) * 0.25 + Math.sin(time * 13.7) * 0.12;
    },
  };
}
