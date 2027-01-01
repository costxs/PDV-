import React, { useEffect, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { SubscriptionSettings } from '../components/Subscription';
import { Field, Modal, Notice, Tabs } from '../components/ui';
import { api, useLoad } from '../lib/api';
import { useAlertStore } from '../store/useAlertStore';
import { useSettingsStore, type PrinterConfig } from '../store/useSettingsStore';
import { cleanCnpj, formatCnpj, isValidCnpj } from '../utils/cnpj';
import { generateKitchenHTML, generatePosBillDataHTML } from '../utils/printer';
import { UsersManagerView } from './UsersManagerView';

/** `onClose` só vem quando a tela abre fora do PDV (cozinha), que não tem o menu do topo. */
export const SettingsView = ({ onClose, initialTab = 'printers' }: { onClose?: () => void; initialTab?: string }) => {
    const role = JSON.parse(localStorage.getItem('pdv_user') || '{}').role;
    const manager = role === 'ADMIN' || role === 'MANAGER';
    const tabs = [
        { id: 'printers', label: 'Impressoras', view: <PrintersSettings /> },
        { id: 'print_options', label: 'Dados da impressão', view: <PrintOptionsSettings /> },
        ...(manager ? [
            { id: 'users', label: 'Equipe', view: <UsersManagerView /> },
            { id: 'access', label: 'O que cada cargo faz', view: <AccessSettings /> },
            { id: 'shifts', label: 'Jornadas', view: <ShiftsSettings /> },
            { id: 'payments', label: 'Formas de pagamento', view: <PaymentsSettings /> },
            { id: 'subscription', label: 'Assinatura', view: <SubscriptionSettings /> },
        ] : []),
    ];
    const [active, setActive] = useState(initialTab);
    const tab = tabs.find((t) => t.id === active) ?? tabs[0];

    return (
        <div className="sv-settings" style={onClose ? { height: '100vh' } : undefined}>
            <nav aria-label="Ajustes">
                <h2>Ajustes</h2>
                {tabs.map((t) => <button key={t.id} type="button" aria-current={t.id === tab.id ? 'page' : undefined} onClick={() => setActive(t.id)}>{t.label}</button>)}
                {onClose && <button type="button" style={{ marginTop: 20 }} onClick={onClose}>Voltar</button>}
            </nav>
            <div className="sv-page">
                <div className="sv-head"><h1>{tab.label}</h1></div>
                {tab.view}
            </div>
        </div>
    );
};

// --- PRINT OPTIONS SETTINGS ---
const PREVIEW_ORDER = {
    tableNum: 7,
    waiterName: 'Ana',
    paperSize: '80mm' as const,
    items: [
        { name: 'X-Salada', quantity: 2, price: 18 },
        { name: 'Suco de cupuaçu', quantity: 1, price: 9.5, observation: 'Sem gelo' },
        { name: 'Porção de batata', quantity: 1, price: 22 },
    ],
};

const PrintOptionsSettings = () => {
    const { printOptions, updatePrintOptions } = useSettingsStore();
    const { showAlert } = useAlertStore();

    const [formName, setFormName] = useState(printOptions?.restaurantName ?? '');
    const [formCnpj, setFormCnpj] = useState(formatCnpj(printOptions?.cnpj ?? ''));
    const [formFooter, setFormFooter] = useState(printOptions?.footerMessage ?? '');

    const [formTop, setFormTop] = useState(printOptions?.topSpace ?? 0);

    const cnpjComplete = cleanCnpj(formCnpj).length === 14;
    const cnpjOk = !formCnpj || isValidCnpj(formCnpj);
    const cnpjError = !cnpjOk && cnpjComplete ? 'CNPJ inválido. Confira os números.' : '';

    const [shown, setShown] = useState<'bill' | 'kitchen'>('bill');
    const texts = { restaurantName: formName, cnpj: cnpjOk ? cleanCnpj(formCnpj) : '', footerMessage: formFooter, topSpace: formTop };
    const preview = shown === 'bill' ? generatePosBillDataHTML(PREVIEW_ORDER, texts) : generateKitchenHTML({ ...PREVIEW_ORDER, openedAt: new Date() }, texts);

    const handleSave = () => {
        if (!cnpjOk) {
            showAlert(cnpjComplete ? 'CNPJ inválido. Confira os números.' : 'O CNPJ está incompleto. Digite os 14 caracteres ou deixe o campo vazio.');
            return;
        }
        updatePrintOptions({ restaurantName: formName, cnpj: cleanCnpj(formCnpj), footerMessage: formFooter, topSpace: formTop });
        toast.success('Dados da impressão salvos.');
    };

    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, alignItems: 'flex-start' }}>
            <div className="sv-card sv-form" style={{ flex: '1 1 380px', maxWidth: 560 }}>
                <h2>Dados da empresa na impressão</h2>
                <Field label="Nome do estabelecimento" help="Sai na comanda da cozinha e na conta. Deixe vazio para não imprimir.">
                    <input className="sv-input" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Ex.: Sabores Salinas" />
                </Field>
                <Field label="CNPJ da empresa" help="Sai na conta, abaixo do nome. Deixe vazio para não imprimir." error={cnpjError}>
                    <input className="sv-input" value={formCnpj} maxLength={18} autoComplete="off" onChange={(e) => setFormCnpj(formatCnpj(e.target.value))} placeholder="00.000.000/0000-00" aria-invalid={!!cnpjError} />
                </Field>
                <Field label="Mensagem no fim da conta">
                    <input className="sv-input" value={formFooter} onChange={(e) => setFormFooter(e.target.value)} placeholder="Ex.: Obrigado pela preferência!" />
                </Field>
                <Field label="Espaço no topo do papel" help="Aumente só se a impressora cortar o começo da comanda.">
                    <select className="sv-input" value={formTop} onChange={(e) => setFormTop(Number(e.target.value))}>
                        <option value={0}>Mínimo, economiza papel</option>
                        <option value={5}>Mais 5 mm</option>
                        <option value={10}>Mais 10 mm</option>
                    </select>
                </Field>
                <button type="button" className="sv-btn big" onClick={handleSave}>Salvar</button>
            </div>
            <div className="sv-card" style={{ backgroundColor: '#C9D8C3', borderColor: '#C9D8C3' }}>
                <Tabs label="Prévia" value={shown} onChange={setShown} options={[{ id: 'bill', label: 'Conta' }, { id: 'kitchen', label: 'Comanda da cozinha' }]} />
                <iframe title={shown === 'bill' ? 'Prévia da conta' : 'Prévia da comanda da cozinha'} srcDoc={preview} sandbox="" style={{ display: 'block', width: 274, height: 600, marginTop: 16, border: 'none', backgroundColor: 'white' }} />
            </div>
        </div>
    );
};

