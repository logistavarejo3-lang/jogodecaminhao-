import * as THREE from 'three';
import { createMercosulPlateTexture, createReflectiveBumperTexture } from './ProceduralAssets';
import { TrailerOption } from './types';

export interface TruckRig {
  root: THREE.Group;
  cabGroup: THREE.Group;
  trailerGroup: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  steeringWheel: THREE.Group;
  wipers: THREE.Group[];
  headlightLeft: THREE.SpotLight;
  headlightRight: THREE.SpotLight;
  headlightMeshes: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  leftBlinkerMat: THREE.MeshStandardMaterial;
  rightBlinkerMat: THREE.MeshStandardMaterial;
  cabPaintMat: THREE.MeshPhysicalMaterial;
  cabinInteriorGroup: THREE.Group;
  setPaintColor: (hex: string) => void;
}

function buildWheel(radius: number, width: number, isDual = false): THREE.Group {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x17191d, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });

  const makeSingle = (offsetX: number) => {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.x = offsetX;
    tire.castShadow = true;
    g.add(tire);

    const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.x = offsetX;
    g.add(rim);

    const hubGeo = new THREE.CylinderGeometry(radius * 0.22, radius * 0.22, width + 0.05, 10);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.x = offsetX;
    g.add(hub);
  };

  if (isDual) {
    makeSingle(-width * 0.55);
    makeSingle(width * 0.55);
  } else {
    makeSingle(0);
  }

  return g;
}

