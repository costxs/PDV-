import { SalviaLogo, SalviaSymbol } from './SalviaLogo';

/** Painel da marca na tela de login. Tudo em SVG: funciona offline no caixa. */
export const SCENE_CSS = `
.sv-scene { position: relative; flex: 1.15; display: flex; flex-direction: column; justify-content: space-between;
  box-sizing: border-box; padding: 56px; overflow: hidden; background: #5B2A86; color: #FFFFFF; border-radius: 0 0 160px 0; }
@media (max-width: 980px) { .sv-scene { display: none; } }
`;

export default function RestaurantScene() {
  return (
    <aside className="sv-scene">
      <SalviaSymbol height={980} onDark style={{ position: 'absolute', right: -190, top: -150, opacity: 0.16 }} />
      <div style={{ position: 'relative' }}><SalviaLogo height={84} onDark /></div>
      <div style={{ position: 'relative' }}>
        <h1 style={{ margin: '0 0 14px', fontSize: 64, lineHeight: 1 }}>Bom serviço<br />começa aqui.</h1>
        <p style={{ margin: 0, fontSize: 19, lineHeight: 1.4, color: '#EBDFF7' }}>Do salão à cozinha, no tempo certo.</p>
      </div>
    </aside>
  );
}
