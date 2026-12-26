import React from 'react';
import { ChefHat, Coffee, CookingPot, Croissant, Pizza, Salad, Soup, Wine, UtensilsCrossed, CakeSlice, Fish, Sandwich } from 'lucide-react';

/**
 * Painel ilustrado da tela de login: um salão à noite, com luminárias, quadro do prato do dia
 * e uma mesa posta. Tudo em SVG, sem fotos externas: funciona offline no caixa.
 */

const FLOATING = [
  { Icon: Pizza, top: '6%', left: '8%', size: 34, rot: -12 },
  { Icon: Coffee, top: '14%', left: '84%', size: 30, rot: 10 },
  { Icon: Croissant, top: '38%', left: '4%', size: 28, rot: 18 },
  { Icon: Wine, top: '46%', left: '90%', size: 30, rot: -8 },
  { Icon: Soup, top: '70%', left: '6%', size: 30, rot: 6 },
  { Icon: Salad, top: '78%', left: '88%', size: 30, rot: -14 },
  { Icon: CakeSlice, top: '24%', left: '46%', size: 24, rot: 12 },
  { Icon: Fish, top: '58%', left: '48%', size: 24, rot: -6 },
  { Icon: Sandwich, top: '90%', left: '30%', size: 26, rot: 8 },
  { Icon: CookingPot, top: '3%', left: '62%', size: 26, rot: -4 },
];

const FEATURES = [
  { Icon: UtensilsCrossed, text: 'Mesas e comandas em tempo real' },
  { Icon: ChefHat, text: 'Pedidos direto na cozinha' },
  { Icon: Wine, text: 'Caixa, bar e relatórios' },
];

export const SCENE_CSS = `
.sv-scene { position: relative; flex: 1.15; display: flex; flex-direction: column; overflow: hidden;
  background: radial-gradient(ellipse at 50% 20%, #5a2d17 0%, #341a0e 45%, #1d0f08 100%); color: #FFF3E0; }
.sv-scene-art { position: relative; flex: 1; min-height: 0; display: flex; align-items: flex-end; justify-content: center; }
.sv-scene-art svg { width: 100%; height: 100%; max-height: 640px; }
.sv-float { position: absolute; color: #FFB74D; opacity: .13; pointer-events: none; }
.sv-glow { animation: sv-flicker 4s ease-in-out infinite; }
.sv-glow.b { animation-delay: 1.3s; } .sv-glow.c { animation-delay: 2.6s; }
.sv-steam { animation: sv-steam 3.2s ease-in-out infinite; opacity: 0; }
.sv-steam.b { animation-delay: 1s; } .sv-steam.c { animation-delay: 2s; }
.sv-flame { transform-origin: 50% 100%; transform-box: fill-box; animation: sv-flame 1.6s ease-in-out infinite; }
@keyframes sv-flicker { 0%,100% { opacity: .85 } 45% { opacity: 1 } 60% { opacity: .7 } }
@keyframes sv-steam { 0% { transform: translateY(12px); opacity: 0 } 30% { opacity: .55 } 100% { transform: translateY(-38px); opacity: 0 } }
@keyframes sv-flame { 0%,100% { transform: scaleY(1) } 50% { transform: scaleY(1.15) skewX(3deg) } }
@media (max-width: 980px) { .sv-scene { display: none; } }
@media (prefers-reduced-motion: reduce) { .sv-glow, .sv-steam, .sv-flame { animation: none; } .sv-steam { opacity: .4 } }
`;

const Lamp = ({ x, len, cls }: { x: number; len: number; cls: string }) => (
  <g>
    <line x1={x} y1={0} x2={x} y2={len} stroke="#2a160c" strokeWidth={2} />
    <circle className={`sv-glow ${cls}`} cx={x} cy={len + 34} r={110} fill="url(#lampGlow)" />
    <path d={`M${x - 28} ${len + 30} L${x - 12} ${len} L${x + 12} ${len} L${x + 28} ${len + 30} Z`} fill="#C77D2E" />
    <path d={`M${x - 28} ${len + 30} L${x + 28} ${len + 30}`} stroke="#8a4f1a" strokeWidth={3} />
    <ellipse cx={x} cy={len + 33} rx={11} ry={6} fill="#FFE0A3" />
  </g>
);