const LeafMark = () => <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M21 3C10 2 3 6 3 14c0 5 4 7 8 7C18 21 21 13 21 3Z" fill="#557550" /></svg>;

// Espelha as regras do servidor (POLICY em backend-py/app/security.py).
const ACCESS: [string, ...boolean[]][] = [
    ['Lançar pedidos nas mesas', true, true, true, false],
    ['Transferir e juntar mesas', true, true, true, false],
    ['Fechar mesa e receber', true, true, true, false],
    ['Dar desconto', true, true, false, false],
    ['Abrir e fechar o caixa', true, true, false, false],
    ['Sangria e suprimento', true, true, false, false],
    ['Ver vendas e gorjetas', true, true, false, false],
    ['Monitor da cozinha', true, false, false, true],
    ['Produtos, relatórios e financeiro', true, false, false, false],
    ['Equipe e ajustes', true, false, false, false],
];

const AccessSettings = () => (
    <div className="sv-card flush">
        <table className="sv-table">
            <thead><tr><th>O que faz</th>{['Administrador e gerente', 'Caixa', 'Garçom', 'Cozinha'].map((r) => <th key={r} style={{ textAlign: 'center' }}>{r}</th>)}</tr></thead>
            <tbody>
                {ACCESS.map(([label, ...can]) => (
                    <tr key={label}><td>{label}</td>{can.map((yes, i) => <td key={i} style={{ textAlign: 'center' }}>{yes ? <span role="img" aria-label="Sim" style={{ display: 'inline-block', verticalAlign: 'middle' }}><LeafMark /></span> : <span className="sv-muted">Não</span>}</td>)}</tr>
                ))}
            </tbody>
        </table>
    </div>
);

