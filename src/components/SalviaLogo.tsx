import { ACCENT_LEAF, LEAF_BOTTOM, LEAF_TOP, VEIN_BOTTOM, VEIN_TOP, WORDMARK } from '../utils/brandPaths';

interface MarkColors { top: string; bottom: string; vein: string }
const LIGHT: MarkColors = { top: '#5B2A86', bottom: '#557550', vein: '#FFFFFF' };
const DARK: MarkColors = { top: '#E6DAF4', bottom: '#A9C49F', vein: '#5B2A86' };

const Mark = ({ colors }: { colors: MarkColors }) => (
  <g transform="translate(-14 0)">
    <path d={LEAF_TOP} fill={colors.top} />
    <path d={LEAF_BOTTOM} fill={colors.bottom} />
    <g fill="none" stroke={colors.vein} strokeWidth={4} strokeLinecap="round"><path d={VEIN_TOP} /><path d={VEIN_BOTTOM} /></g>
  </g>
);

/** Símbolo: duas folhas que formam um S. `onDark` para fundos roxos. */
export const SalviaSymbol = ({ height = 48, onDark = false, style }: { height?: number; onDark?: boolean; style?: React.CSSProperties }) => (
  <svg viewBox="0 0 72 100" width={height * 0.72} height={height} style={style} aria-hidden="true"><Mark colors={onDark ? DARK : LIGHT} /></svg>
);

/** Logo completo: símbolo e nome. */
export const SalviaLogo = ({ height = 44, onDark = false }: { height?: number; onDark?: boolean }) => (
  <svg viewBox="0 0 330 100" width={height * 3.3} height={height} role="img" aria-label="Sálvia" style={{ display: 'block' }}>
    <Mark colors={onDark ? DARK : LIGHT} />
    <g transform="translate(88 78) scale(.0992)">
      <path d={WORDMARK} fill={onDark ? '#FFFFFF' : '#2A1440'} />
      <path d={ACCENT_LEAF} fill={onDark ? DARK.bottom : LIGHT.bottom} />
    </g>
  </svg>
);
