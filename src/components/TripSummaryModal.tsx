import React from 'react';
import { Award, CheckCircle2, FileWarning, RotateCcw, Home, Share2 } from 'lucide-react';
import { FineRecord, TripSummary } from '../game/types';

interface TripSummaryModalProps {
  summary: TripSummary;
  onBackToMenu: () => void;
  onDriveAgain: () => void;
  onOpenShare: () => void;
}

export const TripSummaryModal: React.FC<TripSummaryModalProps> = ({
  summary,
  onBackToMenu,
  onDriveAgain,
  onOpenShare,
}) => {
  const mins = Math.floor(summary.elapsedSeconds / 60);
  const secs = summary.elapsedSeconds % 60;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-700/80 bg-[#11161E] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <p className="text-xs font-medium text-emerald-400">Entrega Concluída</p>
            <h2 className="font-display mt-1 text-2xl font-bold text-white">
              {summary.route.origin} → {summary.route.destination}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              {summary.route.code} · {summary.trailer.name} ({summary.trailer.cargoLabel})
            </p>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <CheckCircle2 className="h-7 w-7" />
          </div>
        </div>

        {/* Key metrics */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3">
            <span className="text-xs text-slate-400">Tempo de Viagem</span>
            <p className="font-mono-tabular mt-1 text-lg font-semibold text-white">
              {mins}m {String(secs).padStart(2, '0')}s
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3">
            <span className="text-xs text-slate-400">Velocidade Média</span>
            <p className="font-mono-tabular mt-1 text-lg font-semibold text-white">
              {summary.averageSpeedKmh} km/h
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#0B0F14] p-3">
            <span className="text-xs text-slate-400">Integridade Carga</span>
            <p className="font-mono-tabular mt-1 text-lg font-semibold text-emerald-400">
              {summary.cargoIntegrity}%
            </p>
          </div>
        </div>

        {/* Financial breakdown */}
        <div className="mt-5 space-y-2.5 rounded-lg border border-slate-800 bg-[#0B0F14] p-4 text-sm">
          <div className="flex items-center justify-between text-slate-300">
            <span>Frete Base ({summary.trailer.payMultiplier.toFixed(2)}x)</span>
            <span className="font-mono-tabular font-medium text-white">
              + R$ {summary.grossReward.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span className="flex items-center gap-1.5">
              <Award className="h-4 w-4 text-amber-400" />
              Bônus Carga Intacta
            </span>
            <span className="font-mono-tabular font-medium text-emerald-400">
              + R$ {summary.cargoBonus.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Pedágios Sem Parar</span>
            <span className="font-mono-tabular">
              - R$ {summary.tollsPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Abastecimento Diesel S-10</span>
            <span className="font-mono-tabular">
              - R$ {summary.fuelSpent.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="flex items-center justify-between text-rose-400">
            <span className="flex items-center gap-1.5">
              <FileWarning className="h-4 w-4" />
              Multas de Trânsito ({summary.finesCount})
            </span>
            <span className="font-mono-tabular">
              - R$ {summary.finesPaid.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div className="border-t border-slate-800 pt-2.5 flex items-center justify-between text-base font-semibold">
            <span className="text-white">Lucro Líquido da Viagem</span>
            <span
              className={`font-mono-tabular text-lg ${
                summary.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              R$ {summary.netProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={onOpenShare}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-sm font-semibold text-amber-300 transition-colors hover:bg-amber-500/20"
          >
            <Share2 className="h-4 w-4" />
            Compartilhar / Link
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={onBackToMenu}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-700"
            >
              <Home className="h-4 w-4" />
              Voltar à Garagem
            </button>
            <button
              onClick={onDriveAgain}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" />
              Dirigir Novamente
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  fines: FineRecord[];
  cnhPoints: number;
  onResume: () => void;
  onQuitToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  fines,
  cnhPoints,
  onResume,
  onQuitToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-700/80 bg-[#11161E] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Viagem Pausada</h2>
            <p className="mt-0.5 text-sm text-slate-400">
              CNH Categoria E · Pontuação Atual: <span className="font-mono-tabular text-amber-400">{cnhPoints}/20 pts</span>
            </p>
          </div>
        </div>

        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-200">
            Multas Registradas Nesta Viagem ({fines.length})
          </h3>
          {fines.length === 0 ? (
            <p className="mt-2 rounded-lg border border-slate-800 bg-[#0B0F14] p-4 text-sm text-slate-400">
              Nenhuma infração registrada até o momento. Continue respeitando os limites da rodovia.
            </p>
          ) : (
            <div className="mt-2 max-h-52 space-y-2 overflow-y-auto pr-1">
              {fines.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0B0F14] px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-rose-400">
                      {f.recordedKmh} km/h em trecho de {f.limitKmh} km/h ({f.locationKm})
                    </p>
                    <p className="text-slate-400">{f.article}</p>
                  </div>
                  <div className="text-right font-mono-tabular">
                    <p className="font-semibold text-white">-R$ {f.amount.toFixed(2)}</p>
                    <p className="text-amber-400">-{f.points} pts</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            onClick={onQuitToMenu}
            className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700"
          >
            Encerrar e Voltar
          </button>
          <button
            onClick={onResume}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Retomar Direção
          </button>
        </div>
      </div>
    </div>
  );
};
