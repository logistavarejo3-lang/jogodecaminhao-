import React, { useState } from 'react';
import {
  CloudRain,
  Compass,
  FileWarning,
  MapPin,
  Navigation,
  Play,
  Share2,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { ROUTES, TRAILER_OPTIONS, TRUCK_COLORS, WEATHER_LABELS } from '../game/routes';
import { CareerState, RouteConfig, TrailerType } from '../game/types';

interface MainMenuProps {
  career: CareerState;
  selectedRoute: RouteConfig;
  onSelectRoute: (route: RouteConfig) => void;
  onSelectColor: (hex: string) => void;
  onSelectTrailer: (trailer: TrailerType) => void;
  onStartTrip: () => void;
  onResetCareer: () => void;
  onOpenShare: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  career,
  selectedRoute,
  onSelectRoute,
  onSelectColor,
  onSelectTrailer,
  onStartTrip,
  onResetCareer,
  onOpenShare,
}) => {
  const [showFinesDrawer, setShowFinesDrawer] = useState(false);

  const activeTrailer =
    TRAILER_OPTIONS.find((t) => t.id === career.selectedTrailer) || TRAILER_OPTIONS[0];
  const estimatedGross = Math.round(selectedRoute.baseReward * activeTrailer.payMultiplier);

  return (
    <div className="flex h-full w-full flex-col overflow-y-auto bg-[#0B0F14] text-slate-100">
      {/* Clean 3-Zone Top Bar */}
      <header className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-8 border-b border-slate-800/90 px-6 py-4">
        <span className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Rota Brasil: Caminhoneiro
        </span>

        <div className="hidden md:flex items-center gap-6 text-sm text-slate-400">
          <span className="whitespace-nowrap shrink-0">
            Saldo:{' '}
            <strong className="font-mono-tabular text-emerald-400">
              R$ {career.balance.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            CNH Cat. E:{' '}
            <strong
              className={`font-mono-tabular ${
                career.cnhPoints <= 7 ? 'text-rose-400' : 'text-amber-400'
              }`}
            >
              {career.cnhPoints}/20 pts
            </strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            Entregas:{' '}
            <strong className="font-mono-tabular text-white">{career.deliveriesCompleted}</strong>
          </span>
          <span className="text-slate-700" aria-hidden="true">·</span>
          <span className="whitespace-nowrap shrink-0">
            Rodagem:{' '}
            <strong className="font-mono-tabular text-white">{career.totalKm.toFixed(1)} km</strong>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onOpenShare}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 whitespace-nowrap shrink-0 transition-colors hover:bg-amber-500/20"
          >
            <Share2 className="h-4 w-4 text-amber-400" />
            Link · Classroom · Gmail
          </button>
          <button
            onClick={() => setShowFinesDrawer((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800"
          >
            <FileWarning className="h-4 w-4 text-amber-400" />
            Multas ({career.finesHistory.length})
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left Column: Brazilian Highway Routes */}
        <section className="flex flex-col lg:col-span-7">
          <div className="mb-4">
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Selecione a Rodovia de Destino
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Rodovias brasileiras com fiscalização eletrônica, placas CTB, pedágios e clima dinâmico.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {ROUTES.map((route) => {
              const isSelected = selectedRoute.id === route.id;
              return (
                <button
                  key={route.id}
                  onClick={() => onSelectRoute(route)}
                  className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                    isSelected
                      ? 'border-amber-500 bg-[#151C26]'
                      : 'border-slate-800 bg-[#11161E] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-amber-400">{route.code}</span>
                      <span className="text-slate-400">
                        Dificuldade: <strong className="text-slate-200">{route.difficulty}</strong>
                      </span>
                    </div>
                    <h2 className="font-display mt-2 text-lg font-bold text-white">
                      {route.name}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-300">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      {route.origin} → {route.destination}
                    </p>
                    <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                      {route.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs">
                    <span className="font-mono-tabular text-slate-300">
                      {(route.distanceMeters / 1000).toFixed(1)} km · Limite {route.defaultSpeedLimit} km/h
                    </span>
                    <span className="font-mono-tabular font-semibold text-emerald-400">
                      R$ {route.baseReward.toLocaleString('pt-BR')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Route Weather Profile Strip */}
          <div className="mt-4 rounded-xl border border-slate-800 bg-[#11161E] p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <CloudRain className="h-4 w-4 text-sky-400" />
                Previsão Climática da Rota ({selectedRoute.code})
              </span>
              <span className="text-xs text-slate-400">Transição em tempo real</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {selectedRoute.weatherSchedule.map((pt, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2 text-xs"
                >
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    Trecho {Math.round(pt.progress * 100)}%
                  </span>
                  <p className="mt-0.5 font-semibold text-white">
                    {WEATHER_LABELS[pt.weather].label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Right Column: Truck & Cargo Configurator + Launch */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#11161E] p-5 lg:col-span-5">
          <div className="space-y-5">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-white">
                <Truck className="h-5 w-5 text-amber-400" />
                Configuração do Cavalo Mecânico & Carga
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                A massa do semirreboque afeta a aceleração nas subidas e a distância de frenagem.
              </p>
            </div>

            {/* Paint Color Swatches */}
            <div>
              <span className="block text-xs font-medium text-slate-300">Pintura da Cabine</span>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {TRUCK_COLORS.map((c) => {
                  const selected = career.selectedTruckColor === c.hex;
                  return (
                    <button
                      key={c.id}
                      onClick={() => onSelectColor(c.hex)}
                      className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                        selected
                          ? 'border-amber-500 bg-slate-800 text-white'
                          : 'border-slate-800 bg-[#0B0F14] text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trailer Selector */}
            <div>
              <span className="block text-xs font-medium text-slate-300">Tipo de Semirreboque</span>
              <div className="mt-2 space-y-2">
                {TRAILER_OPTIONS.map((t) => {
                  const selected = career.selectedTrailer === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onSelectTrailer(t.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? 'border-amber-500 bg-slate-800/80'
                          : 'border-slate-800 bg-[#0B0F14] hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">{t.name}</p>
                        <p className="text-xs text-slate-400">
                          {t.cargoLabel} · {(t.massKg / 1000).toFixed(0)} toneladas
                        </p>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-emerald-400">
                        {t.payMultiplier.toFixed(2)}x frete
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Controls Reference */}
            <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3.5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                <Compass className="h-4 w-4 text-amber-400" />
                Comandos na Rodovia
              </p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
                <span><strong className="text-slate-200">W / S / A / D</strong> · Dirigir</span>
                <span><strong className="text-slate-200">C</strong> · Câmera (Cabine/Ext.)</span>
                <span><strong className="text-slate-200">L</strong> · Farol Baixo / Alto</span>
                <span><strong className="text-slate-200">K</strong> · Limpador Para-brisa</span>
                <span><strong className="text-slate-200">E</strong> · Freio Motor (Serra)</span>
                <span><strong className="text-slate-200">X</strong> · Piloto Automático</span>
                <span><strong className="text-slate-200">Q / Z</strong> · Setas Esq / Dir</span>
                <span><strong className="text-slate-200">H / F</strong> · Buzina / Abastecer</span>
              </div>
            </div>
          </div>

          {/* Primary Launch Action */}
          <div className="mt-6 border-t border-slate-800 pt-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-slate-400">Frete Estimado da Viagem</span>
              <span className="font-mono-tabular text-lg font-bold text-emerald-400">
                R$ {estimatedGross.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </span>
            </div>
            <button
              onClick={onStartTrip}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <Play className="h-5 w-5 fill-current" />
              Iniciar Viagem na {selectedRoute.code}
            </button>
          </div>
        </section>
      </main>

      {/* Fines & CNH Drawer Modal */}
      {showFinesDrawer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#11161E] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="h-5 w-5 text-amber-400" />
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Prontuário CNH & Histórico de Multas
                  </h2>
                  <p className="text-xs text-slate-400">
                    Saldo de pontos: {career.cnhPoints}/20 · Total de infrações: {career.finesHistory.length}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFinesDrawer(false)}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
              >
                Fechar
              </button>
            </div>

            <div className="mt-4 max-h-72 space-y-2 overflow-y-auto pr-1">
              {career.finesHistory.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-5 text-center text-sm text-slate-400">
                  <Navigation className="mx-auto mb-2 h-6 w-6 text-emerald-400" />
                  Prontuário limpo. Nenhuma multa de radar registrada.
                </div>
              ) : (
                career.finesHistory.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F14] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-rose-400">
                        {f.recordedKmh} km/h (Limite {f.limitKmh} km/h) · {f.locationKm}
                      </p>
                      <p className="text-slate-400">
                        {f.article} · {f.timestamp}
                      </p>
                    </div>
                    <div className="text-right font-mono-tabular">
                      <p className="font-semibold text-white">-R$ {f.amount.toFixed(2)}</p>
                      <p className="text-amber-400">-{f.points} pts</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-4">
              <button
                onClick={() => {
                  onResetCareer();
                  setShowFinesDrawer(false);
                }}
                className="text-xs text-rose-400 hover:text-rose-300"
              >
                Reiniciar Carreira e Zerar Pontos
              </button>
              <button
                onClick={() => setShowFinesDrawer(false)}
                className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
              >
                Concluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
