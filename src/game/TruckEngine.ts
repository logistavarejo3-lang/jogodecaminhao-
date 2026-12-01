import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WEATHER_LABELS } from './routes';
import { SoundEngine } from './SoundEngine';
import { buildBrazilianTruck, TruckRig } from './TruckBuilder';
import {
  CameraMode,
  FineRecord,
  HudNotification,
  HudTelemetry,
  RouteConfig,
  SignKind,
  TrailerOption,
  TripSummary,
  WeatherType,
} from './types';
import { buildRouteWorld, BuiltWorld } from './WorldBuilder';

interface WeatherAtmosphere {
  sky: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunElevation: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  roadRoughness: number;
  rain: number;
}

const ATMOSPHERE: Record<WeatherType, WeatherAtmosphere> = {
  sol: {
    sky: new THREE.Color(0x60a5fa),
    fog: new THREE.Color(0x93c5fd),
    fogDensity: 0.0022,
    sunColor: new THREE.Color(0xfff7ed),
    sunIntensity: 2.1,
    sunElevation: 65,
    hemiSky: new THREE.Color(0xbae6fd),
    hemiGround: new THREE.Color(0x3f4e36),
    hemiIntensity: 0.75,
    roadRoughness: 0.82,
    rain: 0,
  },
  entardecer: {
    sky: new THREE.Color(0xd97706),
    fog: new THREE.Color(0xfb923c),
    fogDensity: 0.0042,
    sunColor: new THREE.Color(0xffedd5),
    sunIntensity: 1.75,
    sunElevation: 16,
    hemiSky: new THREE.Color(0xfdba74),
    hemiGround: new THREE.Color(0x292524),
    hemiIntensity: 0.62,
    roadRoughness: 0.76,
    rain: 0,
  },
  chuva: {
    sky: new THREE.Color(0x334155),
    fog: new THREE.Color(0x475569),
    fogDensity: 0.0085,
    sunColor: new THREE.Color(0xcbd5e1),
    sunIntensity: 0.75,
    sunElevation: 42,
    hemiSky: new THREE.Color(0x64748b),
    hemiGround: new THREE.Color(0x1e293b),
    hemiIntensity: 0.55,
    roadRoughness: 0.22,
    rain: 1,
  },
  neblina: {
    sky: new THREE.Color(0x94a3b8),
    fog: new THREE.Color(0xcbd5e1),
    fogDensity: 0.023,
    sunColor: new THREE.Color(0xf1f5f9),
    sunIntensity: 0.85,
    sunElevation: 38,
    hemiSky: new THREE.Color(0xcbd5e1),
    hemiGround: new THREE.Color(0x475569),
    hemiIntensity: 0.68,
    roadRoughness: 0.62,
    rain: 0,
  },
  noite: {
    sky: new THREE.Color(0x060a13),
    fog: new THREE.Color(0x0b1220),
    fogDensity: 0.0068,
    sunColor: new THREE.Color(0x93c5fd),
    sunIntensity: 0.28,
    sunElevation: 28,
    hemiSky: new THREE.Color(0x1e293b),
    hemiGround: new THREE.Color(0x090d16),
    hemiIntensity: 0.26,
    roadRoughness: 0.72,
    rain: 0,
  },
};

const SIGN_LABELS: Record<SignKind, string> = {
  speed_60: 'Limite 60 km/h',
  speed_80: 'Limite 80 km/h',
  speed_100: 'Limite 100 km/h',
  speed_110: 'Limite 110 km/h',
  radar_ahead: 'Fiscalização Eletrônica',
  curve_right: 'Curva Acentuada à Direita',
  curve_left: 'Curva Acentuada à Esquerda',
  steep_hill: 'Declive Acentuado — Use Freio Motor',
  no_overtake: 'Proibido Ultrapassar',
  roadworks: 'Obras na Pista — Reduza',
  slippery: 'Pista Escorregadia',
  toll_ahead: 'Pedágio à Frente',
  fuel_ahead: 'Posto de Serviços / Diesel',
  highway_info: 'Sinalização Rodoviária',
};

// Pre-allocated math helpers (zero GC in loop)
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _skyCur = new THREE.Color(0x60a5fa);
const _fogCur = new THREE.Color(0x93c5fd);

export interface EngineCallbacks {
  onTelemetry: (t: HudTelemetry) => void;
  onNotification: (n: HudNotification) => void;
  onFine: (fine: FineRecord) => void;
  onTripComplete: (summary: TripSummary) => void;
  onContextLost: () => void;
}

