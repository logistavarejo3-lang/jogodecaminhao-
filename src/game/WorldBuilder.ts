import * as THREE from 'three';
import {
  createAsphaltTexture,
  createSignTexture,
  createTerrainTexture,
} from './ProceduralAssets';
import {
  FuelStationInstance,
  RoadSignInstance,
  RouteConfig,
  SignKind,
  SpeedRadarInstance,
  TollPlazaInstance,
} from './types';

export interface TrafficVehicle {
  group: THREE.Group;
  z: number;
  laneOffset: number; // +2.4 same dir, -2.4 oncoming
  direction: 1 | -1; // -1 moves in -Z (same as player), +1 moves in +Z (oncoming)
  speedMps: number;
  length: number;
  width: number;
  baseSpeedMps: number;
}

export interface BuiltRadar {
  data: SpeedRadarInstance;
  flashLight: THREE.PointLight;
  flashMesh: THREE.Mesh;
  flashTimer: number;
}

export interface BuiltWorld {
  worldGroup: THREE.Group;
  roadMat: THREE.MeshStandardMaterial;
  signs: RoadSignInstance[];
  radars: BuiltRadar[];
  tolls: TollPlazaInstance[];
  fuelStations: FuelStationInstance[];
  traffic: TrafficVehicle[];
  rainPoints: THREE.Points;
  rainPositions: Float32Array;
  getRoadX: (z: number) => number;
  getRoadY: (z: number) => number;
  getRoadYaw: (z: number) => number;
  getRoadSlope: (z: number) => number;
}

export function getRoadCenterX(z: number, route: RouteConfig): number {
  const d = -z; // positive distance forward
  if (d <= 0) return 0;
  // Smooth ramp-in over first 120m so spawn at z=0 is straight
  const ramp = Math.min(1, d / 120);
  const f = route.curveFrequency;
  const a = route.curveAmplitude;
  return (
    ramp *
    (Math.sin(d * f) * a + Math.sin(d * f * 2.15) * (a * 0.35))
  );
}

export function getRoadElevationY(z: number, route: RouteConfig): number {
  const d = -z;
  if (d <= 0) return 0;
  const ramp = Math.min(1, d / 150);
  const f = route.hillFrequency;
  const a = route.hillAmplitude;
  return (
    ramp *
    (Math.sin(d * f) * a + Math.cos(d * f * 0.55) * (a * 0.35) - a * 0.35)
  );
}

