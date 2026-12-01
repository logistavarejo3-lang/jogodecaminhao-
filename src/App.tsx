import { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { GameHUD } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { ShareTab, ShareWorkspaceModal } from './components/ShareWorkspaceModal';
import { PauseModal, TripSummaryModal } from './components/TripSummaryModal';
import { ROUTES, TRAILER_OPTIONS, TRUCK_COLORS } from './game/routes';
import { TruckEngine } from './game/TruckEngine';
import {
  CameraMode,
  CareerState,
  FineRecord,
  HudNotification,
  HudTelemetry,
  RouteConfig,
  TrailerType,
  TripSummary,
  WeatherType,
} from './game/types';
import { googleSignIn, initAuth, logoutGoogle } from './services/googleAuth';

const STORAGE_KEY = 'rota_brasil_career_v1';

const DEFAULT_CAREER: CareerState = {
  balance: 12500,
  cnhPoints: 20,
  totalKm: 0,
  deliveriesCompleted: 0,
  finesHistory: [],
  selectedTruckColor: TRUCK_COLORS[0].hex,
  selectedTrailer: 'bau',
};

function loadCareer(): CareerState {
  let base = DEFAULT_CAREER;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CareerState>;
      base = { ...DEFAULT_CAREER, ...parsed };
    }
  } catch {
    base = DEFAULT_CAREER;
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const cargaParam = params.get('carga') as TrailerType | null;
    const corParam = params.get('cor');
    if (cargaParam && TRAILER_OPTIONS.some((t) => t.id === cargaParam)) {
      base = { ...base, selectedTrailer: cargaParam };
    }
    if (corParam && /^#[0-9A-Fa-f]{6}$/.test(corParam)) {
      base = { ...base, selectedTruckColor: corParam };
    }
  } catch {
    // ignore invalid query params
  }

  return base;
}

function getInitialRoute(): RouteConfig {
  try {
    const params = new URLSearchParams(window.location.search);
    const routeParam = params.get('rota');
    if (routeParam) {
      const found = ROUTES.find((r) => r.id === routeParam);
      if (found) return found;
    }
  } catch {
    // ignore
  }
  return ROUTES[0];
}

function createInitialTelemetry(route: RouteConfig): HudTelemetry {
  return {
    speedKmh: 0,
    rpm: 680,
    gear: 0,
    fuelPercent: 100,
    cargoIntegrity: 100,
    distanceMeters: 0,
    totalDistanceMeters: route.distanceMeters,
    currentSpeedLimit: route.defaultSpeedLimit,
    upcomingWarning: null,
    nearestRadar: null,
    weather: route.weatherSchedule[0]?.weather || 'sol',
    weatherAuto: true,
    headlights: 1,
    wipers: 0,
    engineBrake: false,
    parkingBrake: false,
    cruiseControlKmh: null,
    leftBlinker: false,
    rightBlinker: false,
    cameraMode: 'chase',
    nearFuelStation: false,
    headlightWarning: false,
    slippingWarning: false,
    slopePercent: 0,
    tripFinesTotal: 0,
    tripTollsTotal: 0,
    tripFuelCost: 0,
    tripFinesCount: 0,
  };
}