export class TruckEngine {
  private container: HTMLElement;
  private route: RouteConfig;
  private trailer: TrailerOption;
  private callbacks: EngineCallbacks;
  public sound: SoundEngine;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private truck!: TruckRig;
  private world!: BuiltWorld;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private fog!: THREE.FogExp2;

  // Physics & Truck state
  private truckZ = 0;
  private laneOffset = 2.4; // Start in right lane
  private headingOffset = 0; // radians relative to road yaw
  private speedMps = 0;
  private rpm = 720;
  private gear = 1;
  private fuelPercent = 100;
  private cargoIntegrity = 100;
  private steerAngle = 0;
  private wheelSpin = 0;
  private wiperPhase = 0;

  // Controls
  private keys = new Set<string>();
  private touchControls = {
    throttle: false,
    brake: false,
    left: false,
    right: false,
  };

  private headlights: 0 | 1 | 2 = 1;
  private wipers: 0 | 1 | 2 = 0;
  private engineBrake = false;
  private parkingBrake = false;
  private cruiseControlKmh: number | null = null;
  private leftBlinker = false;
  private rightBlinker = false;
  private blinkerTimer = 0;
  private blinkerState = false;
  private cameraMode: CameraMode = 'chase';

  // Weather & Lighting
  private weather: WeatherType = 'sol';
  private weatherAuto = true;
  private rainBlend = 0;
  private lightningTimer = 6;
  private lightningFlash = 0;

  // Trip Accounting
  private currentSpeedLimit: number;
  private tripFinesTotal = 0;
  private tripFinesCount = 0;
  private tripTollsTotal = 0;
  private tripFuelCost = 0;
  private elapsedSeconds = 0;
  private speedSampleSum = 0;
  private speedSampleCount = 0;
  private paused = false;
  private finished = false;
  private passedSignIds = new Set<string>();
  private headlightFineCooldown = 0;

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private uiTickAccum = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    route: RouteConfig,
    truckHex: string,
    trailer: TrailerOption,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.route = route;
    this.trailer = trailer;
    this.callbacks = callbacks;
    this.currentSpeedLimit = route.defaultSpeedLimit;
    this.weather = route.weatherSchedule[0]?.weather || 'sol';
    this.sound = new SoundEngine();

