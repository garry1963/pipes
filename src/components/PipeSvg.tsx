import React from 'react';
import { PipeType } from '../types/game';

interface PipeSvgProps {
  type: PipeType;
  rotationSteps: number; // Cumulative steps (e.g. 0, 1, 2, 3, 4...) for smooth CW rotation
  isConnected: boolean;
  isSolved: boolean;
  isSource?: boolean;
  animationsEnabled?: boolean;
  isGhostHint?: boolean;
  unmatchedPorts?: [boolean, boolean, boolean, boolean];
}

function PipeGeometry({
  type,
  outerColor,
  bodyColor,
  coreColor,
  showShimmer,
}: {
  type: PipeType;
  outerColor: string;
  bodyColor: string;
  coreColor: string;
  showShimmer: boolean;
}) {
  const renderPath = (
    stroke: string,
    width: number,
    extraClass = ''
  ) => {
    const common = {
      fill: 'none',
      stroke,
      strokeWidth: width,
      strokeLinecap: 'butt' as const,
      strokeLinejoin: 'round' as const,
      className: extraClass,
    };

    switch (type) {
      case 'end':
        return (
          <g>
            <path d="M 50 50 L 50 0" {...common} />
            <circle cx="50" cy="50" r={width * 0.68} fill={stroke} />
          </g>
        );
      case 'straight':
        return <path d="M 50 0 L 50 100" {...common} />;
      case 'elbow':
        return (
          <path
            d="M 50 0 L 50 24 Q 50 50 76 50 L 100 50"
            {...common}
          />
        );
      case 'tee':
        return (
          <g>
            <path d="M 50 0 L 50 100" {...common} />
            <path d="M 50 50 L 100 50" {...common} />
            <circle cx="50" cy="50" r={width * 0.5} fill={stroke} />
          </g>
        );
      case 'cross':
        return (
          <g>
            <path d="M 50 0 L 50 100" {...common} />
            <path d="M 0 50 L 100 50" {...common} />
            <circle cx="50" cy="50" r={width * 0.56} fill={stroke} />
          </g>
        );
    }
  };

  return (
    <g>
      {renderPath(outerColor, 34)}
      {renderPath(bodyColor, 26)}
      {renderPath(coreColor, 10)}
      {showShimmer && renderPath('rgba(255,255,255,0.65)', 5, 'animate-flow-shimmer')}
    </g>
  );
}

export const PipeSvg: React.FC<PipeSvgProps> = ({
  type,
  rotationSteps,
  isConnected,
  isSolved,
  isSource = false,
  animationsEnabled = true,
  isGhostHint = false,
  unmatchedPorts,
}) => {
  const outerColor = isGhostHint
    ? 'rgba(245, 158, 11, 0.35)'
    : isSolved
    ? '#047857'
    : isConnected
    ? '#0369A1'
    : '#64748B';

  const bodyColor = isGhostHint
    ? 'rgba(245, 158, 11, 0.42)'
    : isSolved
    ? '#10B981'
    : isConnected
    ? '#0EA5E9'
    : '#94A3B8';

  const coreColor = isGhostHint
    ? 'rgba(254, 243, 199, 0.6)'
    : isSolved
    ? '#A7F3D0'
    : isConnected
    ? '#7DD3FC'
    : '#CBD5E1';

  const angle = rotationSteps * 90;

  return (
    <svg
      viewBox="0 0 100 100"
      className="w-full h-full block overflow-visible pointer-events-none"
      aria-hidden="true"
    >
      {/* Rotating pipe layer */}
      <g
        style={{
          transform: `rotate(${angle}deg)`,
          transformOrigin: '50px 50px',
          transition: animationsEnabled
            ? 'transform 165ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'none',
        }}
      >
        <PipeGeometry
          type={type}
          outerColor={outerColor}
          bodyColor={bodyColor}
          coreColor={coreColor}
          showShimmer={isSolved && !isGhostHint && animationsEnabled}
        />

        {/* Subtle end-cap center detail */}
        {type === 'end' && !isSource && !isGhostHint && (
          <circle
            cx="50"
            cy="50"
            r="7"
            fill={isSolved ? '#ECFDF5' : isConnected ? '#E0F2FE' : '#E2E8F0'}
          />
        )}

        {/* Cross junction subtle hub ring */}
        {type === 'cross' && !isSource && !isGhostHint && (
          <circle
            cx="50"
            cy="50"
            r="9"
            fill="none"
            stroke={isSolved ? '#065F46' : isConnected ? '#075985' : '#475569'}
            strokeWidth="2.5"
            opacity="0.45"
          />
        )}
      </g>

      {/* World-space unmatched open port indicator for active connected pipes */}
      {!isGhostHint && !isSolved && isConnected && unmatchedPorts && (
        <g>
          {unmatchedPorts[0] && (
            <rect x="33" y="0" width="34" height="5" rx="2" fill="#F97316" />
          )}
          {unmatchedPorts[1] && (
            <rect x="95" y="33" width="5" height="34" rx="2" fill="#F97316" />
          )}
          {unmatchedPorts[2] && (
            <rect x="33" y="95" width="34" height="5" rx="2" fill="#F97316" />
          )}
          {unmatchedPorts[3] && (
            <rect x="0" y="33" width="5" height="34" rx="2" fill="#F97316" />
          )}
        </g>
      )}

      {/* Fixed Source Valve Marker */}
      {isSource && !isGhostHint && (
        <g>
          <circle
            cx="50"
            cy="50"
            r="21"
            fill="#FFFFFF"
            stroke={isSolved ? '#059669' : '#0284C7'}
            strokeWidth="4"
          />
          <circle
            cx="50"
            cy="50"
            r="11"
            fill={isSolved ? '#10B981' : '#0EA5E9'}
          />
          <circle cx="50" cy="50" r="4" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
};
