export type WeatherType = 'sol' | 'entardecer' | 'chuva' | 'neblina' | 'noite';

export type CameraMode = 'chase' | 'cabine' | 'capo';

export type TrailerType = 'bau' | 'tanque' | 'graneleiro' | 'carga_geral';

export type BiomeType = 'serra' | 'cerrado' | 'litoral';

export type SignKind =
  | 'speed_60'
  | 'speed_80'
  | 'speed_100'
  | 'speed_110'
  | 'radar_ahead'
  | 'curve_right'
  | 'curve_left'
  | 'steep_hill'
  | 'no_overtake'
  | 'roadworks'
  | 'slippery'
  | 'toll_ahead'
  | 'fuel_ahead'
  | 'highway_info';

export interface TruckColorOption {
  id: string;
  name: string;
  hex: string;
  accentHex: string;
}

export interface TrailerOption {
  id: TrailerType;
  name: string;
  cargoLabel: string;
  massKg: number;
  payMultiplier: number;
  colorHex: string;
}

export interface WeatherSchedulePoint {
  progress: number; // 0 to 1
  weather: WeatherType;
}

export interface RouteConfig {
  id: string;
  code: string;
  name: string;
  origin: string;
  destination: string;
  biome: BiomeType;
  distanceMeters: number;
  baseReward: number;
  difficulty: 'Moderada' | 'Difícil' | 'Extrema';
  description: string;
  defaultSpeedLimit: number;
  curveAmplitude: number;
  curveFrequency: number;
  hillAmplitude: number;
  hillFrequency: number;
  weatherSchedule: WeatherSchedulePoint[];
  accentColor: string;
}

export interface RoadSignInstance {
  id: string;
  z: number;
  side: 'right' | 'left' | 'gantry';
  kind: SignKind;
  label?: string;
  subLabel?: string;
  speedLimit?: number;
}

export interface SpeedRadarInstance {
  id: string;
  z: number;
  speedLimit: number;
  triggered: boolean;
  passedOk: boolean;
  detectedSpeed: number | null;
}

export interface TollPlazaInstance {
  id: string;
  z: number;
  fee: number;
  paid: boolean;
}

export interface FuelStationInstance {
  id: string;
  z: number;
  refueled: boolean;
}

export interface FineRecord {
  id: string;
  timestamp: string;
  reason: string;
  article: string;
  limitKmh: number;
  recordedKmh: number;
  amount: number;
  points: number;
  locationKm: string;
}

export interface HudNotification {
  id: string;
  type: 'fine' | 'radar_ok' | 'toll' | 'fuel' | 'warning' | 'info';
  title: string;
  detail: string;
}

export interface HudTelemetry {
  speedKmh: number;
  rpm: number;
  gear: number; // 0 = N, 1..12, -1 = R
  fuelPercent: number;
  cargoIntegrity: number;
  distanceMeters: number;
  totalDistanceMeters: number;
  currentSpeedLimit: number;
  upcomingWarning: {
    kind: SignKind;
    label: string;
    distanceMeters: number;
  } | null;
  nearestRadar: {
    distanceMeters: number;
    speedLimit: number;
  } | null;
  weather: WeatherType;
  weatherAuto: boolean;
  headlights: 0 | 1 | 2; // 0 off, 1 low, 2 high
  wipers: 0 | 1 | 2; // 0 off, 1 normal, 2 fast
  engineBrake: boolean;
  parkingBrake: boolean;
  cruiseControlKmh: number | null;
  leftBlinker: boolean;
  rightBlinker: boolean;
  cameraMode: CameraMode;
  nearFuelStation: boolean;
  headlightWarning: boolean;
  slippingWarning: boolean;
  slopePercent: number;
  tripFinesTotal: number;
  tripTollsTotal: number;
  tripFuelCost: number;
  tripFinesCount: number;
}

export interface CareerState {
  balance: number;
  cnhPoints: number;
  totalKm: number;
  deliveriesCompleted: number;
  finesHistory: FineRecord[];
  selectedTruckColor: string;
  selectedTrailer: TrailerType;
}

export interface TripSummary {
  route: RouteConfig;
  trailer: TrailerOption;
  grossReward: number;
  cargoBonus: number;
  tollsPaid: number;
  fuelSpent: number;
  finesPaid: number;
  finesCount: number;
  netProfit: number;
  cargoIntegrity: number;
  elapsedSeconds: number;
  averageSpeedKmh: number;
}