export default function RestaurantScene() {
  return (
    <aside className="sv-scene" aria-hidden="true">
      {FLOATING.map(({ Icon, top, left, size, rot }, i) => (
        <Icon key={i} className="sv-float" size={size} style={{ top, left, transform: `rotate(${rot}deg)` }} />
      ))}

      <div style={{ position: 'relative', padding: '48px 56px 0', zIndex: 1 }}>
        <span style={{ fontSize: 12, letterSpacing: 3, color: '#FFB74D', fontWeight: 700 }}>SALÃO • COZINHA • CAIXA</span>
        <h1 style={{ margin: '10px 0 8px', fontSize: 38, lineHeight: 1.15, fontFamily: "Georgia, 'Times New Roman', serif", fontWeight: 700 }}>
          Do pedido ao prato,<br />no ritmo da sua casa.
        </h1>
        <p style={{ margin: 0, color: '#E8CBA8', fontSize: 15, maxWidth: 440 }}>
          O Savora conecta garçons, cozinha e caixa para o seu restaurante servir melhor.
        </p>
      </div>

      <div className="sv-scene-art">
        <svg viewBox="-200 0 1000 560" preserveAspectRatio="xMidYMax meet">
          <defs>
            <radialGradient id="lampGlow">
              <stop offset="0%" stopColor="#FFC970" stopOpacity={0.55} />
              <stop offset="100%" stopColor="#FFC970" stopOpacity={0} />
            </radialGradient>
            <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9A5B2C" />
              <stop offset="100%" stopColor="#5E3416" />
            </linearGradient>
            <linearGradient id="wine" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B0213A" />
              <stop offset="100%" stopColor="#6B0F22" />
            </linearGradient>
            <pattern id="bricks" width="60" height="30" patternUnits="userSpaceOnUse">
              <rect width="60" height="30" fill="none" />
              <path d="M0 15 H60 M30 0 V15 M0 15 V30 M60 15 V30" stroke="#ffffff" strokeOpacity={0.035} strokeWidth={2} />
            </pattern>
          </defs>

          <rect x={-200} width="1000" height="560" fill="url(#bricks)" />

          <Lamp x={140} len={40} cls="a" />
          <Lamp x={300} len={18} cls="b" />
          <Lamp x={460} len={40} cls="c" />

          {/* Quadro do prato do dia */}
          <g transform="translate(70 150) rotate(-3)">
            <rect x={-8} y={-8} width={196} height={156} rx={6} fill="#8B5A2B" />
            <rect width={180} height={140} rx={3} fill="#263229" />
            <g fill="#F5F1E6" fontFamily="'Segoe Print', 'Bradley Hand', 'Comic Sans MS', cursive">
              <text x={90} y={30} textAnchor="middle" fontSize={17} fontWeight={700}>Prato do dia</text>
              <path d="M40 40 H140" stroke="#F5F1E6" strokeOpacity={0.5} strokeDasharray="4 4" />
              <text x={16} y={66} fontSize={13}>• Picanha na brasa</text>
              <text x={16} y={90} fontSize={13}>• Risoto de funghi</text>
              <text x={16} y={114} fontSize={13}>• Pudim da casa</text>
            </g>
          </g>

          {/* Prateleira com garrafas */}
          <g transform="translate(390 190)">
            <rect x={0} y={92} width={170} height={10} rx={3} fill="#7A4521" />
            {[14, 50, 86, 122].map((x, i) => (
              <g key={x} transform={`translate(${x} 0)`}>
                <rect x={8} y={12 + (i % 2) * 8} width={8} height={22} rx={2} fill={i % 2 ? '#3E5C3A' : '#5B1B24'} />
                <rect x={0} y={32 + (i % 2) * 8} width={24} height={60 - (i % 2) * 8} rx={7} fill={i % 2 ? '#3E5C3A' : '#5B1B24'} />
                <rect x={4} y={52} width={16} height={18} rx={2} fill="#E9D8B8" opacity={0.85} />
              </g>
            ))}
          </g>

          {/* Mesa */}
          <ellipse cx={300} cy={548} rx={520} ry={30} fill="#000" opacity={0.35} />
          <path d="M-220 440 Q300 392 820 440 L820 560 L-220 560 Z" fill="url(#wood)" />
          <path d="M-220 440 Q300 392 820 440" stroke="#B87342" strokeWidth={4} fill="none" />
          <path d="M-160 478 Q300 446 760 478 M-200 522 Q300 490 800 522" stroke="#4A2810" strokeOpacity={0.35} strokeWidth={2} fill="none" />

          {/* Toalha de mesa xadrez */}
          <path d="M150 418 L450 418 L480 470 L120 470 Z" fill="#B3261E" opacity={0.92} />
          <path d="M180 418 L160 470 M240 418 L230 470 M300 418 L300 470 M360 418 L370 470 M420 418 L440 470 M140 436 H460 M128 454 H472"
            stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={5} />

          {/* Vapor do prato */}
          {[275, 300, 325].map((x, i) => (
            <path key={x} className={`sv-steam ${['a', 'b', 'c'][i]}`}
              d={`M${x} 380 q-10 -14 0 -28 q10 -14 0 -28`} stroke="#FFF3E0" strokeWidth={4} strokeLinecap="round" fill="none" />
          ))}

          {/* Prato */}
          <ellipse cx={300} cy={430} rx={98} ry={30} fill="#000" opacity={0.25} />
          <ellipse cx={300} cy={422} rx={96} ry={30} fill="#FAFAF7" />
          <ellipse cx={300} cy={420} rx={68} ry={19} fill="#ECEAE3" />
          {/* Carne */}
          <path d="M262 420 q-6 -22 22 -26 q34 -4 42 14 q6 16 -20 20 q-34 6 -44 -8 Z" fill="#7B3A1D" />
          <path d="M276 404 l30 -4 M272 413 l38 -5 M280 421 l26 -3" stroke="#4A1E0C" strokeWidth={3} strokeLinecap="round" />
          {/* Salada e tomate */}
          <ellipse cx={336} cy={418} rx={16} ry={8} fill="#4C9A2A" transform="rotate(-20 336 418)" />
          <ellipse cx={346} cy={424} rx={13} ry={7} fill="#6CBF3A" transform="rotate(25 346 424)" />
          <circle cx={326} cy={428} r={6} fill="#E53935" />
          <circle cx={254} cy={428} r={5} fill="#FBC02D" />

          {/* Garfo e faca */}
          <g fill="#D9D9D9">
            <rect x={180} y={402} width={6} height={52} rx={3} transform="rotate(-8 183 428)" />
            <path d="M172 388 v18 q0 8 10 8 q10 0 10 -8 v-18 h-3 v16 h-2 v-16 h-3 v16 h-2 v-16 h-3 v16 h-2 v-16 Z" transform="rotate(-8 182 400)" />
            <path d="M414 386 q14 6 10 40 l-4 30 h-6 l-2 -32 Z" transform="rotate(8 418 420)" />
          </g>

          {/* Taça de vinho */}
          <g transform="translate(470 330)">
            <path d="M0 0 Q-4 46 22 52 Q48 46 44 0 Z" fill="#FFFFFF" fillOpacity={0.14} stroke="#FFFFFF" strokeOpacity={0.45} strokeWidth={2} />
            <path d="M2 22 Q4 48 22 50 Q40 48 42 22 Z" fill="url(#wine)" />
            <rect x={20} y={52} width={4} height={44} fill="#FFFFFF" fillOpacity={0.5} />
            <ellipse cx={22} cy={98} rx={18} ry={5} fill="#FFFFFF" fillOpacity={0.45} />
          </g>

          {/* Vela */}
          <g transform="translate(108 360)">
            <ellipse cx={20} cy={60} rx={26} ry={7} fill="#3b2416" />
            <rect x={10} y={14} width={20} height={46} rx={3} fill="#F4E9D2" />
            <circle className="sv-glow a" cx={20} cy={4} r={34} fill="url(#lampGlow)" />
            <path className="sv-flame" d="M20 -10 q8 12 0 22 q-8 -10 0 -22 Z" fill="#FFB300" />
          </g>
        </svg>
      </div>

      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexWrap: 'wrap', gap: 10, padding: '0 56px 40px', marginTop: -8 }}>
        {FEATURES.map(({ Icon, text }) => (
          <span key={text} style={{
            display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999,
            background: 'rgba(255, 243, 224, 0.1)', border: '1px solid rgba(255, 183, 77, 0.35)', fontSize: 13, color: '#FFE7C2',
          }}>
            <Icon size={16} color="#FFB74D" /> {text}
          </span>
        ))}
      </div>
    </aside>
  );
}