function buildRoadRibbon(
  route: RouteConfig,
  startZ: number,
  endZ: number,
  step: number,
  halfWidth: number,
  yOffset: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let ring = 0;
  for (let z = startZ; z >= endZ; z -= step) {
    const cx = getRoadCenterX(z, route);
    const cy = getRoadElevationY(z, route) + yOffset;
    const dx = getRoadCenterX(z - 1, route) - getRoadCenterX(z + 1, route);
    const dz = -2;
    const len = Math.hypot(dx, dz) || 1;
    // Perpendicular vector on XZ plane pointing right (+X when going -Z)
    const rx = -dz / len;
    const rz = dx / len;

    positions.push(cx - rx * halfWidth, cy, z - rz * halfWidth);
    positions.push(cx + rx * halfWidth, cy, z + rz * halfWidth);

    const v = -z / 16;
    uvs.push(0, v);
    uvs.push(1, v);

    if (ring > 0) {
      const i0 = (ring - 1) * 2;
      const i1 = i0 + 1;
      const i2 = ring * 2;
      const i3 = i2 + 1;
      indices.push(i0, i1, i2);
      indices.push(i1, i3, i2);
    }
    ring++;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildTerrainRibbon(
  route: RouteConfig,
  startZ: number,
  endZ: number,
  step: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const offsets = [-190, -55, -8.5, 8.5, 55, 190];

  let ring = 0;
  for (let z = startZ; z >= endZ; z -= step) {
    const cx = getRoadCenterX(z, route);
    const cy = getRoadElevationY(z, route);
    const d = -z;

    offsets.forEach((off, idx) => {
      let y = cy - 0.12;
      if (Math.abs(off) > 20) {
        const hillNoise =
          Math.sin(d * 0.015 + off * 0.08) * (route.biome === 'serra' ? 9.5 : 3.5) +
          Math.cos(d * 0.007 - off * 0.04) * (route.biome === 'serra' ? 6.0 : 2.0);
        const bank = off > 0 && route.biome === 'litoral' ? -1.8 : Math.abs(off) * 0.06;
        y += hillNoise + bank;
      }
      positions.push(cx + off, y, z);
      uvs.push(idx / (offsets.length - 1), d / 240);
    });

    if (ring > 0) {
      const cols = offsets.length;
      for (let c = 0; c < cols - 1; c++) {
        const a = (ring - 1) * cols + c;
        const b = a + 1;
        const dIdx = ring * cols + c;
        const e = dIdx + 1;
        indices.push(a, dIdx, b);
        indices.push(b, dIdx, e);
      }
    }
    ring++;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSignMesh(
  sign: RoadSignInstance,
  maxAnisotropy: number,
  route: RouteConfig
): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.35 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.5 });

  const isWide =
    sign.kind === 'highway_info' ||
    sign.kind === 'radar_ahead' ||
    sign.kind === 'toll_ahead' ||
    sign.kind === 'fuel_ahead';

  const tex = createSignTexture(sign.kind, maxAnisotropy, sign.label, sign.subLabel);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.05,
    emissive: 0xffffff,
    emissiveMap: tex,
    emissiveIntensity: 0.16,
  });

  if (sign.side === 'gantry') {
    // Overhead green BR highway sign gantry
    const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 6.4, 8);
    const pL = new THREE.Mesh(postGeo, poleMat);
    pL.position.set(-7.2, 3.2, 0);
    g.add(pL);
    const pR = new THREE.Mesh(postGeo, poleMat);
    pR.position.set(7.2, 3.2, 0);
    g.add(pR);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.25, 0.25), poleMat);
    beam.position.set(0, 6.2, 0);
    g.add(beam);

    const board = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.5, 0.14), [
      backMat,
      backMat,
      backMat,
      backMat,
      faceMat,
      backMat,
    ]);
    board.position.set(0, 5.4, 0.1);
    g.add(board);
  } else {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.4, 8), poleMat);
    post.position.set(0, 1.7, 0);
    post.castShadow = true;
    g.add(post);

    const w = isWide ? 2.6 : 1.35;
    const h = isWide ? 1.3 : 1.35;
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.06), [
      backMat,
      backMat,
      backMat,
      backMat,
      faceMat,
      backMat,
    ]);
    board.position.set(0, 2.85, 0.05);
    g.add(board);
  }

  const xCenter = getRoadCenterX(sign.z, route);
  const yCenter = getRoadElevationY(sign.z, route);
  const lateral = sign.side === 'gantry' ? 0 : sign.side === 'right' ? 7.2 : -7.2;

  g.position.set(xCenter + lateral, yCenter, sign.z);

  // Orient facing oncoming player (-Z direction -> +Z faces player)
  const dx = getRoadCenterX(sign.z - 2, route) - getRoadCenterX(sign.z + 2, route);
  const yaw = Math.atan2(-dx, 4);
  g.rotation.y = yaw;

  return g;
}

function createSpeedRadarMesh(
  z: number,
  speedLimit: number,
  route: RouteConfig,
  maxAnisotropy: number
): BuiltRadar {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.78, roughness: 0.3 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });

  // Vertical pole on right shoulder + cantilever arm over road
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 10), metalMat);
  pole.position.set(7.4, 3.1, 0);
  pole.castShadow = true;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.22, 0.22), metalMat);
  arm.position.set(3.2, 5.9, 0);
  g.add(arm);

  // Camera housing over right lane
  const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.7), darkMat);
  camBox.position.set(2.4, 5.55, 0);
  g.add(camBox);

  // Glowing LED camera lens
  const lens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12),
    new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xef4444, emissiveIntensity: 0.8 })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.set(2.4, 5.52, 0.36);
  g.add(lens);

  // Electronic speed display sign next to camera
  const signTex = createSignTexture(
    `speed_${speedLimit}` as SignKind,
    maxAnisotropy
  );
  const limitBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 1.3),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  limitBoard.position.set(4.5, 5.3, 0.14);
  g.add(limitBoard);

  // Strobe flash bulb + point light
  const flashMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
  );
  flashMesh.position.set(1.8, 5.55, 0.35);
  g.add(flashMesh);

  const flashLight = new THREE.PointLight(0xffffff, 0, 45);
  flashLight.position.set(1.8, 5.4, 1.5);
  g.add(flashLight);

  g.position.set(getRoadCenterX(z, route), getRoadElevationY(z, route), z);
  const dx = getRoadCenterX(z - 2, route) - getRoadCenterX(z + 2, route);
  g.rotation.y = Math.atan2(-dx, 4);

  return {
    data: {
      id: `radar_${Math.abs(z)}`,
      z,
      speedLimit,
      triggered: false,
      passedOk: false,
      detectedSpeed: null,
    },
    flashLight,
    flashMesh,
    flashTimer: 0,
  };
}