export function buildBrazilianTruck(
  cabHex: string,
  trailer: TrailerOption,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): TruckRig {
  const root = new THREE.Group();
  const cabGroup = new THREE.Group();
  root.add(cabGroup);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  // Shared materials with varied PBR roughness/metalness
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.65, metalness: 0.45 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8, metalness: 0.15 });
  const cabPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(cabHex),
    roughness: 0.26,
    metalness: 0.45,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  // 1. Chassis frame rails (bottom-center grounded via wheel radius 0.52)
  const railGeo = new THREE.BoxGeometry(0.16, 0.26, 6.2);
  const leftRail = new THREE.Mesh(railGeo, chassisMat);
  leftRail.position.set(-0.55, 0.72, 0.4);
  leftRail.castShadow = true;
  cabGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, chassisMat);
  rightRail.position.set(0.55, 0.72, 0.4);
  rightRail.castShadow = true;
  cabGroup.add(rightRail);

  // Fifth-wheel coupling plate
  const fifthWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.12, 16), chassisMat);
  fifthWheel.position.set(0, 0.9, 2.2);
  cabGroup.add(fifthWheel);

  // Polished aluminum fuel tanks on both sides
  const tankGeo = new THREE.CylinderGeometry(0.32, 0.32, 1.55, 14);
  tankGeo.rotateX(Math.PI / 2);
  const tankL = new THREE.Mesh(tankGeo, chromeMat);
  tankL.position.set(-0.98, 0.68, 0.55);
  tankL.castShadow = true;
  cabGroup.add(tankL);

  const tankR = new THREE.Mesh(tankGeo, chromeMat);
  tankR.position.set(0.98, 0.68, 0.55);
  tankR.castShadow = true;
  cabGroup.add(tankR);

  // 2. Cab body (Scania/Volvo Brazilian cab-over silhouette)
  // Lower cab + bumper
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.45, 2.35), cabPaintMat);
  cabLower.position.set(0, 1.62, -1.35);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  cabGroup.add(cabLower);

  // Upper sleeper / high-roof cab
  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(2.36, 1.12, 2.15), cabPaintMat);
  cabUpper.position.set(0, 2.86, -1.25);
  cabUpper.castShadow = true;
  cabGroup.add(cabUpper);

  // Aerodynamic roof spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.42, 1.25), cabPaintMat);
  spoiler.position.set(0, 3.55, -0.75);
  spoiler.rotation.x = 0.22;
  cabGroup.add(spoiler);

  // Sun visor above windshield
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.2, 0.36), darkTrimMat);
  visor.position.set(0, 3.04, -2.42);
  visor.rotation.x = 0.25;
  cabGroup.add(visor);

  // Front grille (slatted dark trim + chrome bars)
  const grilleBg = new THREE.Mesh(new THREE.BoxGeometry(1.76, 1.05, 0.08), darkTrimMat);
  grilleBg.position.set(0, 1.55, -2.53);
  cabGroup.add(grilleBg);

  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.07, 0.1), chromeMat);
    bar.position.set(0, 1.22 + i * 0.22, -2.54);
    cabGroup.add(bar);
  }

  // Front bumper + Mercosul plate
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.42, 0.32), darkTrimMat);
  bumper.position.set(0, 0.72, -2.48);
  bumper.castShadow = true;
  cabGroup.add(bumper);

  const plateMat = new THREE.MeshStandardMaterial({
    map: createMercosulPlateTexture('BRS 4E29', maxAnisotropy),
    roughness: 0.4,
    metalness: 0.1,
  });
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.2), plateMat);
  frontPlate.position.set(0, 0.68, -2.65);
  frontPlate.rotation.y = Math.PI;
  cabGroup.add(frontPlate);

  // Windshield & Side mirrors
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 0.96), glassMat);
  windshield.position.set(0, 2.55, -2.36);
  windshield.rotation.y = Math.PI;
  windshield.renderOrder = 5;
  cabGroup.add(windshield);

  // Side mirrors
  [-1, 1].forEach((side) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.06), darkTrimMat);
    arm.position.set(side * 1.32, 2.48, -2.22);
    cabGroup.add(arm);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.2), darkTrimMat);
    mirrorHousing.position.set(side * 1.44, 2.38, -2.24);
    cabGroup.add(mirrorHousing);
  });

  // Exhaust stacks behind cab
  [-1, 1].forEach((side) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 10), chromeMat);
    stack.position.set(side * 1.12, 2.25, -0.05);
    cabGroup.add(stack);
  });

  // Headlight emissive lenses + SpotLights
  const headlightMeshes: THREE.Mesh[] = [];
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.2,
    roughness: 0.15,
  });
  [-0.92, 0.92].forEach((xPos) => {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), headMat);
    lens.position.set(xPos, 0.78, -2.62);
    cabGroup.add(lens);
    headlightMeshes.push(lens);
  });

  const headlightLeft = new THREE.SpotLight(0xfffbeb, 0, 95, Math.PI / 5, 0.45, 1.2);
  headlightLeft.position.set(-0.9, 0.9, -2.65);
  headlightLeft.target.position.set(-0.6, 0.1, -34);
  cabGroup.add(headlightLeft);
  cabGroup.add(headlightLeft.target);

  const headlightRight = new THREE.SpotLight(0xfffbeb, 0, 95, Math.PI / 5, 0.45, 1.2);
  headlightRight.position.set(0.9, 0.9, -2.65);
  headlightRight.target.position.set(0.6, 0.1, -34);
  cabGroup.add(headlightRight);
  cabGroup.add(headlightRight.target);

  // Cab roof amber marker lights
  const markerMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
  });
  [-0.75, 0, 0.75].forEach((x) => {
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.08), markerMat);
    marker.position.set(x, 3.43, -2.33);
    cabGroup.add(marker);
  });

  // 3. Truck Tractor Wheels (Front steering + 2 Dual Rear Drive Axles)
  const wheelRadius = 0.52;
  [-1.06, 1.06].forEach((x) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, wheelRadius, -1.65);
    const w = buildWheel(wheelRadius, 0.32, false);
    pivot.add(w);
    cabGroup.add(pivot);
    frontSteerPivots.push(pivot);
    w.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) wheels.push(c as THREE.Mesh);
    });
  });

  [1.45, 2.75].forEach((zPos) => {
    [-1.02, 1.02].forEach((x) => {
      const w = buildWheel(wheelRadius, 0.28, true);
      w.position.set(x, wheelRadius, zPos);
      cabGroup.add(w);
      w.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) wheels.push(c as THREE.Mesh);
      });
    });
  });

  // 4. First-Person Cabin Interior (visible in 'cabine' camera mode)
  const cabinInteriorGroup = new THREE.Group();
  cabGroup.add(cabinInteriorGroup);

  const dashMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.72, metalness: 0.15 });
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.42, 0.56), dashMat);
  dashBase.position.set(0, 1.98, -2.02);
  cabinInteriorGroup.add(dashBase);

  // Digital gauge cluster glow inside cabin
  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.18),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  clusterScreen.position.set(-0.55, 2.16, -1.73);
  clusterScreen.rotation.x = -0.35;
  cabinInteriorGroup.add(clusterScreen);

  const clusterAccent = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.04),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  clusterAccent.position.set(-0.55, 2.2, -1.725);
  clusterAccent.rotation.x = -0.35;
  cabinInteriorGroup.add(clusterAccent);

  // Steering wheel (Brazilian truck large wheel angled ergonomically)
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.55, 2.04, -1.58);
  steeringWheel.rotation.x = -0.52;
  const swRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.22, 0.024, 10, 24),
    new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.55, metalness: 0.2 })
  );
  steeringWheel.add(swRim);
  const swHub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), darkTrimMat);
  swHub.rotation.x = Math.PI / 2;
  steeringWheel.add(swHub);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.2, 0.02), darkTrimMat);
    const angle = (i * Math.PI * 2) / 3 + Math.PI / 6;
    spoke.position.set(Math.cos(angle) * 0.1, Math.sin(angle) * 0.1, 0);
    spoke.rotation.z = angle + Math.PI / 2;
    steeringWheel.add(spoke);
  }
  cabinInteriorGroup.add(steeringWheel);

  // Windshield Wipers (placed just outside windshield, visible from inside & outside)
  const wipers: THREE.Group[] = [];
  [-0.52, 0.35].forEach((wx) => {
    const wiperPivot = new THREE.Group();
    wiperPivot.position.set(wx, 2.08, -2.38);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.72, 0.025), darkTrimMat);
    blade.position.set(0, 0.36, 0);
    wiperPivot.add(blade);
    cabGroup.add(wiperPivot);
    wipers.push(wiperPivot);
  });

  // 5. Semi-Trailer (Coupled behind the tractor)
  const trailerGroup = new THREE.Group();
  trailerGroup.position.set(0, 0, 2.2); // Pivot around fifth wheel
  root.add(trailerGroup);

  const trailerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(trailer.colorHex),
    roughness: trailer.id === 'tanque' ? 0.22 : 0.48,
    metalness: trailer.id === 'tanque' ? 0.82 : 0.2,
  });

  // Trailer chassis beam
  const tChassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 10.6), chassisMat);
  tChassis.position.set(0, 0.96, 4.7);
  tChassis.castShadow = true;
  trailerGroup.add(tChassis);

  // Trailer cargo body depending on type
  if (trailer.id === 'tanque') {
    const tankBody = new THREE.Mesh(
      new THREE.CylinderGeometry(1.18, 1.18, 10.2, 20),
      trailerMat
    );
    tankBody.rotation.x = Math.PI / 2;
    tankBody.position.set(0, 2.35, 4.7);
    tankBody.castShadow = true;
    trailerGroup.add(tankBody);

    // Hazard stripe
    const hazardBand = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.2, 0.45, 20),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
    );
    hazardBand.rotation.x = Math.PI / 2;
    hazardBand.position.set(0, 2.35, 8.6);
    trailerGroup.add(hazardBand);
  } else if (trailer.id === 'graneleiro') {
    // Grain carrier with side ribs & tarp top
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.48, 1.95, 10.5), trailerMat);
    body.position.set(0, 2.1, 4.7);
    body.castShadow = true;
    trailerGroup.add(body);

    const tarp = new THREE.Mesh(
      new THREE.CylinderGeometry(1.24, 1.24, 10.4, 12, 1, false, 0, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 })
    );
    tarp.rotation.z = Math.PI / 2;
    tarp.rotation.y = Math.PI / 2;
    tarp.scale.set(1, 0.28, 1);
    tarp.position.set(0, 3.06, 4.7);
    trailerGroup.add(tarp);
  } else {
    // Baú Refrigerado or Sider Carga Geral
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.52, 2.65, 10.6), trailerMat);
    body.position.set(0, 2.44, 4.7);
    body.castShadow = true;
    body.receiveShadow = true;
    trailerGroup.add(body);

    if (trailer.id === 'bau') {
      // Front refrigeration unit (Thermo King style)
      const thermoUnit = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 0.72, 0.42),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
      );
      thermoUnit.position.set(0, 3.32, -0.75);
      trailerGroup.add(thermoUnit);
    }
  }

  // Brazilian CONTRAN zebra reflective rear bumper
  const bumperTex = createReflectiveBumperTexture(maxAnisotropy);
  const rearBumper = new THREE.Mesh(
    new THREE.BoxGeometry(2.44, 0.24, 0.14),
    new THREE.MeshStandardMaterial({ map: bumperTex, roughness: 0.35 })
  );
  rearBumper.position.set(0, 0.62, 10.02);
  trailerGroup.add(rearBumper);

  // Rear Brake Lights & Left/Right Turn Signals
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });
  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.0,
    roughness: 0.2,
  });

  [-0.95, 0.95].forEach((x) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.06), brakeLightMat);
    tail.position.set(x, 0.96, 10.02);
    trailerGroup.add(tail);
  });

  const leftBlink = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), leftBlinkerMat);
  leftBlink.position.set(-1.18, 0.96, 10.02);
  trailerGroup.add(leftBlink);

  const rightBlink = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.06), rightBlinkerMat);
  rightBlink.position.set(1.18, 0.96, 10.02);
  trailerGroup.add(rightBlink);

  // Side underrun protection bars (Protetor Lateral CONTRAN)
  [-1.22, 1.22].forEach((x) => {
    const sideGuard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 4.2), chromeMat);
    sideGuard.position.set(x, 0.72, 3.2);
    trailerGroup.add(sideGuard);
  });

  // Triple-axle trailer wheels
  [6.6, 7.85, 9.1].forEach((zPos) => {
    [-1.02, 1.02].forEach((x) => {
      const w = buildWheel(wheelRadius, 0.28, true);
      w.position.set(x, wheelRadius, zPos);
      trailerGroup.add(w);
      w.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) wheels.push(c as THREE.Mesh);
      });
    });
  });

  if (isSoftwareGl) {
    headlightLeft.castShadow = false;
    headlightRight.castShadow = false;
  }

  return {
    root,
    cabGroup,
    trailerGroup,
    wheels,
    frontSteerPivots,
    steeringWheel,
    wipers,
    headlightLeft,
    headlightRight,
    headlightMeshes,
    brakeLightMat,
    leftBlinkerMat,
    rightBlinkerMat,
    cabPaintMat,
    cabinInteriorGroup,
    setPaintColor: (hex: string) => {
      cabPaintMat.color.set(hex);
    },
  };
}
