import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudFog,
  CloudRain,
  Disc,
  Fuel,
  Gauge,
  Lightbulb,
  Moon,
  Pause,
  SlidersHorizontal,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { WEATHER_LABELS } from '../game/routes';
import {
  CameraMode,
  HudNotification,
  HudTelemetry,
  RouteConfig,
  SignKind,
  WeatherType,
} from '../game/types';
import { TrafficSignBadge } from './TrafficSignBadge';

interface GameHUDProps {
  route: RouteConfig;
  telemetry: HudTelemetry;
  cnhPoints: number;
  notifications: HudNotification[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onCycleCamera: () => void;
  onSetCamera: (mode: CameraMode) => void;
  onCycleHeadlights: () => void;
  onCycleWipers: () => void;
  onToggleEngineBrake: () => void;
  onToggleParkingBrake: () => void;
  onToggleCruise: () => void;
  onToggleBlinker: (side: 'left' | 'right') => void;
  onHorn: () => void;
  onRefuel: () => void;
  onSetWeather: (w: WeatherType | 'auto') => void;
  onTouchControl: (control: 'throttle' | 'brake' | 'left' | 'right', active: boolean) => void;
}

const WEATHER_ORDER: Array<{ id: WeatherType | 'auto'; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'sol', label: 'Sol' },
  { id: 'entardecer', label: 'Tarde' },
  { id: 'chuva', label: 'Chuva' },
  { id: 'neblina', label: 'Neblina' },
  { id: 'noite', label: 'Noite' },
];