const ShiftsSettings = () => {
    const { data: shifts, error, reload } = useLoad<any[]>(() => api('/shifts'));
    const [editing, setEditing] = useState<any>(null); // {} = nova
    const { showConfirm } = useAlertStore();

    const remove = (shift: any) => showConfirm('Ela some dos filtros de vendas e gorjetas. As vendas não mudam.', async () => {
        try { await api(`/shifts/${shift.id}`, 'DELETE'); reload(); } catch (e) { toast.error((e as Error).message); }
    }, `Excluir a jornada ${shift.name}?`);

    return (
        <div style={{ maxWidth: 760 }}>
            <div className="sv-head">
                <p>Turnos da casa, para filtrar vendas e gorjetas por horário.</p>
                <button type="button" className="sv-btn" onClick={() => setEditing({})}>Nova jornada</button>
            </div>
            <div className="sv-card flush">
                {!shifts ? <Notice error={error} onRetry={reload}>Carregando as jornadas...</Notice> : shifts.length === 0 ? <Notice>Nenhuma jornada. Crie, por exemplo, Almoço e Jantar.</Notice> : (
                    <table className="sv-table">
                        <thead><tr><th>Jornada</th><th>Início</th><th>Fim</th><th /></tr></thead>
                        <tbody>
                            {shifts.map((s) => (
                                <tr key={s.id}>
                                    <td><strong>{s.name}</strong></td><td>{s.startTime}</td><td>{s.endTime}</td>
                                    <td className="num">
                                        <button type="button" className="sv-icon" aria-label={`Editar ${s.name}`} title="Editar" onClick={() => setEditing(s)}><Pencil size={18} /></button>
                                        <button type="button" className="sv-icon danger" aria-label={`Excluir ${s.name}`} title="Excluir" onClick={() => remove(s)}><Trash2 size={18} /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {editing && <ShiftForm shift={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
        </div>
    );
};

const ShiftForm = ({ shift, onClose, onSaved }: { shift: any; onClose: () => void; onSaved: () => void }) => {
    const [form, setForm] = useState({ name: shift.name || '', startTime: shift.startTime || '11:00', endTime: shift.endTime || '15:00' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api(shift.id ? `/shifts/${shift.id}` : '/shifts', shift.id ? 'PUT' : 'POST', { ...form, name: form.name.trim() });
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };
    return (
        <Modal title={shift.id ? 'Editar jornada' : 'Nova jornada'} onClose={onClose} width={440}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Nome" error={error}><input autoFocus required maxLength={60} className="sv-input" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(''); }} placeholder="Ex.: Jantar" /></Field>
                <div className="two">
                    <Field label="Início"><input type="time" required className="sv-input" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></Field>
                    <Field label="Fim"><input type="time" required className="sv-input" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></Field>
                </div>
                {form.endTime < form.startTime && <p className="sv-muted">Passa da meia-noite: termina às {form.endTime} do dia seguinte.</p>}
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Salvando...' : 'Salvar jornada'}</button>
            </form>
        </Modal>
    );
};

const PrintersSettings = () => {
    const { printers, removePrinter } = useSettingsStore();
    const [editing, setEditing] = useState<Partial<PrinterConfig> | null>(null);
    const { showConfirm } = useAlertStore();

    return (
        <div style={{ maxWidth: 860 }}>
            <div className="sv-head">
                <p>Impressoras térmicas ligadas a este computador.</p>
                <button type="button" className="sv-btn" onClick={() => setEditing({})}>Nova impressora</button>
            </div>
            <div className="sv-card flush">
                {printers.length === 0 ? <Notice>Nenhuma impressora configurada. Instale a impressora no Windows e adicione aqui.</Notice> : (
                    <table className="sv-table">
                        <thead><tr><th>Impressora</th><th>Bobina</th><th>Imprime</th><th /></tr></thead>
                        <tbody>
                            {printers.map((p) => (
                                <tr key={p.id}>
                                    <td><strong>{p.printerName || p.name}</strong></td>
                                    <td>{p.paperSize === '80mm' ? '80 mm' : '58 mm'}</td>
                                    <td>{p.tableControl ? 'Comandas, contas e fechamento' : 'Só o fechamento do caixa'}</td>
                                    <td className="num">
                                        <button type="button" className="sv-icon" aria-label={`Editar ${p.printerName}`} title="Editar" onClick={() => setEditing(p)}><Pencil size={18} /></button>
                                        <button type="button" className="sv-icon danger" aria-label={`Remover ${p.printerName}`} title="Remover" onClick={() => showConfirm('Ela deixa de imprimir pelo Sálvia. No Windows nada muda.', () => removePrinter(p.id), `Remover ${p.printerName || p.name}?`)}><Trash2 size={18} /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {editing && <PrinterForm printer={editing} onClose={() => setEditing(null)} />}
        </div>
    );
};

const PrinterForm = ({ printer, onClose }: { printer: Partial<PrinterConfig>; onClose: () => void }) => {
    const { addPrinter, updatePrinter } = useSettingsStore();
    const [found, setFound] = useState<string[] | null>(null);
    const [name, setName] = useState(printer.printerName || '');
    const [paperSize, setPaperSize] = useState<'58mm' | '80mm'>(printer.paperSize || '58mm');
    const [tableControl, setTableControl] = useState(printer.tableControl ?? true);

    const search = async () => {
        setFound(null);
        try {
            const list = await (window as any).electronAPI?.getPrinters();
            setFound(Array.isArray(list) ? list.map((p: any) => p.name) : []);
        } catch {
            setFound([]);
        }
    };
    useEffect(() => { search(); }, []);

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        const data: PrinterConfig = { id: printer.id ?? Date.now(), name, printerName: name, interface: printer.interface || 'Driver Sistema Operativo', kitchens: printer.kitchens || [], tableControl, paperSize };
        if (printer.id) updatePrinter(data); else addPrinter(data);
        toast.success('Impressora salva.');
        onClose();
    };
    // A impressora salva pode estar desligada agora: continua na lista.
    const options = [...new Set([...(name ? [name] : []), ...(found ?? [])])];

    return (
        <Modal title={printer.id ? 'Editar impressora' : 'Nova impressora'} onClose={onClose} width={480}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Impressora instalada no Windows" help={found === null ? 'Procurando...' : found.length === 0 ? 'Nenhuma encontrada. Confira se ela está ligada e instalada, e se você está no programa do computador.' : undefined}>
                    <select required className="sv-input" value={name} onChange={(e) => setName(e.target.value)}>
                        <option value="">Escolha a impressora</option>
                        {options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                </Field>
                <button type="button" className="sv-btn plain" onClick={search}>Procurar de novo</button>
                <div className="sv-field">
                    <span>Largura da bobina</span>
                    <Tabs label="Largura da bobina" value={paperSize} onChange={setPaperSize} options={[{ id: '58mm', label: '58 mm' }, { id: '80mm', label: '80 mm' }]} />
                </div>
                <label className="sv-check"><input type="checkbox" checked={tableControl} onChange={(e) => setTableControl(e.target.checked)} /><span>Imprimir comandas e contas das mesas<small>Desligado, ela só imprime o fechamento do caixa.</small></span></label>
                <button type="submit" className="sv-btn big wide" disabled={!name}>Salvar impressora</button>
            </form>
        </Modal>
    );
};

const KINDS: Record<string, string> = { CASH: 'Dinheiro', PIX: 'Pix', CARD: 'Cartão', OTHER: 'Cartão' };

const PaymentsSettings = () => {
    const { data: methods, error, reload } = useLoad<any[]>(() => api('/payments'));
    const [adding, setAdding] = useState(false);
    const { showConfirm } = useAlertStore();
    const run = async (path: string, method: string, body?: unknown) => {
        try { await api(path, method, body); reload(); } catch (e) { toast.error((e as Error).message); }
    };

    return (
        <div style={{ maxWidth: 820 }}>
            <div className="sv-head">
                <p>Aparecem ao fechar a mesa. Dinheiro, Pix e Cartão já vêm prontos; crie as suas para separar, por exemplo, crédito e débito.</p>
                <button type="button" className="sv-btn" onClick={() => setAdding(true)}>Nova forma</button>
            </div>
            <div className="sv-card flush">
                {!methods ? <Notice error={error} onRetry={reload}>Carregando...</Notice> : methods.length === 0 ? <Notice>Usando as três formas básicas: Dinheiro, Pix e Cartão.</Notice> : (
                    <table className="sv-table">
                        <thead><tr><th>Nome</th><th>Conta no caixa como</th><th>Situação</th><th /></tr></thead>
                        <tbody>
                            {methods.map((m) => (
                                <tr key={m.id}>
                                    <td><strong>{m.name}</strong></td>
                                    <td>{KINDS[m.type]}</td>
                                    <td><label className="sv-check" style={{ alignItems: 'center' }}><input type="checkbox" checked={m.active} onChange={() => run(`/payments/${m.id}`, 'PUT', { active: !m.active })} />{m.active ? 'Em uso' : 'Desligada'}</label></td>
                                    <td className="num"><button type="button" className="sv-icon danger" aria-label={`Excluir ${m.name}`} title="Excluir" onClick={() => showConfirm('As vendas já feitas não mudam.', () => run(`/payments/${m.id}`, 'DELETE'), `Excluir ${m.name}?`)}><Trash2 size={18} /></button></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {adding && <PaymentForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
        </div>
    );
};

const PaymentForm = ({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) => {
    const [name, setName] = useState('');
    const [type, setType] = useState('CARD');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const save = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            await api('/payments', 'POST', { name: name.trim(), type, active: true });
            onSaved();
        } catch (err) {
            setError((err as Error).message);
            setSaving(false);
        }
    };
    return (
        <Modal title="Nova forma de pagamento" onClose={onClose} width={460}>
            <form className="sv-form" onSubmit={save}>
                <Field label="Nome" error={error}><input autoFocus required maxLength={60} className="sv-input" value={name} onChange={(e) => { setName(e.target.value); setError(''); }} placeholder="Ex.: Cartão de débito" /></Field>
                <div className="sv-field">
                    <span>No fechamento do caixa, conta como</span>
                    <Tabs label="Conta como" value={type} onChange={setType} options={[{ id: 'CARD', label: 'Cartão' }, { id: 'PIX', label: 'Pix' }, { id: 'CASH', label: 'Dinheiro' }]} />
                    <small>Vale-refeição conta como cartão.</small>
                </div>
                <button type="submit" className="sv-btn big wide" disabled={saving}>{saving ? 'Salvando...' : 'Salvar'}</button>
            </form>
        </Modal>
    );
};