function createTollPlazaMesh(z: number, route: RouteConfig, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.4 });
  const boothMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 });

  // Pillars
  [-6.8, -0.2, 6.8].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.6, 2.2), pillarMat);
    p.position.set(x, 2.8, 0);
    p.castShadow = true;
    g.add(p);
  });

  // Canopy roof
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(15.6, 1.2, 5.4), roofMat);
  canopy.position.set(0, 6.0, 0);
  canopy.castShadow = true;
  g.add(canopy);

  // Toll booth cabin
  const booth = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 2.6), boothMat);
  booth.position.set(-0.2, 1.6, 0);
  g.add(booth);

  // Overhead "PEDÁGIO SEM PARAR" board
  const tex = createSignTexture('toll_ahead', maxAnisotropy, 'PEDÁGIO', 'VIA EXPRESSA · SEM PARAR');
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.3),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.35,
    })
  );
  board.position.set(2.8, 6.0, 2.75);
  g.add(board);

  // Raised green barrier bar on right lane (Sem Parar)
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.12, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.4 })
  );
  gate.position.set(1.9, 4.1, 0);
  gate.rotation.z = 0.72;
  g.add(gate);

  g.position.set(getRoadCenterX(z, route), getRoadElevationY(z, route), z);
  const dx = getRoadCenterX(z - 2, route) - getRoadCenterX(z + 2, route);
  g.rotation.y = Math.atan2(-dx, 4);
  return g;
}

function createFuelStationMesh(z: number, route: RouteConfig, maxAnisotropy: number): THREE.Group {
  const g = new THREE.Group();
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.3 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.4 });

  // Station building on right shoulder (x = +12.5)
  const building = new THREE.Mesh(new THREE.BoxGeometry(5.5, 3.6, 10), wallMat);
  building.position.set(15.5, 1.8, 0);
  building.castShadow = true;
  g.add(building);

  // Fuel canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.7, 11), canopyMat);
  canopy.position.set(10.5, 4.8, 0);
  canopy.castShadow = true;
  g.add(canopy);

  // Canopy pillars + Diesel pumps
  [-3.8, 3.8].forEach((zp) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 4.8, 8), wallMat);
    col.position.set(10.5, 2.4, zp);
    g.add(col);

    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.7, 0.9), pumpMat);
    pump.position.set(10.5, 0.85, zp * 0.45);
    g.add(pump);
  });

  const tex = createSignTexture('fuel_ahead', maxAnisotropy, 'POSTO RODOVIÁRIO', 'DIESEL S-10 · PARADA');
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.8),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.35,
    })
  );
  signMesh.position.set(10.5, 4.8, 5.56);
  g.add(signMesh);

  g.position.set(getRoadCenterX(z, route), getRoadElevationY(z, route), z);
  const dx = getRoadCenterX(z - 2, route) - getRoadCenterX(z + 2, route);
  g.rotation.y = Math.atan2(-dx, 4);
  return g;
}