function WeatherIcon({ weather, className }: { weather: WeatherType; className?: string }) {
  if (weather === 'sol') return <Sun className={className} />;
  if (weather === 'entardecer') return <Sunset className={className} />;
  if (weather === 'chuva') return <CloudRain className={className} />;
  if (weather === 'neblina') return <CloudFog className={className} />;
  return <Moon className={className} />;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  route,
  telemetry,
  cnhPoints,
  notifications,
  muted,
  onToggleMute,
  onPause,
  onCycleCamera,
  onCycleHeadlights,
  onCycleWipers,
  onToggleEngineBrake,
  onToggleParkingBrake,
  onToggleCruise,
  onToggleBlinker,
  onHorn,
  onRefuel,
  onSetWeather,
  onTouchControl,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showWeatherPicker, setShowWeatherPicker] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  const progressPct = Math.min(
    100,
    Math.round((telemetry.distanceMeters / Math.max(1, telemetry.totalDistanceMeters)) * 100)
  );
  const kmDone = (telemetry.distanceMeters / 1000).toFixed(1);
  const kmTotal = (telemetry.totalDistanceMeters / 1000).toFixed(1);
  const overLimit = telemetry.speedKmh > telemetry.currentSpeedLimit + 3;

  const speedSignKind = (`speed_${telemetry.currentSpeedLimit}` as SignKind) || 'speed_80';

  const cameraLabels: Record<CameraMode, string> = {
    chase: 'Externa',
    cabine: 'Cabine',
    capo: 'Capô',
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4">
      {/* TOP BAR */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Top-Left: Route & Progress */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F14]/90 px-3.5 py-2.5 shadow-lg">
          <div className="min-w-[175px]">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
              <span className="font-semibold text-amber-400">{route.code}</span>
              <span className="font-mono-tabular">
                {kmDone} / {kmTotal} km
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-semibold text-white">
              {route.destination}
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-amber-500 transition-all duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-l border-slate-800 pl-3">
            <button
              onClick={onToggleMute}
              title={muted ? 'Ativar Áudio' : 'Silenciar Áudio'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              onClick={onPause}
              title="Pausar e Ver Multas"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Top-Center: Active Brazilian Traffic Signs & Radar Alert */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F14]/90 px-3.5 py-2 shadow-lg">
          <div className="flex items-center gap-2.5">
            <TrafficSignBadge kind={speedSignKind} speedLimit={telemetry.currentSpeedLimit} size={44} />
            <div>
              <span className="block text-[11px] font-medium text-slate-400">Limite Atual</span>
              <span
                className={`font-display text-lg font-bold tabular-nums ${
                  overLimit ? 'text-rose-400' : 'text-white'
                }`}
              >
                {telemetry.currentSpeedLimit} km/h
              </span>
            </div>
          </div>

          {telemetry.nearestRadar && (
            <div className="flex items-center gap-2.5 border-l border-slate-800 pl-3">
              <TrafficSignBadge kind="radar_ahead" size={40} />
              <div>
                <span className="block text-[11px] font-semibold text-rose-400">
                  Radar {telemetry.nearestRadar.speedLimit} km/h
                </span>
                <span className="font-mono-tabular text-sm font-semibold text-white">
                  em {telemetry.nearestRadar.distanceMeters} m
                </span>
              </div>
            </div>
          )}

          {!telemetry.nearestRadar && telemetry.upcomingWarning && (
            <div className="flex items-center gap-2.5 border-l border-slate-800 pl-3">
              <TrafficSignBadge kind={telemetry.upcomingWarning.kind} size={40} />
              <div className="max-w-[165px]">
                <span className="block truncate text-xs font-semibold text-amber-300">
                  {telemetry.upcomingWarning.label}
                </span>
                <span className="font-mono-tabular text-xs text-slate-300">
                  a {telemetry.upcomingWarning.distanceMeters} m
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Weather Control & CNH Status */}
        <div className="pointer-events-auto relative flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B0F14]/90 px-3.5 py-2.5 shadow-lg">
          <button
            onClick={() => setShowWeatherPicker((v) => !v)}
            className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-left transition-colors hover:border-slate-700 hover:bg-slate-800"
          >
            <WeatherIcon weather={telemetry.weather} className="h-4 w-4 text-amber-400" />
            <div>
              <span className="block text-xs font-semibold text-white">
                {WEATHER_LABELS[telemetry.weather].label}
              </span>
              <span className="block text-[11px] text-slate-400">
                {telemetry.weatherAuto ? 'Clima Dinâmico' : 'Clima Manual'} · Trocar
              </span>
            </div>
          </button>

          <div className="border-l border-slate-800 pl-3 text-right">
            <span className="block text-[11px] text-slate-400">CNH · Multas</span>
            <span className="font-mono-tabular text-sm font-semibold text-white">
              {cnhPoints} pts ·{' '}
              <span className={telemetry.tripFinesCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {telemetry.tripFinesCount}
              </span>
            </span>
          </div>

          {showWeatherPicker && (
            <div className="absolute right-0 top-full mt-2 flex flex-wrap gap-1 rounded-xl border border-slate-700 bg-[#11161E] p-1.5 shadow-xl">
              {WEATHER_ORDER.map((w) => {
                const active =
                  (w.id === 'auto' && telemetry.weatherAuto) ||
                  (!telemetry.weatherAuto && telemetry.weather === w.id);
                return (
                  <button
                    key={w.id}
                    onClick={() => {
                      onSetWeather(w.id);
                      setShowWeatherPicker(false);
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* CENTER NOTIFICATIONS & ALERTS (Never obstructs center road) */}
      <div className="mx-auto mt-2 flex w-full max-w-md flex-col items-center gap-2">
        {telemetry.headlightWarning && (
          <div className="rounded-lg border border-amber-500/40 bg-[#1A140B]/95 px-3.5 py-1.5 text-xs font-medium text-amber-300 shadow">
            Baixa visibilidade: acenda os faróis [L]
          </div>
        )}
        {telemetry.slippingWarning && (
          <div className="rounded-lg border border-rose-500/40 bg-[#1F0F12]/95 px-3.5 py-1.5 text-xs font-medium text-rose-300 shadow">
            Pista molhada em alta velocidade — risco de aquaplanagem
          </div>
        )}
        {telemetry.nearFuelStation && (
          <button
            onClick={onRefuel}
            className="pointer-events-auto flex items-center gap-2 rounded-lg border border-sky-500/50 bg-[#0C1D2E]/95 px-4 py-2 text-xs font-semibold text-sky-200 shadow-lg transition-colors hover:bg-sky-900"
          >
            <Fuel className="h-4 w-4 text-sky-400" />
            Posto Próximo · Abastecer Diesel S-10 [F]
          </button>
        )}

        {notifications.map((n) => (
          <div
            key={n.id}
            className={`w-full rounded-xl border px-4 py-2.5 shadow-lg ${
              n.type === 'fine'
                ? 'border-rose-500/50 bg-[#1E0E12]/95 text-rose-100'
                : n.type === 'radar_ok'
                ? 'border-emerald-500/40 bg-[#0D1F17]/95 text-emerald-100'
                : n.type === 'warning'
                ? 'border-amber-500/50 bg-[#1E160B]/95 text-amber-100'
                : 'border-slate-700 bg-[#11161E]/95 text-slate-100'
            }`}
          >
            <p className="text-xs font-bold">{n.title}</p>
            <p className="mt-0.5 text-[11px] opacity-85">{n.detail}</p>
          </div>
        ))}
      </div>

      {/* BOTTOM SECTION: Optional Touch Controls + Collapsible Truck Dashboard Dock */}
      <div className="mt-auto flex flex-col items-center">
        {showTouchPad && (
          <div className="mb-3 flex w-full items-end justify-between px-1">
            <div className="pointer-events-auto flex gap-2">
              <button
                onPointerDown={() => onTouchControl('left', true)}
                onPointerUp={() => onTouchControl('left', false)}
                onPointerLeave={() => onTouchControl('left', false)}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-white/15 bg-[#0B0F14]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Virar à esquerda"
              >
                <ArrowLeft className="h-6 w-6" />
              </button>
              <button
                onPointerDown={() => onTouchControl('right', true)}
                onPointerUp={() => onTouchControl('right', false)}
                onPointerLeave={() => onTouchControl('right', false)}
                className="flex h-14 w-16 items-center justify-center rounded-xl border border-white/15 bg-[#0B0F14]/90 text-white active:bg-amber-500 active:text-slate-950"
                aria-label="Virar à direita"
              >
                <ArrowRight className="h-6 w-6" />
              </button>
            </div>
            <div className="pointer-events-auto flex gap-2">
              <button
                onPointerDown={() => onTouchControl('brake', true)}
                onPointerUp={() => onTouchControl('brake', false)}
                onPointerLeave={() => onTouchControl('brake', false)}
                className="flex h-14 w-20 items-center justify-center rounded-xl border border-rose-500/40 bg-[#1A0D10]/90 text-xs font-bold text-rose-200 active:bg-rose-500 active:text-white"
              >
                FREIO
              </button>
              <button
                onPointerDown={() => onTouchControl('throttle', true)}
                onPointerUp={() => onTouchControl('throttle', false)}
                onPointerLeave={() => onTouchControl('throttle', false)}
                className="flex h-14 w-24 items-center justify-center rounded-xl border border-emerald-500/40 bg-[#0D1E17]/90 text-xs font-bold text-emerald-200 active:bg-emerald-500 active:text-slate-950"
              >
                ACELERAR
              </button>
            </div>
          </div>
        )}

        {/* Collapse/Expand Tab */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 bg-[#0B0F14]/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
          >
            {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            {dockCollapsed ? 'Mostrar Painel' : 'Ocultar Painel'}
          </button>
          <button
            onClick={() => setShowTouchPad((t) => !t)}
            className={`flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/10 px-3 py-1 text-[11px] font-medium transition-colors ${
              showTouchPad
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0B0F14]/90 text-slate-300 hover:text-white'
            }`}
          >
            <SlidersHorizontal className="h-3 w-3" />
            Pedais na Tela
          </button>
        </div>

        {/* Bottom Dock Cluster */}
        {!dockCollapsed && (
          <div className="pointer-events-auto flex w-full max-w-[940px] flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0F14]/92 px-4 py-2.5 shadow-2xl">
            {/* Left: Fuel, Cargo, Slope */}
            <div className="flex items-center gap-4">
              <div className="w-24">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Diesel</span>
                  <span className="font-mono-tabular text-slate-200">{telemetry.fuelPercent}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${
                      telemetry.fuelPercent < 20 ? 'bg-rose-500' : 'bg-sky-400'
                    }`}
                    style={{ width: `${telemetry.fuelPercent}%` }}
                  />
                </div>
              </div>

              <div className="w-24">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Carga</span>
                  <span className="font-mono-tabular text-slate-200">{telemetry.cargoIntegrity}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full ${
                      telemetry.cargoIntegrity < 65 ? 'bg-amber-500' : 'bg-emerald-400'
                    }`}
                    style={{ width: `${telemetry.cargoIntegrity}%` }}
                  />
                </div>
              </div>

              <div className="hidden sm:block border-l border-slate-800 pl-3 text-xs">
                <span className="block text-[10px] text-slate-400">Inclinação</span>
                <span className="font-mono-tabular font-semibold text-slate-200">
                  {telemetry.slopePercent > 0 ? `+${telemetry.slopePercent}%` : `${telemetry.slopePercent}%`}
                </span>
              </div>
            </div>

            {/* Center: Speedometer, Gear, RPM */}
            <div className="flex items-center gap-4 border-x border-slate-800/80 px-4">
              <div className="text-right">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`font-display text-3xl font-bold leading-none tabular-nums ${
                      overLimit ? 'text-rose-400' : 'text-white'
                    }`}
                  >
                    {telemetry.speedKmh}
                  </span>
                  <span className="text-xs font-medium text-slate-400">km/h</span>
                </div>
                <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-slate-400">
                  <span className="font-mono-tabular">
                    {telemetry.rpm} rpm
                  </span>
                  {telemetry.cruiseControlKmh && (
                    <span className="font-mono-tabular text-emerald-400">
                      CC {telemetry.cruiseControlKmh}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex h-11 w-11 flex-col items-center justify-center rounded-lg border border-slate-700 bg-slate-900">
                <span className="text-[9px] text-slate-400">MARCHA</span>
                <span className="font-display text-base font-bold leading-tight text-amber-400">
                  {telemetry.gear === 0 ? 'N' : telemetry.gear === -1 ? 'R' : telemetry.gear}
                </span>
              </div>
            </div>

            {/* Right: Truck Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => onToggleBlinker('left')}
                title="Seta Esquerda [Q]"
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                  telemetry.leftBlinker
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                ←
              </button>
              <button
                onClick={() => onToggleBlinker('right')}
                title="Seta Direita [Z]"
                className={`rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors ${
                  telemetry.rightBlinker
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                →
              </button>

              <button
                onClick={onCycleHeadlights}
                title="Farol [L]"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  telemetry.headlights > 0
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {telemetry.headlights === 0 ? 'Off' : telemetry.headlights === 1 ? 'Baixo' : 'Alto'}
              </button>

              <button
                onClick={onCycleWipers}
                title="Limpador [K]"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  telemetry.wipers > 0
                    ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Wind className="h-3.5 w-3.5" />
                {telemetry.wipers === 0 ? 'Limp.' : telemetry.wipers === 1 ? 'Limp. 1' : 'Limp. 2'}
              </button>

              <button
                onClick={onToggleEngineBrake}
                title="Freio Motor [E]"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  telemetry.engineBrake
                    ? 'border-orange-500/60 bg-orange-500/20 text-orange-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Disc className="h-3.5 w-3.5" />
                Motor
              </button>

              <button
                onClick={onToggleCruise}
                title="Piloto Automático [X]"
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  telemetry.cruiseControlKmh
                    ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                <Gauge className="h-3.5 w-3.5" />
                Piloto
              </button>

              <button
                onClick={onToggleParkingBrake}
                title="Freio de Estacionamento [P]"
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  telemetry.parkingBrake
                    ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                    : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                (P)
              </button>

              <button
                onClick={onHorn}
                title="Buzina [H]"
                className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 whitespace-nowrap transition-colors hover:bg-slate-800 hover:text-white"
              >
                Buzina
              </button>

              <button
                onClick={onCycleCamera}
                title="Trocar Câmera [C]"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-slate-700"
              >
                <Camera className="h-3.5 w-3.5 text-amber-400" />
                {cameraLabels[telemetry.cameraMode]}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