export default function App() {
  const [career, setCareer] = useState<CareerState>(loadCareer);
  const [selectedRoute, setSelectedRoute] = useState<RouteConfig>(getInitialRoute);
  const [screen, setScreen] = useState<'menu' | 'driving'>('menu');
  const [tripRunId, setTripRunId] = useState(0);

  const [telemetry, setTelemetry] = useState<HudTelemetry>(() =>
    createInitialTelemetry(getInitialRoute())
  );
  const [notifications, setNotifications] = useState<HudNotification[]>([]);
  const [tripFines, setTripFines] = useState<FineRecord[]>([]);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [tripSummary, setTripSummary] = useState<TripSummary | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Share & Google Workspace OAuth state
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalTab, setShareModalTab] = useState<ShareTab>('link');
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TruckEngine | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setAccessToken(token);
      },
      () => {
        setGoogleUser(null);
        setAccessToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setAccessToken(result.accessToken);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setAccessToken(null);
  };

  const openShareModal = (tab: ShareTab = 'link') => {
    setShareModalTab(tab);
    setShareModalOpen(true);
  };

  // Persist career changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(career));
    } catch {
      // ignore storage quota
    }
  }, [career]);

  const pushNotification = useCallback((n: HudNotification) => {
    setNotifications((prev) => [...prev.slice(-2), n]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item.id !== n.id));
    }, 4500);
  }, []);

  // Initialize Three.js engine when driving starts
  useEffect(() => {
    if (screen !== 'driving' || !canvasMountRef.current) return;

    const trailer =
      TRAILER_OPTIONS.find((t) => t.id === career.selectedTrailer) || TRAILER_OPTIONS[0];

    setPaused(false);
    setTripSummary(null);
    setTripFines([]);
    setNotifications([]);
    setContextLost(false);
    setTelemetry(createInitialTelemetry(selectedRoute));

    const engine = new TruckEngine(
      canvasMountRef.current,
      selectedRoute,
      career.selectedTruckColor,
      trailer,
      {
        onTelemetry: (t) => setTelemetry(t),
        onNotification: (n) => pushNotification(n),
        onFine: (fine) => {
          setTripFines((prev) => [fine, ...prev]);
          setCareer((prev) => ({
            ...prev,
            cnhPoints: Math.max(0, prev.cnhPoints - fine.points),
            finesHistory: [fine, ...prev.finesHistory].slice(0, 40),
          }));
        },
        onTripComplete: (summary) => {
          setTripSummary(summary);
          setCareer((prev) => ({
            ...prev,
            balance: Math.max(0, prev.balance + summary.netProfit),
            totalKm: Number((prev.totalKm + summary.route.distanceMeters / 1000).toFixed(1)),
            deliveriesCompleted: prev.deliveriesCompleted + 1,
          }));
        },
        onContextLost: () => setContextLost(true),
      }
    );

    engine.sound.setMuted(muted);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, tripRunId]);

  // Escape key toggles pause during driving
  useEffect(() => {
    if (screen !== 'driving') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && !tripSummary) {
        setPaused((prev) => {
          const next = !prev;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, tripSummary]);

  const handleStartTrip = () => {
    setScreen('driving');
    setTripRunId((id) => id + 1);
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    engineRef.current?.sound.setMuted(next);
  };

  const handleBackToMenu = () => {
    setPaused(false);
    setTripSummary(null);
    setScreen('menu');
  };

  const handleDriveAgain = () => {
    setTripSummary(null);
    setTripRunId((id) => id + 1);
  };

  const activeTrailer =
    TRAILER_OPTIONS.find((t) => t.id === career.selectedTrailer) || TRAILER_OPTIONS[0];

  if (screen === 'menu') {
    return (
      <>
        <MainMenu
          career={career}
          selectedRoute={selectedRoute}
          onSelectRoute={setSelectedRoute}
          onSelectColor={(hex) => setCareer((c) => ({ ...c, selectedTruckColor: hex }))}
          onSelectTrailer={(trailer: TrailerType) =>
            setCareer((c) => ({ ...c, selectedTrailer: trailer }))
          }
          onStartTrip={handleStartTrip}
          onResetCareer={() => setCareer(DEFAULT_CAREER)}
          onOpenShare={() => openShareModal('link')}
        />
        <ShareWorkspaceModal
          isOpen={shareModalOpen}
          initialTab={shareModalTab}
          route={selectedRoute}
          trailer={activeTrailer}
          truckColor={career.selectedTruckColor}
          googleUser={googleUser}
          accessToken={accessToken}
          isLoggingIn={isLoggingIn}
          onGoogleLogin={handleGoogleLogin}
          onGoogleLogout={handleGoogleLogout}
          onClose={() => setShareModalOpen(false)}
        />
      </>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B0F14]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={canvasMountRef} className="h-full w-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0B0F14] p-6 text-center">
          <p className="font-display text-xl font-bold text-white">
            Contexto Gráfico 3D Interrompido
          </p>
          <p className="mt-2 text-sm text-slate-400">
            Recarregue a viagem para restaurar o simulador rodoviário.
          </p>
          <button
            onClick={handleDriveAgain}
            className="mt-4 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950"
          >
            Recarregar Simulador
          </button>
        </div>
      )}

      {/* HUD Overlay */}
      <GameHUD
        route={selectedRoute}
        telemetry={telemetry}
        cnhPoints={career.cnhPoints}
        notifications={notifications}
        muted={muted}
        onToggleMute={handleToggleMute}
        onPause={handleTogglePause}
        onCycleCamera={() => engineRef.current?.cycleCamera()}
        onSetCamera={(m: CameraMode) => engineRef.current?.setCameraMode(m)}
        onCycleHeadlights={() => engineRef.current?.cycleHeadlights()}
        onCycleWipers={() => engineRef.current?.cycleWipers()}
        onToggleEngineBrake={() => engineRef.current?.toggleEngineBrake()}
        onToggleParkingBrake={() => engineRef.current?.toggleParkingBrake()}
        onToggleCruise={() => engineRef.current?.toggleCruiseControl()}
        onToggleBlinker={(side) => engineRef.current?.toggleBlinker(side)}
        onHorn={() => engineRef.current?.triggerHorn()}
        onRefuel={() => engineRef.current?.tryRefuel()}
        onSetWeather={(w: WeatherType | 'auto') => engineRef.current?.setWeatherManual(w)}
        onTouchControl={(ctrl, active) => engineRef.current?.setTouchControl(ctrl, active)}
      />

      {paused && !tripSummary && (
        <PauseModal
          fines={tripFines}
          cnhPoints={career.cnhPoints}
          onResume={handleTogglePause}
          onQuitToMenu={handleBackToMenu}
        />
      )}

      {tripSummary && (
        <TripSummaryModal
          summary={tripSummary}
          onBackToMenu={handleBackToMenu}
          onDriveAgain={handleDriveAgain}
          onOpenShare={() => openShareModal('link')}
        />
      )}

      <ShareWorkspaceModal
        isOpen={shareModalOpen}
        initialTab={shareModalTab}
        route={selectedRoute}
        trailer={activeTrailer}
        truckColor={career.selectedTruckColor}
        tripSummary={tripSummary}
        googleUser={googleUser}
        accessToken={accessToken}
        isLoggingIn={isLoggingIn}
        onGoogleLogin={handleGoogleLogin}
        onGoogleLogout={handleGoogleLogout}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
