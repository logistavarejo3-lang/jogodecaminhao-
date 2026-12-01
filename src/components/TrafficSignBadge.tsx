import React from 'react';
import { SignKind } from '../game/types';

interface TrafficSignBadgeProps {
  kind: SignKind;
  speedLimit?: number;
  size?: number;
}

export const TrafficSignBadge: React.FC<TrafficSignBadgeProps> = ({
  kind,
  speedLimit = 80,
  size = 44,
}) => {
  if (kind.startsWith('speed_')) {
    const val = kind.replace('speed_', '') || String(speedLimit);
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label={`Limite ${val} km/h`}>
        <circle cx="32" cy="32" r="30" fill="#FFFFFF" stroke="#DC2626" strokeWidth="6" />
        <text
          x="32"
          y="33"
          textAnchor="middle"
          dominantBaseline="central"
          fill="#0F172A"
          fontSize={val.length >= 3 ? '20' : '24'}
          fontWeight="800"
          fontFamily="Chakra Petch, sans-serif"
        >
          {val}
        </text>
      </svg>
    );
  }

  if (kind === 'radar_ahead') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Radar eletrônico à frente">
        <rect x="4" y="8" width="56" height="48" rx="6" fill="#FFFFFF" stroke="#DC2626" strokeWidth="4" />
        <rect x="6" y="10" width="52" height="14" fill="#DC2626" />
        <text x="32" y="20" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700">
          RADAR
        </text>
        <circle cx="32" cy="40" r="10" fill="#0F172A" />
        <circle cx="32" cy="40" r="4" fill="#EF4444" />
      </svg>
    );
  }

  if (kind === 'toll_ahead') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Pedágio à frente">
        <rect x="4" y="10" width="56" height="44" rx="6" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="3" />
        <text x="32" y="31" textAnchor="middle" fill="#FACC15" fontSize="11" fontWeight="800">
          PEDÁGIO
        </text>
        <text x="32" y="45" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="600">
          SEM PARAR
        </text>
      </svg>
    );
  }

  if (kind === 'fuel_ahead') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Posto de serviços">
        <rect x="4" y="10" width="56" height="44" rx="6" fill="#0284C7" stroke="#FFFFFF" strokeWidth="3" />
        <text x="32" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="800">
          POSTO
        </text>
        <text x="32" y="45" textAnchor="middle" fill="#FACC15" fontSize="8" fontWeight="700">
          DIESEL S-10
        </text>
      </svg>
    );
  }

  if (kind === 'no_overtake') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Proibido ultrapassar">
        <circle cx="32" cy="32" r="29" fill="#FFFFFF" stroke="#DC2626" strokeWidth="5" />
        <rect x="17" y="23" width="11" height="17" rx="2" fill="#0F172A" />
        <rect x="36" y="23" width="11" height="17" rx="2" fill="#DC2626" />
        <line x1="14" y1="14" x2="50" y2="50" stroke="#DC2626" strokeWidth="5" />
      </svg>
    );
  }

  // Yellow diamond warning sign (Advertência CTB)
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="Placa de advertência">
      <g transform="translate(32 32) rotate(45)">
        <rect x="-21" y="-21" width="42" height="42" rx="3" fill="#FACC15" stroke="#0F172A" strokeWidth="3" />
      </g>
      {kind === 'curve_right' && (
        <path
          d="M26 44 V30 Q26 22 36 22 H42 M37 17 L43 22 L37 27"
          fill="none"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'curve_left' && (
        <path
          d="M38 44 V30 Q38 22 28 22 H22 M27 17 L21 22 L27 27"
          fill="none"
          stroke="#0F172A"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === 'steep_hill' && (
        <polygon points="18,42 46,42 18,26" fill="#0F172A" />
      )}
      {kind === 'slippery' && (
        <path
          d="M24 30 C32 34 22 40 30 46 M36 30 C44 34 34 40 42 46"
          fill="none"
          stroke="#0F172A"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {kind === 'roadworks' && (
        <text x="32" y="39" textAnchor="middle" fill="#0F172A" fontSize="24" fontWeight="900">
          !
        </text>
      )}
    </svg>
  );
};