    this.initThree(truckHex);
    this.bindEvents();
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initThree(truckHex: string): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);

    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const initAtm = ATMOSPHERE[this.weather];
    _skyCur.copy(initAtm.sky);
    _fogCur.copy(initAtm.fog);
    this.scene.background = _skyCur.clone();
    this.fog = new THREE.FogExp2(_fogCur.getHex(), initAtm.fogDensity);
    this.scene.fog = this.fog;

    // Procedural Studio Environment Map (RoomEnvironment)
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      this.container.clientWidth / Math.max(1, this.container.clientHeight),
      0.15,
      480
    );

    // Warm/Cool 3-point outdoor lighting rig
    this.hemiLight = new THREE.HemisphereLight(
      initAtm.hemiSky.getHex(),
      initAtm.hemiGround.getHex(),
      initAtm.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initAtm.sunColor.getHex(), initAtm.sunIntensity);
    this.sunLight.position.set(35, initAtm.sunElevation, 25);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // Build World & Truck
    this.world = buildRouteWorld(this.route, maxAnisotropy);
    this.scene.add(this.world.worldGroup);

    this.truck = buildBrazilianTruck(truckHex, this.trailer, maxAnisotropy, this.isSoftwareGl);
    this.truck.root.position.set(this.laneOffset, 0, 0);
    this.scene.add(this.truck.root);

    // Position initial camera cleanly
    this.camera.position.set(this.laneOffset + 0.5, 4.6, 11.5);
    this.camera.lookAt(this.laneOffset, 2.0, -25);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost();
    });
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  private handleResize = (): void => {
    if (!this.container || this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    this.sound.init();
    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyL') this.cycleHeadlights();
    else if (code === 'KeyK') this.cycleWipers();
    else if (code === 'KeyE') this.toggleEngineBrake();
    else if (code === 'KeyP') this.toggleParkingBrake();
    else if (code === 'KeyC') this.cycleCamera();
    else if (code === 'KeyH' || code === 'KeyB') this.triggerHorn();
    else if (code === 'KeyX') this.toggleCruiseControl();
    else if (code === 'KeyQ' || code === 'BracketLeft') this.toggleBlinker('left');
    else if (code === 'KeyZ' || code === 'BracketRight') this.toggleBlinker('right');
    else if (code === 'KeyF') this.tryRefuel();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // Public interactive controls for HUD buttons
  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      this.sound.updateEngine(650, false, false, 0);
    }
  }

  public setTouchControl(control: keyof typeof this.touchControls, active: boolean): void {
    if (active) this.sound.init();
    this.touchControls[control] = active;
  }

  public cycleHeadlights(): void {
    this.headlights = ((this.headlights + 1) % 3) as 0 | 1 | 2;
  }

  public cycleWipers(): void {
    this.wipers = ((this.wipers + 1) % 3) as 0 | 1 | 2;
  }

  public toggleEngineBrake(): void {
    this.engineBrake = !this.engineBrake;
    if (this.engineBrake) {
      this.cruiseControlKmh = null;
    }
  }

  public toggleParkingBrake(): void {
    this.parkingBrake = !this.parkingBrake;
    this.sound.playAirBrake();
    if (this.parkingBrake) this.cruiseControlKmh = null;
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'cabine', 'capo'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.truck.cabinInteriorGroup.visible = this.cameraMode === 'cabine';
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.truck.cabinInteriorGroup.visible = mode === 'cabine';
  }

  public triggerHorn(): void {
    this.sound.playHorn();
  }

  public toggleCruiseControl(): void {
    if (this.cruiseControlKmh !== null) {
      this.cruiseControlKmh = null;
    } else {
      const kmh = Math.round(this.speedMps * 3.6);
      if (kmh >= 25) {
        this.cruiseControlKmh = kmh;
        this.engineBrake = false;
      }
    }
  }

  public toggleBlinker(side: 'left' | 'right'): void {
    if (side === 'left') {
      this.leftBlinker = !this.leftBlinker;
      if (this.leftBlinker) this.rightBlinker = false;
    } else {
      this.rightBlinker = !this.rightBlinker;
      if (this.rightBlinker) this.leftBlinker = false;
    }
  }

  public setWeatherManual(w: WeatherType | 'auto'): void {
    if (w === 'auto') {
      this.weatherAuto = true;
    } else {
      this.weatherAuto = false;
      this.weather = w;
      this.callbacks.onNotification({
        id: `weather_${Date.now()}`,
        type: 'info',
        title: `Clima: ${WEATHER_LABELS[w].label}`,
        detail: WEATHER_LABELS[w].tip,
      });
    }
  }

  public tryRefuel(): void {
    const nearStation = this.world.fuelStations.find(
      (s) => Math.abs(this.truckZ - s.z) < 42
    );
    if (!nearStation) return;
    if (this.fuelPercent >= 96) {
      this.callbacks.onNotification({
        id: `fuel_full_${Date.now()}`,
        type: 'info',
        title: 'Tanque Cheio',
        detail: 'Seu caminhão já está abastecido.',
      });
      return;
    }

    const litersNeeded = Math.round((100 - this.fuelPercent) * 4.5);
    const cost = Number((litersNeeded * 6.19).toFixed(2));
    this.fuelPercent = 100;
    this.tripFuelCost += cost;
    nearStation.refueled = true;
    this.sound.playAirBrake();
    this.callbacks.onNotification({
      id: `fuel_ok_${Date.now()}`,
      type: 'fuel',
      title: `Abastecido: +${litersNeeded}L Diesel S-10`,
      detail: `Custo na bomba: R$ ${cost.toFixed(2)}`,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.08);

    if (!this.paused && !this.finished) {
      this.updatePhysics(dt);
      this.updateTraffic(dt);
      this.updateWorldRules(dt);
      this.updateAtmosphere(dt);
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  private updatePhysics(dt: number): void {
    this.elapsedSeconds += dt;
    const throttle =
      this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchControls.throttle;
    const brake =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchControls.brake;
    const steerLeft =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchControls.left;
    const steerRight =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchControls.right;

    if (brake && this.cruiseControlKmh !== null) {
      this.cruiseControlKmh = null;
    }

    // Mass & Weather grip modifiers
    const massFactor = 32000 / Math.max(22000, this.trailer.massKg);
    const isWet = this.rainBlend > 0.35;
    const grip = isWet ? 0.64 : 1.0;

    // Road slope gravity
    const slope = this.world.getRoadSlope(this.truckZ); // negative = downhill
    const gravityAccel = -slope * 7.8; // downhill accelerates truck forward

    let accel = 0;
    const maxSpeedMps = 33.3; // 120 km/h governed

    if (this.parkingBrake) {
      accel = -12 * Math.sign(this.speedMps || 1);
      if (Math.abs(this.speedMps) < 0.6) this.speedMps = 0;
    } else if (this.fuelPercent <= 0) {
      accel = -1.6;
    } else if (throttle) {
      this.cruiseControlKmh = null;
      accel = 4.9 * massFactor;
    } else if (this.cruiseControlKmh !== null) {
      const targetMps = this.cruiseControlKmh / 3.6;
      const diff = targetMps - this.speedMps;
      accel = THREE.MathUtils.clamp(diff * 1.4, -2.5, 4.0 * massFactor);
    }

    if (brake) {
      if (this.speedMps > 0.4) {
        accel -= 10.5 * grip * massFactor;
      } else {
        // Reverse gear slowly
        accel -= 2.6;
      }
    }

    if (this.engineBrake && this.speedMps > 4) {
      accel -= 3.6 * massFactor;
    }

    // Aerodynamic + rolling drag
    const drag = 0.0014 * this.speedMps * Math.abs(this.speedMps) + 0.14 * this.speedMps;
    this.speedMps += (accel + gravityAccel - drag) * dt;
    this.speedMps = THREE.MathUtils.clamp(this.speedMps, -6.5, maxSpeedMps);

    if (!throttle && !brake && Math.abs(this.speedMps) < 0.15 && Math.abs(gravityAccel) < 0.3) {
      this.speedMps = 0;
    }

    // 12-Speed Automated Transmission simulation
    const speedKmh = Math.abs(this.speedMps * 3.6);
    if (this.speedMps < -0.2) {
      this.gear = -1;
      this.rpm = 850 + speedKmh * 35;
    } else if (speedKmh < 1) {
      this.gear = 0;
      this.rpm = throttle ? 1200 : 680;
    } else {
      const targetGear = Math.min(12, Math.max(1, Math.ceil(speedKmh / 9.2)));
      this.gear = targetGear;
      const gearLow = (targetGear - 1) * 9.2;
      const gearRatio = (speedKmh - gearLow) / 9.2;
      this.rpm = 1050 + gearRatio * 950 + (throttle ? 180 : 0);
    }

    // Steering & Lane Physics (slippery road reduces steering authority at high speed)
    const targetSteer = (steerLeft ? 1 : 0) - (steerRight ? 1 : 0);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer * 0.48, 7.5, dt);

    const speedTurnAuthority = Math.min(1, Math.abs(this.speedMps) / 4.5);
    const turnRate = this.steerAngle * 0.68 * speedTurnAuthority * (isWet && speedKmh > 92 ? 0.72 : 1.0);
    this.headingOffset = THREE.MathUtils.clamp(
      this.headingOffset + turnRate * dt,
      -0.38,
      0.38
    );

    // Subtle self-centering of heading when no steering input
    if (targetSteer === 0) {
      this.headingOffset = THREE.MathUtils.damp(this.headingOffset, 0, 2.2, dt);
    }

    // Hydroplaning micro-sway in heavy rain above 92 km/h
    if (isWet && speedKmh > 92) {
      this.headingOffset += Math.sin(this.elapsedSeconds * 5.2) * 0.035 * dt;
    }

    // Advance along highway (-Z)
    this.truckZ -= Math.cos(this.headingOffset) * this.speedMps * dt;
    this.truckZ = Math.min(20, this.truckZ);
    this.laneOffset -= Math.sin(this.headingOffset) * this.speedMps * dt;

    // Guardrail containment (±5.4m)
    if (this.laneOffset > 5.3) {
      this.laneOffset = 5.3;
      this.headingOffset = Math.max(0.03, this.headingOffset * -0.4);
      if (speedKmh > 25) {
        this.cargoIntegrity = Math.max(0, this.cargoIntegrity - 2.2 * dt * 8);
        this.speedMps *= 0.96;
      }
    } else if (this.laneOffset < -5.3) {
      this.laneOffset = -5.3;
      this.headingOffset = Math.min(-0.03, this.headingOffset * -0.4);
      if (speedKmh > 25) {
        this.cargoIntegrity = Math.max(0, this.cargoIntegrity - 2.2 * dt * 8);
        this.speedMps *= 0.96;
      }
    }

    // Fuel consumption
    if (Math.abs(this.speedMps) > 0.5) {
      this.fuelPercent = Math.max(0, this.fuelPercent - (0.048 + (throttle ? 0.035 : 0)) * dt);
    }

    // Position 3D Truck on curved & sloped road
    const roadX = this.world.getRoadX(this.truckZ);
    const roadY = this.world.getRoadY(this.truckZ);
    const roadYaw = this.world.getRoadYaw(this.truckZ);

    this.truck.root.position.set(roadX + this.laneOffset, roadY, this.truckZ);
    this.truck.root.rotation.y = roadYaw + this.headingOffset;
    this.truck.root.rotation.x = Math.atan(slope);

    // Trailer articulation angle
    this.truck.trailerGroup.rotation.y = THREE.MathUtils.damp(
      this.truck.trailerGroup.rotation.y,
      -this.headingOffset * 0.72,
      6,
      dt
    );

    // Spin wheels & turn front axle + interior steering wheel
    this.wheelSpin -= (this.speedMps * dt) / 0.52;
    this.truck.wheels.forEach((w) => {
      w.rotation.x = this.wheelSpin;
    });
    this.truck.frontSteerPivots.forEach((p) => {
      p.rotation.y = this.steerAngle * 0.65;
    });
    this.truck.steeringWheel.rotation.z = this.steerAngle * 2.2;

    // Brake lights & Headlights
    this.truck.brakeLightMat.emissiveIntensity = brake || this.parkingBrake || this.engineBrake ? 2.0 : 0.28;
    const lightIntensity = this.headlights === 2 ? 4.8 : this.headlights === 1 ? 2.4 : 0;
    this.truck.headlightLeft.intensity = lightIntensity;
    this.truck.headlightRight.intensity = lightIntensity;
    this.truck.headlightLeft.distance = this.headlights === 2 ? 125 : 85;
    this.truck.headlightRight.distance = this.headlights === 2 ? 125 : 85;
    this.truck.headlightMeshes.forEach((m) => {
      (m.material as THREE.MeshStandardMaterial).emissiveIntensity =
        this.headlights === 0 ? 0.1 : this.headlights === 1 ? 1.1 : 2.0;
    });

    // Blinkers
    if (this.leftBlinker || this.rightBlinker) {
      this.blinkerTimer += dt;
      if (this.blinkerTimer >= 0.42) {
        this.blinkerTimer = 0;
        this.blinkerState = !this.blinkerState;
        this.sound.playBlinkerClick(this.blinkerState);
      }
    } else {
      this.blinkerState = false;
    }
    this.truck.leftBlinkerMat.emissiveIntensity = this.leftBlinker && this.blinkerState ? 2.2 : 0;
    this.truck.rightBlinkerMat.emissiveIntensity = this.rightBlinker && this.blinkerState ? 2.2 : 0;

    // Windshield wipers animation
    if (this.wipers > 0) {
      const rate = this.wipers === 2 ? 7.2 : 4.2;
      this.wiperPhase += dt * rate;
      const swing = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.15 - 0.55;
      this.truck.wipers.forEach((w) => {
        w.rotation.z = swing;
      });
    } else {
      this.truck.wipers.forEach((w) => {
        w.rotation.z = THREE.MathUtils.damp(w.rotation.z, -0.95, 6, dt);
      });
    }

    // Engine sound update
    this.sound.updateEngine(this.rpm, throttle, this.engineBrake, this.rainBlend);

    // Speed stats
    this.speedSampleSum += speedKmh;
    this.speedSampleCount += 1;

    // Check Route Completion
    if (-this.truckZ >= this.route.distanceMeters && !this.finished) {
      this.finished = true;
      this.sound.playAirBrake();
      const integrityFactor = this.cargoIntegrity / 100;
      const grossReward = Math.round(this.route.baseReward * this.trailer.payMultiplier);
      const cargoBonus = Math.round(grossReward * 0.15 * integrityFactor);
      const netProfit = Math.round(
        grossReward + cargoBonus - this.tripTollsTotal - this.tripFuelCost - this.tripFinesTotal
      );

      this.callbacks.onTripComplete({
        route: this.route,
        trailer: this.trailer,
        grossReward,
        cargoBonus,
        tollsPaid: this.tripTollsTotal,
        fuelSpent: this.tripFuelCost,
        finesPaid: this.tripFinesTotal,
        finesCount: this.tripFinesCount,
        netProfit,
        cargoIntegrity: Math.round(this.cargoIntegrity),
        elapsedSeconds: Math.round(this.elapsedSeconds),
        averageSpeedKmh: Math.round(this.speedSampleSum / Math.max(1, this.speedSampleCount)),
      });
    }
  }

  private updateTraffic(dt: number): void {
    const distTotal = this.route.distanceMeters + 200;

    for (const v of this.world.traffic) {
      // Check if slower traffic is directly ahead of player in same lane -> allow horn nudge!
      v.z += v.direction * v.speedMps * dt;

      // Wrap traffic smoothly around the active highway window
      if (v.direction === -1 && v.z < -distTotal) {
        v.z = -30;
      } else if (v.direction === 1 && v.z > 40) {
        v.z = -distTotal + 40;
      }

      const rx = this.world.getRoadX(v.z);
      const ry = this.world.getRoadY(v.z);
      const ryaw = this.world.getRoadYaw(v.z);
      const slope = this.world.getRoadSlope(v.z);

      v.group.position.set(rx + v.laneOffset, ry, v.z);
      v.group.rotation.y = ryaw + (v.direction === 1 ? Math.PI : 0);
      v.group.rotation.x = v.direction === 1 ? -Math.atan(slope) : Math.atan(slope);

      // Simple AABB collision in (Z, laneOffset) highway coordinates
      const dz = Math.abs(this.truckZ - v.z);
      const dx = Math.abs(this.laneOffset - v.laneOffset);
      if (dz < v.length * 0.5 + 3.6 && dx < v.width * 0.5 + 1.15) {
        // Collision!
        if (Math.abs(this.speedMps) > 3) {
          this.sound.playCollision();
          this.cargoIntegrity = Math.max(0, this.cargoIntegrity - 7.5);
          this.callbacks.onNotification({
            id: `crash_${Date.now()}`,
            type: 'warning',
            title: 'Colisão na Rodovia!',
            detail: 'Avaria registrada na carga. Mantenha distância segura.',
          });
        }
        // Push apart cleanly
        this.speedMps = v.direction === -1 ? Math.min(this.speedMps, v.speedMps * 0.5) : -3.5;
        if (this.laneOffset >= v.laneOffset) {
          this.laneOffset = Math.min(5.2, v.laneOffset + 2.4);
        } else {
          this.laneOffset = Math.max(-5.2, v.laneOffset - 2.4);
        }
      }
    }
  }

  private updateWorldRules(dt: number): void {
    const speedKmh = Math.round(Math.abs(this.speedMps * 3.6));

    // 1. Update Traffic Signs passed -> update active speed limit
    for (const s of this.world.signs) {
      if (this.truckZ <= s.z && !this.passedSignIds.has(s.id)) {
        this.passedSignIds.add(s.id);
        if (s.speedLimit && s.kind.startsWith('speed_')) {
          this.currentSpeedLimit = s.speedLimit;
        }
      }
    }

    // 2. Electronic Speed Radars Enforcement
    for (const r of this.world.radars) {
      if (r.flashTimer > 0) {
        r.flashTimer = Math.max(0, r.flashTimer - dt);
        const f = r.flashTimer / 0.35;
        r.flashLight.intensity = f * 18;
        (r.flashMesh.material as THREE.MeshBasicMaterial).opacity = f;
      }

      if (!r.data.triggered && !r.data.passedOk && this.truckZ <= r.data.z) {
        r.data.detectedSpeed = speedKmh;
        const toleranceLimit = r.data.speedLimit + 5; // CONTRAN realistic tolerance margin

        if (speedKmh > toleranceLimit) {
          r.data.triggered = true;
          r.flashTimer = 0.35;
          const over = speedKmh - r.data.speedLimit;
          const isSevere = over > r.data.speedLimit * 0.2;
          const fineAmount = isSevere ? 574.62 : 195.23;
          const points = isSevere ? 7 : 5;

          this.tripFinesTotal += fineAmount;
          this.tripFinesCount += 1;
          this.sound.playRadarFlash(true);

          const kmMark = `KM ${(Math.abs(r.data.z) / 1000).toFixed(1)}`;
          const fine: FineRecord = {
            id: `fine_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
            reason: isSevere ? 'Excesso de velocidade (>20%)' : 'Excesso de velocidade',
            article: isSevere ? 'Art. 218 II CTB (Gravíssima)' : 'Art. 218 I CTB (Grave)',
            limitKmh: r.data.speedLimit,
            recordedKmh: speedKmh,
            amount: fineAmount,
            points,
            locationKm: kmMark,
          };
          this.callbacks.onFine(fine);
          this.callbacks.onNotification({
            id: fine.id,
            type: 'fine',
            title: `Multa de Radar: ${speedKmh} km/h (Limite ${r.data.speedLimit})`,
            detail: `${fine.article} · -R$ ${fineAmount.toFixed(2)} · -${points} pts CNH`,
          });
        } else {
          r.data.passedOk = true;
          this.sound.playRadarFlash(false);
          this.callbacks.onNotification({
            id: `radar_ok_${r.data.id}`,
            type: 'radar_ok',
            title: `Radar ${r.data.speedLimit} km/h: Passagem Regular (${speedKmh} km/h)`,
            detail: 'Velocidade dentro do limite da rodovia.',
          });
        }
      }
    }

    // 3. Toll Plazas
    for (const toll of this.world.tolls) {
      if (!toll.paid && this.truckZ <= toll.z) {
        toll.paid = true;
        this.tripTollsTotal += toll.fee;
        this.sound.playRadarFlash(false);
        this.callbacks.onNotification({
          id: `toll_${toll.id}`,
          type: 'toll',
          title: `Pedágio Sem Parar: R$ ${toll.fee.toFixed(2)}`,
          detail: 'Cancela automática liberada para eixos pesados.',
        });
      }
    }

    // 4. Headlights check during rain / fog / night
    const needsLights = this.weather === 'chuva' || this.weather === 'neblina' || this.weather === 'noite';
    if (this.headlightFineCooldown > 0) {
      this.headlightFineCooldown -= dt;
    }
    if (needsLights && this.headlights === 0 && speedKmh > 30 && this.headlightFineCooldown <= 0) {
      this.headlightFineCooldown = 28;
      this.callbacks.onNotification({
        id: `hl_warn_${Date.now()}`,
        type: 'warning',
        title: 'Farol Desligado sob Baixa Visibilidade',
        detail: 'Ligue os faróis [L] em chuva, neblina ou à noite (Art. 250 CTB).',
      });
    }

    // 5. Find upcoming warning sign & radar within 350m ahead
    let upcomingWarning: HudTelemetry['upcomingWarning'] = null;
    for (const s of this.world.signs) {
      const distAhead = this.truckZ - s.z; // positive when sign is ahead (-Z)
      if (distAhead > 10 && distAhead < 340 && !s.kind.startsWith('speed_') && s.kind !== 'highway_info') {
        upcomingWarning = {
          kind: s.kind,
          label: s.label || SIGN_LABELS[s.kind],
          distanceMeters: Math.round(distAhead),
        };
        break;
      }
    }

    let nearestRadar: HudTelemetry['nearestRadar'] = null;
    for (const r of this.world.radars) {
      const distAhead = this.truckZ - r.data.z;
      if (distAhead > 0 && distAhead < 350 && !r.data.triggered && !r.data.passedOk) {
        nearestRadar = {
          distanceMeters: Math.round(distAhead),
          speedLimit: r.data.speedLimit,
        };
        break;
      }
    }

    const nearFuelStation = this.world.fuelStations.some(
      (s) => Math.abs(this.truckZ - s.z) < 42
    );

    // Emit HUD Telemetry at ~15Hz for crisp React UI without spam
    this.uiTickAccum += dt;
    if (this.uiTickAccum >= 0.065) {
      this.uiTickAccum = 0;
      const slopePercent = Math.round(this.world.getRoadSlope(this.truckZ) * 100);
      this.callbacks.onTelemetry({
        speedKmh,
        rpm: Math.round(this.rpm),
        gear: this.gear,
        fuelPercent: Math.round(this.fuelPercent),
        cargoIntegrity: Math.round(this.cargoIntegrity),
        distanceMeters: Math.min(this.route.distanceMeters, Math.max(0, Math.round(-this.truckZ))),
        totalDistanceMeters: this.route.distanceMeters,
        currentSpeedLimit: this.currentSpeedLimit,
        upcomingWarning,
        nearestRadar,
        weather: this.weather,
        weatherAuto: this.weatherAuto,
        headlights: this.headlights,
        wipers: this.wipers,
        engineBrake: this.engineBrake,
        parkingBrake: this.parkingBrake,
        cruiseControlKmh: this.cruiseControlKmh,
        leftBlinker: this.leftBlinker,
        rightBlinker: this.rightBlinker,
        cameraMode: this.cameraMode,
        nearFuelStation,
        headlightWarning: needsLights && this.headlights === 0,
        slippingWarning: this.rainBlend > 0.35 && speedKmh > 92,
        slopePercent,
        tripFinesTotal: this.tripFinesTotal,
        tripTollsTotal: this.tripTollsTotal,
        tripFuelCost: this.tripFuelCost,
        tripFinesCount: this.tripFinesCount,
      });
    }
  }

  private updateAtmosphere(dt: number): void {
    // Auto weather schedule based on route progress
    if (this.weatherAuto) {
      const progress = Math.max(0, Math.min(1, -this.truckZ / this.route.distanceMeters));
      let nextWeather = this.route.weatherSchedule[0]?.weather || 'sol';
      for (const pt of this.route.weatherSchedule) {
        if (progress >= pt.progress) nextWeather = pt.weather;
      }
      if (nextWeather !== this.weather) {
        this.weather = nextWeather;
        this.callbacks.onNotification({
          id: `atm_${Date.now()}`,
          type: 'info',
          title: `Condição Climática: ${WEATHER_LABELS[nextWeather].label}`,
          detail: WEATHER_LABELS[nextWeather].tip,
        });
      }
    }

    const target = ATMOSPHERE[this.weather];
    const k = 1 - Math.exp(-0.9 * dt);

    _skyCur.lerp(target.sky, k);
    _fogCur.lerp(target.fog, k);

    // Lightning flash in heavy rain
    if (this.weather === 'chuva') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 7 + Math.random() * 11;
        this.lightningFlash = 1.0;
        this.sound.playThunder();
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.5);
    }

    const skyDisplay = _skyCur.clone();
    if (this.lightningFlash > 0) {
      skyDisplay.lerp(new THREE.Color(0xe2e8f0), this.lightningFlash * 0.65);
    }
    (this.scene.background as THREE.Color).copy(skyDisplay);
    this.fog.color.copy(_fogCur);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, target.fogDensity, k);

    this.sunLight.color.lerp(target.sunColor, k);
    this.sunLight.intensity =
      THREE.MathUtils.lerp(this.sunLight.intensity, target.sunIntensity, k) +
      this.lightningFlash * 2.2;

    // Keep directional shadow frustum centered around truck
    const tPos = this.truck.root.position;
    this.sunLight.position.set(tPos.x + 35, tPos.y + target.sunElevation, tPos.z + 25);
    this.sunLight.target.position.copy(tPos);

    this.hemiLight.color.lerp(target.hemiSky, k);
    this.hemiLight.groundColor.lerp(target.hemiGround, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, target.hemiIntensity, k);

    // Wet reflective asphalt in rain
    this.world.roadMat.roughness = THREE.MathUtils.lerp(
      this.world.roadMat.roughness,
      target.roadRoughness,
      k
    );

    // Rain particle update
    this.rainBlend = THREE.MathUtils.lerp(this.rainBlend, target.rain, k);
    const rainMat = this.world.rainPoints.material as THREE.PointsMaterial;
    rainMat.opacity = this.rainBlend * 0.62;

    if (this.rainBlend > 0.03) {
      this.world.rainPoints.position.set(tPos.x, tPos.y, tPos.z - 12);
      const posAttr = this.world.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = this.world.rainPositions;
      const fallSpeed = 28 * dt;
      const windDrift = (this.speedMps * 0.35 + 2.5) * dt;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= fallSpeed;
        arr[i + 2] += windDrift;
        if (arr[i + 1] < 0) arr[i + 1] = 22;
        if (arr[i + 2] > 27) arr[i + 2] = -27;
      }
      posAttr.needsUpdate = true;
    }
  }

  private updateCamera(dt: number): void {
    const tPos = this.truck.root.position;
    const yaw = this.truck.root.rotation.y;
    const forwardX = -Math.sin(yaw);
    const forwardZ = -Math.cos(yaw);
    const speedRatio = Math.min(1, Math.abs(this.speedMps) / 30);

    if (this.cameraMode === 'chase') {
      const dist = 12.2 + speedRatio * 1.8;
      const height = 4.65;
      _camPos.set(
        tPos.x - forwardX * dist,
        tPos.y + height,
        tPos.z - forwardZ * dist
      );
      _camTarget.set(
        tPos.x + forwardX * 16,
        tPos.y + 2.1,
        tPos.z + forwardZ * 16
      );
      this.camera.position.lerp(_camPos, 1 - Math.exp(-8 * dt));
      this.camera.lookAt(_camTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60 + speedRatio * 9, 5, dt);
    } else if (this.cameraMode === 'cabine') {
      // Driver seat inside cab (left-hand drive in Brazil: x = -0.55)
      const rightX = Math.cos(yaw);
      const rightZ = -Math.sin(yaw);
      const driverLocalZ = -1.28;
      const driverLocalX = -0.55;
      this.camera.position.set(
        tPos.x + forwardX * -driverLocalZ + rightX * driverLocalX,
        tPos.y + 2.66,
        tPos.z + forwardZ * -driverLocalZ + rightZ * driverLocalX
      );
      _camTarget.set(
        this.camera.position.x + forwardX * 32,
        this.camera.position.y - 1.0,
        this.camera.position.z + forwardZ * 32
      );
      this.camera.lookAt(_camTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68 + speedRatio * 5, 5, dt);
    } else {
      // Capô / Para-choque low highway speed cam
      this.camera.position.set(
        tPos.x + forwardX * 2.8,
        tPos.y + 1.45,
        tPos.z + forwardZ * 2.8
      );
      _camTarget.set(
        this.camera.position.x + forwardX * 35,
        this.camera.position.y - 0.3,
        this.camera.position.z + forwardZ * 35
      );
      this.camera.lookAt(_camTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 72 + speedRatio * 10, 5, dt);
    }

    this.camera.updateProjectionMatrix();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);

    this.sound.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.renderer.dispose();
  }
}