function createTrafficVehicleMesh(type: 'car' | 'bus' | 'truck', colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.35 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.6 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.8,
  });

  if (type === 'car') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 4.2), bodyMat);
    base.position.set(0, 0.65, 0);
    base.castShadow = true;
    g.add(base);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 2.2), glassMat);
    cabin.position.set(0, 1.25, 0.15);
    g.add(cabin);

    // Wheels
    [
      [-0.88, -1.25],
      [0.88, -1.25],
      [-0.88, 1.25],
      [0.88, 1.25],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.34, wz);
      g.add(w);
    });

    // Lights (-Z is forward for traffic vehicle local space)
    [-0.65, 0.65].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), headMat);
      hl.position.set(lx, 0.68, -2.11);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), tailMat);
      tl.position.set(lx, 0.68, 2.11);
      g.add(tl);
    });
  } else if (type === 'bus') {
    // Ônibus rodoviário brasileiro
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.75, 11.2), bodyMat);
    body.position.set(0, 1.85, 0);
    body.castShadow = true;
    g.add(body);

    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(2.51, 0.92, 10.6), glassMat);
    glassBand.position.set(0, 2.4, -0.1);
    g.add(glassBand);

    [-1.08, 1.08].forEach((wx) => {
      [-3.5, 3.2].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 14), darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.5, wz);
        g.add(w);
      });
    });

    [-0.9, 0.9].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.06), headMat);
      hl.position.set(lx, 0.88, -5.61);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.18, 0.06), tailMat);
      tl.position.set(lx, 0.95, 5.61);
      g.add(tl);
    });
  } else {
    // Cargo truck
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.2, 2.2), bodyMat);
    cab.position.set(0, 1.6, -2.6);
    cab.castShadow = true;
    g.add(cab);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.42, 2.55, 5.6),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
    );
    cargo.position.set(0, 1.8, 1.4);
    cargo.castShadow = true;
    g.add(cargo);

    [-1.02, 1.02].forEach((wx) => {
      [-2.6, 2.2].forEach((wz) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 14), darkMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.48, wz);
        g.add(w);
      });
    });

    [-0.85, 0.85].forEach((lx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headMat);
      hl.position.set(lx, 0.78, -3.71);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), tailMat);
      tl.position.set(lx, 0.78, 4.21);
      g.add(tl);
    });
  }

  return g;
}

