import React from 'react';
import { normalizeRotation } from '../engine/pipeLogic';
import { Direction, PipeType } from '../types/game';

interface PipeSvgProps {
  type: PipeType;
  rotationSteps: number; // Cumulative steps (e.g. 0, 1, 2, 3, 4...) for smooth CW rotation
  isConnected: boolean;
  isSolved: boolean;
  showFlowAnimation?: boolean;
  flowDistance?: number;
  flowFromDir?: Direction | null;
  isSource?: boolean;
  animationsEnabled?: boolean;
  isGhostHint?: boolean;
  unmatchedPorts?: [boolean, boolean, boolean, boolean];
}

function getDirectionalFlowPaths(
  type: PipeType,
  isSource: boolean,
  localEntry: number | null
): string[] {
  switch (type) {
    case 'end':
      return isSource ? ['M 50 50 L 50 0'] : ['M 50 0 L 50 50'];

    case 'straight':
      if (isSource) return ['M 50 50 L 50 0', 'M 50 50 L 50 100'];
      if (localEntry === 2) return ['M 50 100 L 50 0'];
      return ['M 50 0 L 50 100'];

    case 'elbow':
      if (isSource) return ['M 50 50 L 50 0', 'M 50 50 L 100 50'];
      if (localEntry === 1) {
        return ['M 100 50 L 76 50 Q 50 50 50 24 L 50 0'];
      }
      return ['M 50 0 L 50 24 Q 50 50 76 50 L 100 50'];

    case 'tee':
      if (isSource) {
        return ['M 50 50 L 50 0', 'M 50 50 L 100 50', 'M 50 50 L 50 100'];
      }
      if (localEntry === 2) {
        return [
          'M 50 100 L 50 0',
          'M 50 76 Q 50 50 76 50 L 100 50',
        ];
      }
      if (localEntry === 1) {
        return [
          'M 100 50 L 76 50 Q 50 50 50 24 L 50 0',
          'M 100 50 L 76 50 Q 50 50 50 76 L 50 100',
        ];
      }
      return [
        'M 50 0 L 50 100',
        'M 50 24 Q 50 50 76 50 L 100 50',
      ];

    case 'cross':
      if (isSource) {
        return [
          'M 50 50 L 50 0',
          'M 50 50 L 100 50',
          'M 50 50 L 50 100',
          'M 50 50 L 0 50',
        ];
      }
      if (localEntry === 1) {
        return ['M 100 50 L 0 50', 'M 50 50 L 50 0', 'M 50 50 L 50 100'];
      }
      if (localEntry === 2) {
        return ['M 50 100 L 50 0', 'M 50 50 L 100 50', 'M 50 50 L 0 50'];
      }
      if (localEntry === 3) {
        return ['M 0 50 L 100 50', 'M 50 50 L 50 0', 'M 50 50 L 50 100'];
      }
      return ['M 50 0 L 50 100', 'M 50 50 L 100 50', 'M 50 50 L 0 50'];
  }
}

function PipeGeometry({
  type,
  outerColor,
  bodyColor,
  coreColor,
  colorDelayMs,
  animationsEnabled,
}: {
  type: PipeType;
  outerColor: string;
  bodyColor: string;
  coreColor: string;
  colorDelayMs: number;
  animationsEnabled: boolean;
}) {
  const transitionStyle: React.CSSProperties = animationsEnabled
    ? {
        transitionProperty: 'stroke, fill',
        transitionDuration: '260ms',
        transitionTimingFunction: 'ease-out',
        transitionDelay: `${colorDelayMs}ms`,
      }
    : {};

  const renderPath = (stroke: string, width: number) => {
    const common = {
      fill: 'none',
      stroke,
      strokeWidth: width,
      strokeLinecap: 'butt' as const,
      strokeLinejoin: 'round' as const,
      style: transitionStyle,
    };

    switch (type) {
      case 'end':
        return (
          <g>
            <path d="M 50 50 L 50 0" {...common} />
            <circle
              cx="50"
              cy="50"
              r={width * 0.68}
              fill={stroke}
              style={transitionStyle}
            />
          </g>
        );
      case 'straight':
        return <path d="M 50 0 L 50 100" {...common} />;
      case 'elbow':
        return (
          <path d="M 50 0 L 50 24 Q 50 50 76 50 L 100 50" {...common} />
        );
      case 'tee':
        return (
          <g>
            <path d="M 50 0 L 50 100" {...common} />
            <path d="M 50 50 L 100 50" {...common} />
            <circle
              cx="50"
              cy="50"
              r={width * 0.5}
              fill={stroke}
              style={transitionStyle}
            />
          </g>
        );
      case 'cross':
        return (
          <g>
            <path d="M 50 0 L 50 100" {...common} />
            <path d="M 0 50 L 100 50" {...common} />
            <circle
              cx="50"
              cy="50"
              r={width * 0.56}
              fill={stroke}
              style={transitionStyle}
            />
          </g>
        );
    }
  };

  return (
    <g>
      {renderPath(outerColor, 34)}
      {renderPath(bodyColor, 26)}
      {renderPath(coreColor, 11)}
    </g>
  );
}

