'use client';

export const GLASSES_PARTS = [
  'ARO_DIREITO',
  'ARO_ESQUERDO',
  'PONTE',
  'PLAQUETA_DIREITA',
  'PLAQUETA_ESQUERDA',
  'DOBRADICA_DIREITA',
  'DOBRADICA_ESQUERDA',
  'HASTE_DIREITA',
  'HASTE_ESQUERDA',
] as const;

export type GlassesPart = (typeof GLASSES_PARTS)[number];

export const GLASSES_PART_LABELS: Record<GlassesPart, string> = {
  ARO_DIREITO: 'Aro direito',
  ARO_ESQUERDO: 'Aro esquerdo',
  PONTE: 'Ponte',
  PLAQUETA_DIREITA: 'Plaqueta direita',
  PLAQUETA_ESQUERDA: 'Plaqueta esquerda',
  DOBRADICA_DIREITA: 'Dobradiça direita',
  DOBRADICA_ESQUERDA: 'Dobradiça esquerda',
  HASTE_DIREITA: 'Haste direita',
  HASTE_ESQUERDA: 'Haste esquerda',
};

const LINE = '#7dd3fc';
const LINE_DIM = 'rgba(125, 211, 252, 0.45)';
const SELECTED = '#f87171';
const HOVER = '#fde68a';

function partStyle(part: GlassesPart, hovered: GlassesPart | null, selected: string | null | undefined) {
  const isSelected = selected === part;
  const isHovered = hovered === part;
  return {
    stroke: isSelected ? SELECTED : isHovered ? HOVER : LINE,
    fill: isSelected ? 'rgba(248, 113, 113, 0.35)' : isHovered ? 'rgba(253, 230, 138, 0.25)' : 'rgba(125, 211, 252, 0.12)',
    strokeWidth: isSelected ? 3 : 2,
    cursor: 'pointer',
    transition: 'fill 0.12s ease, stroke 0.12s ease',
  };
}

export function GlassesBlueprint({
  value,
  onChange,
  readOnly,
  hovered,
  onHover,
}: {
  value: string | null | undefined;
  onChange?: (part: GlassesPart) => void;
  readOnly?: boolean;
  hovered?: GlassesPart | null;
  onHover?: (part: GlassesPart | null) => void;
}) {
  function click(part: GlassesPart) {
    if (readOnly || !onChange) return;
    onChange(part);
  }

  function hover(part: GlassesPart | null) {
    if (readOnly) return;
    onHover?.(part);
  }

  const partProps = (part: GlassesPart) => ({
    style: partStyle(part, hovered ?? null, value),
    onClick: () => click(part),
    onMouseEnter: () => hover(part),
    onMouseLeave: () => hover(null),
  });

  return (
    <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
    <svg viewBox="0 0 640 220" style={{ width: '100%', minWidth: 480, height: 'auto', display: 'block' }}>
      <rect x="0" y="0" width="640" height="220" fill="#0a2540" rx="12" />
      <defs>
        <pattern id="blueprint-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(125,211,252,0.08)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x="0" y="0" width="640" height="220" fill="url(#blueprint-grid)" rx="12" />

      <line x1="320" y1="20" x2="320" y2="200" stroke={LINE_DIM} strokeDasharray="4 5" strokeWidth="1" />
      <text x="320" y="16" textAnchor="middle" fill={LINE_DIM} fontSize="9" fontFamily="monospace">
        VISTA SUPERIOR
      </text>

      {/* Hastes */}
      <rect {...partProps('HASTE_DIREITA')} x="12" y="100" width="86" height="14" rx="6" />
      <rect {...partProps('HASTE_ESQUERDA')} x="542" y="100" width="86" height="14" rx="6" />

      {/* Dobradiças */}
      <circle {...partProps('DOBRADICA_DIREITA')} cx="102" cy="107" r="13" />
      <circle {...partProps('DOBRADICA_ESQUERDA')} cx="538" cy="107" r="13" />

      {/* Aros */}
      <ellipse
        {...partProps('ARO_DIREITO')}
        cx="176"
        cy="110"
        rx="76"
        ry="48"
        style={{ ...partStyle('ARO_DIREITO', hovered ?? null, value), pointerEvents: readOnly ? 'none' : 'stroke' }}
      />
      <ellipse
        {...partProps('ARO_ESQUERDO')}
        cx="464"
        cy="110"
        rx="76"
        ry="48"
        style={{ ...partStyle('ARO_ESQUERDO', hovered ?? null, value), pointerEvents: readOnly ? 'none' : 'stroke' }}
      />

      {/* Ponte */}
      <rect {...partProps('PONTE')} x="268" y="94" width="104" height="18" rx="9" />

      {/* Plaquetas */}
      <ellipse {...partProps('PLAQUETA_DIREITA')} cx="248" cy="138" rx="15" ry="10" />
      <ellipse {...partProps('PLAQUETA_ESQUERDA')} cx="392" cy="138" rx="15" ry="10" />

      {/* rótulos fixos discretos */}
      <text x="320" y="200" textAnchor="middle" fill={LINE_DIM} fontSize="8" fontFamily="monospace">
        {value ? GLASSES_PART_LABELS[value as GlassesPart] ?? '' : readOnly ? 'sem ponto marcado' : 'clique na peça com o problema'}
      </text>
    </svg>
    </div>
  );
}