export function buildRouteWorld(
  route: RouteConfig,
  maxAnisotropy: number
): BuiltWorld {
  const worldGroup = new THREE.Group();
  const totalLen = route.distanceMeters + 450;

  // 1. Road Surface + Shoulders + Terrain
  const asphaltTex = createAsphaltTexture(maxAnisotropy);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const roadGeo = buildRoadRibbon(route, 80, -totalLen, 8, 6.0, 0.03);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  worldGroup.add(roadMesh);

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: route.biome === 'cerrado' ? 0x7c4a2d : 0x475569,
    roughness: 0.92,
  });
  const shoulderGeo = buildRoadRibbon(route, 80, -totalLen, 10, 8.2, 0.01);
  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  worldGroup.add(shoulderMesh);

  const terrainTex = createTerrainTexture(route.biome, maxAnisotropy);
  const terrainMat = new THREE.MeshStandardMaterial({
    map: terrainTex,
    roughness: 0.95,
    metalness: 0.02,
  });
  const terrainGeo = buildTerrainRibbon(route, 80, -totalLen, 20);
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // Coastal ocean strip for Litoral route
  if (route.biome === 'litoral') {
    const oceanGeo = new THREE.PlaneGeometry(500, totalLen + 600);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.18,
      metalness: 0.55,
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(270, -4.5, -totalLen / 2);
    worldGroup.add(ocean);
  }

  // 2. Instanced Guardrail Posts along curves & biome trees
  const postCount = Math.floor(totalLen / 18);
  const postGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.4 });
  const guardPosts = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
  const dummy = new THREE.Object3D();

  let pIdx = 0;
  for (let i = 0; i < postCount; i++) {
    const z = -i * 18;
    const cx = getRoadCenterX(z, route);
    const cy = getRoadElevationY(z, route);
    [-6.6, 6.6].forEach((side) => {
      dummy.position.set(cx + side, cy + 0.42, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      guardPosts.setMatrixAt(pIdx++, dummy.matrix);
    });
  }
  guardPosts.instanceMatrix.needsUpdate = true;
  guardPosts.computeBoundingSphere();
  worldGroup.add(guardPosts);

  // Instanced Biome Trees (Trunks + Foliage Crowns)
  const treeCount = 460;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.36, 4.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

  const crownGeo =
    route.biome === 'litoral'
      ? new THREE.ConeGeometry(2.6, 2.2, 7)
      : route.biome === 'serra'
      ? new THREE.ConeGeometry(2.5, 5.2, 7)
      : new THREE.DodecahedronGeometry(2.4, 0);

  const crownMat = new THREE.MeshStandardMaterial({
    color: route.biome === 'cerrado' ? 0x4d7c0f : 0x166534,
    roughness: 0.85,
  });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
  const treeColor = new THREE.Color();

  for (let i = 0; i < treeCount; i++) {
    const z = -60 - (i / treeCount) * (totalLen - 100) + (Math.random() - 0.5) * 14;
    const side = i % 2 === 0 ? 1 : -1;
    const lateral = side * (16 + Math.random() * 58);
    const cx = getRoadCenterX(z, route);
    const cy = getRoadElevationY(z, route);
    const scale = 0.8 + Math.random() * 0.7;

    dummy.position.set(cx + lateral, cy + 2.0 * scale, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(cx + lateral, cy + (route.biome === 'cerrado' ? 4.1 : 5.2) * scale, z);
    dummy.updateMatrix();
    crowns.setMatrixAt(i, dummy.matrix);

    if (route.biome === 'cerrado') {
      treeColor.setHSL(0.22 + Math.random() * 0.07, 0.55, 0.28 + Math.random() * 0.12);
    } else {
      treeColor.setHSL(0.32 + Math.random() * 0.06, 0.55, 0.22 + Math.random() * 0.12);
    }
    crowns.setColorAt(i, treeColor);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  worldGroup.add(trunks);
  worldGroup.add(crowns);

  // 3. Plan Traffic Signs, Radars, Toll Plazas & Service Stations along the route
  const signs: RoadSignInstance[] = [];
  const radars: BuiltRadar[] = [];
  const tolls: TollPlazaInstance[] = [];
  const fuelStations: FuelStationInstance[] = [];

  const dist = route.distanceMeters;

  // Opening Highway Gantry
  signs.push({
    id: 'sign_start_gantry',
    z: -140,
    side: 'gantry',
    kind: 'highway_info',
    label: `${route.code} · ${route.destination.toUpperCase()}`,
    subLabel: `${(dist / 1000).toFixed(1)} KM · BOA VIAGEM`,
  });

  // Initial speed limit sign
  signs.push({
    id: 'sign_speed_start',
    z: -240,
    side: 'right',
    kind: `speed_${route.defaultSpeedLimit}` as SignKind,
    speedLimit: route.defaultSpeedLimit,
  });

  // Generate dynamic zones along route: Speed zones + Radars + Warnings
  const radarCount = 5;
  for (let r = 1; r <= radarCount; r++) {
    const radarZ = -Math.round((dist * r) / (radarCount + 0.6));
    // Vary speed limit for realism (60 in sharp/toll zones, 80 or 100 on straights)
    const speedLimit =
      r === 2 || r === 4
        ? 60
        : route.defaultSpeedLimit >= 100 && r === 3
        ? 100
        : 80;

    // 260m ahead: Speed limit R-19 sign
    signs.push({
      id: `sign_limit_r${r}`,
      z: radarZ + 280,
      side: 'right',
      kind: `speed_${speedLimit}` as SignKind,
      speedLimit,
    });

    // 180m ahead: Fiscalização Eletrônica warning sign
    signs.push({
      id: `sign_radar_warn_${r}`,
      z: radarZ + 180,
      side: 'right',
      kind: 'radar_ahead',
      label: `RADAR ${speedLimit} km/h`,
      subLabel: 'FISCALIZAÇÃO ELETRÔNICA',
      speedLimit,
    });

    // Build 3D Speed Radar gantry
    const builtRadar = createSpeedRadarMesh(radarZ, speedLimit, route, maxAnisotropy);
    worldGroup.add(builtRadar.flashLight.parent!); // Parent is the radar group
    radars.push(builtRadar);

    // Restore default limit 160m after radar if lower
    if (speedLimit < route.defaultSpeedLimit) {
      signs.push({
        id: `sign_restore_r${r}`,
        z: radarZ - 160,
        side: 'right',
        kind: `speed_${route.defaultSpeedLimit}` as SignKind,
        speedLimit: route.defaultSpeedLimit,
      });
    }
  }

  // Add curve, steep hill, no overtake, slippery, and roadworks signs
  const warningPositions = [0.14, 0.28, 0.44, 0.62, 0.76, 0.9];
  const warningKinds: SignKind[] = [
    'curve_right',
    'steep_hill',
    'no_overtake',
    'slippery',
    'curve_left',
    'roadworks',
  ];

  warningPositions.forEach((p, idx) => {
    const wz = -Math.round(dist * p);
    const kind = warningKinds[idx % warningKinds.length];
    signs.push({
      id: `sign_warn_${idx}`,
      z: wz,
      side: 'right',
      kind,
    });

    // If roadworks, place 3D orange safety cones along the shoulder/edge
    if (kind === 'roadworks') {
      const coneGeo = new THREE.ConeGeometry(0.28, 0.78, 10);
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.25,
        roughness: 0.4,
      });
      for (let c = 0; c < 6; c++) {
        const cz = wz - 40 - c * 14;
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(getRoadCenterX(cz, route) + 5.1, getRoadElevationY(cz, route) + 0.39, cz);
        worldGroup.add(cone);
      }
    }
  });

  // Toll Plaza around 48% of route
  const tollZ = -Math.round(dist * 0.48);
  signs.push({
    id: 'sign_toll_ahead',
    z: tollZ + 260,
    side: 'right',
    kind: 'toll_ahead',
    subLabel: 'A 250 METROS · R$ 28,60',
  });
  const tollMesh = createTollPlazaMesh(tollZ, route, maxAnisotropy);
  worldGroup.add(tollMesh);
  tolls.push({
    id: 'toll_1',
    z: tollZ,
    fee: 28.6,
    paid: false,
  });

  // Service Station (Posto) around 68% of route
  const fuelZ = -Math.round(dist * 0.68);
  signs.push({
    id: 'sign_fuel_ahead',
    z: fuelZ + 240,
    side: 'right',
    kind: 'fuel_ahead',
    subLabel: 'A 240 METROS · DIESEL S-10',
  });
  const fuelMesh = createFuelStationMesh(fuelZ, route, maxAnisotropy);
  worldGroup.add(fuelMesh);
  fuelStations.push({
    id: 'fuel_1',
    z: fuelZ,
    refueled: false,
  });

  // Destination Arrival Gantry
  signs.push({
    id: 'sign_arrival',
    z: -dist,
    side: 'gantry',
    kind: 'highway_info',
    label: `CHEGADA: ${route.destination.toUpperCase()}`,
    subLabel: 'ENTREGA CONCLUÍDA COM SUCESSO',
  });

  // Build all sign meshes
  signs.sort((a, b) => b.z - a.z);
  signs.forEach((s) => {
    worldGroup.add(createSignMesh(s, maxAnisotropy, route));
  });

  // 4. AI Traffic Vehicles
  const traffic: TrafficVehicle[] = [];
  const palette = [0xe2e8f0, 0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x475569];
  const types: ('car' | 'bus' | 'truck')[] = ['car', 'car', 'truck', 'bus', 'car'];

  for (let i = 0; i < 20; i++) {
    const isOncoming = i % 2 === 1;
    const tType = types[i % types.length];
    const color = palette[i % palette.length];
    const mesh = createTrafficVehicleMesh(tType, color);

    const z = isOncoming
      ? -180 - i * (dist / 22)
      : -120 - i * (dist / 22);
    const laneOffset = isOncoming ? -2.4 : 2.4;
    const baseSpeed = tType === 'car' ? 21 : tType === 'bus' ? 18 : 15; // m/s (54-75 km/h)

    if (isOncoming) {
      mesh.rotation.y = Math.PI;
    }

    worldGroup.add(mesh);
    traffic.push({
      group: mesh,
      z,
      laneOffset,
      direction: isOncoming ? 1 : -1,
      speedMps: baseSpeed,
      baseSpeedMps: baseSpeed,
      length: tType === 'bus' ? 11 : tType === 'truck' ? 8 : 4.2,
      width: tType === 'car' ? 1.85 : 2.45,
    });
  }

  // 5. 3D Rain Particles (kept centered around truck in engine update)
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 44;
    rainPositions[i * 3 + 1] = Math.random() * 22;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 55;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xcbd5e1,
    size: 0.18,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  worldGroup.add(rainPoints);

  return {
    worldGroup,
    roadMat,
    signs,
    radars,
    tolls,
    fuelStations,
    traffic,
    rainPoints,
    rainPositions,
    getRoadX: (z: number) => getRoadCenterX(z, route),
    getRoadY: (z: number) => getRoadElevationY(z, route),
    getRoadYaw: (z: number) => {
      const dx = getRoadCenterX(z - 2, route) - getRoadCenterX(z + 2, route);
      return Math.atan2(-dx, 4);
    },
    getRoadSlope: (z: number) => {
      const dy = getRoadElevationY(z - 2, route) - getRoadElevationY(z + 2, route);
      return dy / 4;
    },
  };
}