export const PipeSvg: React.FC<PipeSvgProps> = ({
  type,
  rotationSteps,
  isConnected,
  isSolved,
  showFlowAnimation = false,
  flowDistance = -1,
  flowFromDir = null,
  isSource = false,
  animationsEnabled = true,
  isGhostHint = false,
  unmatchedPorts,
}) => {
  const isCompletedVisual = isSolved && (showFlowAnimation || !animationsEnabled);
  const hopDelayMs =
    isCompletedVisual && flowDistance >= 0
      ? Math.min(flowDistance, 14) * 36
      : 0;

  const outerColor = isGhostHint
    ? 'rgba(245, 158, 11, 0.35)'
    : isCompletedVisual
    ? '#047857'
    : isConnected
    ? '#0369A1'
    : '#64748B';

  const bodyColor = isGhostHint
    ? 'rgba(245, 158, 11, 0.42)'
    : isCompletedVisual
    ? '#0D9488'
    : isConnected
    ? '#0EA5E9'
    : '#94A3B8';

  const coreColor = isGhostHint
    ? 'rgba(254, 243, 199, 0.6)'
    : isCompletedVisual
    ? '#67E8F9'
    : isConnected
    ? '#7DD3FC'
    : '#CBD5E1';

  const angle = rotationSteps * 90;
  const localEntry =
    flowFromDir !== null
      ? ((flowFromDir - normalizeRotation(rotationSteps)) % 4 + 4) % 4
      : null;

  const streamPaths =
    showFlowAnimation && animationsEnabled && !isGhostHint
      ? getDirectionalFlowPaths(type, isSource, localEntry)
      : [];

  return (
    <svg
      viewBox="0 0 100 100"
      className={`w-full h-full block overflow-visible pointer-events-none ${
        showFlowAnimation && animationsEnabled && !isGhostHint
          ? 'animate-water-surge'
          : ''
      }`}
      style={
        showFlowAnimation && animationsEnabled && !isGhostHint
          ? { animationDelay: `${hopDelayMs}ms` }
          : undefined
      }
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
          willChange: animationsEnabled ? 'transform' : 'auto',
        }}
      >
        <PipeGeometry
          type={type}
          outerColor={outerColor}
          bodyColor={bodyColor}
          coreColor={coreColor}
          colorDelayMs={hopDelayMs}
          animationsEnabled={animationsEnabled}
        />

        {/* Directional flowing water droplets when solved */}
        {streamPaths.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill="none"
            stroke="rgba(255, 255, 255, 0.9)"
            strokeWidth="6.5"
            className="animate-water-stream"
            style={{ animationDelay: `${hopDelayMs}ms` }}
          />
        ))}

        {/* Subtle end-cap center detail */}
        {type === 'end' && !isSource && !isGhostHint && (
          <circle
            cx="50"
            cy="50"
            r="7"
            fill={
              isCompletedVisual
                ? '#ECFEFF'
                : isConnected
                ? '#E0F2FE'
                : '#E2E8F0'
            }
          />
        )}

        {/* Cross junction subtle hub ring */}
        {type === 'cross' && !isSource && !isGhostHint && (
          <circle
            cx="50"
            cy="50"
            r="9"
            fill="none"
            stroke={
              isCompletedVisual
                ? '#065F46'
                : isConnected
                ? '#075985'
                : '#475569'
            }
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

      {/* Fixed Source Valve Marker + expanding pressure ripple on solve */}
      {isSource && !isGhostHint && (
        <g>
          {showFlowAnimation && animationsEnabled && (
            <circle
              cx="50"
              cy="50"
              r="24"
              fill="none"
              stroke="#22D3EE"
              strokeWidth="4"
              className="animate-source-ripple"
            />
          )}
          <circle
            cx="50"
            cy="50"
            r="21"
            fill="#FFFFFF"
            stroke={isCompletedVisual ? '#0D9488' : '#0284C7'}
            strokeWidth="4"
          />
          <circle
            cx="50"
            cy="50"
            r="11"
            fill={isCompletedVisual ? '#06B6D4' : '#0EA5E9'}
          />
          <circle cx="50" cy="50" r="4" fill="#FFFFFF" />
        </g>
      )}
    </svg>
  );
};
