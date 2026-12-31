import React, { useState, useEffect } from 'react';
import { cleanCnpj, formatCnpj, isValidCnpj } from '../utils/cnpj';
import { generatePosBillDataHTML } from '../utils/printer';
import { useSettingsStore, PrinterConfig } from '../store/useSettingsStore';
import { useAlertStore } from '../store/useAlertStore';
import {
    Utensils, Monitor, Printer, FileText, Users, Lock, Clock, CreditCard, Settings, ChevronRight, Plus, X, Save, Trash2, Sliders, Network, PlusCircle, Edit
} from 'lucide-react';
import { UsersManagerView } from './UsersManagerView';
import { API_URL } from '../config';

export const SettingsView = ({ onClose }: { onClose?: () => void }) => {
    const [activeTab, setActiveTab] = useState('printers'); // Default to printers for dev

    const menuItems = [
        { id: 'kitchens', label: 'Cozinhas', icon: <Utensils size={20} /> },
        { id: 'cashiers', label: 'Caixas', icon: <Monitor size={20} /> },
        { id: 'printers', label: 'Impressoras', icon: <Printer size={20} /> },
        { id: 'print_options', label: 'Opções de impressão', icon: <FileText size={20} /> },
        { id: 'users', label: 'Usuários', icon: <Users size={20} /> },
        { id: 'access', label: 'Tipos de acesso', icon: <Lock size={20} /> },
        { id: 'shifts', label: 'Jornadas', icon: <Clock size={20} /> },
        { id: 'payments', label: 'Métodos de pagamento', icon: <CreditCard size={20} /> },
        { id: 'preferences', label: 'Preferências', icon: <Settings size={20} /> },
    ];

    return (
        <div style={{ display: 'flex', height: '100%', backgroundColor: '#F4F1F9', fontFamily: 'Figtree, sans-serif' }}>

            {/* SIDEBAR */}
            <div style={{ width: '280px', backgroundColor: '#2A1440', color: 'white', display: 'flex', flexDirection: 'column' }}>
                <div style={{ padding: '20px', borderBottom: '1px solid rgba(255,255,255,0.14)', fontSize: '18px', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Settings color="#A9C49F" /> CONFIGURAÇÃO
                </div>
                <div style={{ flex: 1, overflowY: 'auto' }}>
                    {menuItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            style={{
                                width: '100%',
                                display: 'flex', alignItems: 'center', gap: '15px',
                                padding: '15px 20px',
                                background: activeTab === item.id ? '#5B2A86' : 'transparent',
                                border: 'none',
                                color: 'white',
                                cursor: 'pointer',
                                textAlign: 'left',
                                borderLeft: activeTab === item.id ? '4px solid white' : '4px solid transparent',
                                transition: 'background 0.2s'
                            }}
                        >
                            {item.icon}
                            <span style={{ fontSize: '14px' }}>{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* CONTENT AREA */}
            <div style={{ flex: 1, padding: '0', overflowY: 'auto', position: 'relative' }}>
                {/* Header do conteúdo */}
                <div style={{ padding: '20px 40px', borderBottom: '1px solid #DDD', backgroundColor: 'white', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h2 style={{ margin: 0, color: '#333' }}>
                        {menuItems.find(i => i.id === activeTab)?.label.toUpperCase()}
                    </h2>
                </div>

                <div style={{ padding: activeTab === 'users' ? '0px' : '40px', height: '100%', boxSizing: 'border-box' }}>
                    {activeTab === 'access' && <AccessTypesSettings />}
                    {activeTab === 'shifts' && <ShiftsSettings />}
                    {activeTab === 'printers' && <PrintersSettings />}
                    {activeTab === 'users' && <UsersManagerView />}
                    {activeTab === 'payments' && <PaymentsSettings />}
                    {activeTab === 'print_options' && <PrintOptionsSettings />}
                    {['kitchens', 'cashiers', 'preferences'].includes(activeTab) && (
                        <div style={{ color: '#888', fontStyle: 'italic', padding: '40px' }}>Configurações de {menuItems.find(i => i.id === activeTab)?.label} em breve...</div>
                    )}
                </div>
            </div>
        </div>
    );
};

// --- SUB-COMPONENTS ---

// --- PRINT OPTIONS SETTINGS ---
const PREVIEW_ORDER = {
    tableNum: 7,
    waiterName: 'Ana',
    paperSize: '80mm' as const,
    items: [
        { name: 'X-Salada', quantity: 2, price: 18 },
        { name: 'Suco de cupuaçu', quantity: 1, price: 9.5 },
        { name: 'Porção de batata', quantity: 1, price: 22 },
    ],
};

const fieldLabel: React.CSSProperties = { display: 'block', fontSize: '14px', color: '#4A3560', marginBottom: '6px', fontWeight: 600 };
const fieldInput: React.CSSProperties = { width: '100%', padding: '13px 14px', border: '1px solid #8D7BA3', borderRadius: '16px 4px 16px 4px', fontSize: '16px', color: '#2A1440', boxSizing: 'border-box' };
const fieldHelp: React.CSSProperties = { fontSize: '13px', color: '#5F5170', margin: '6px 0 0 0' };

const PrintOptionsSettings = () => {
    const { printOptions, updatePrintOptions } = useSettingsStore();
    const { showAlert } = useAlertStore();

    const [formName, setFormName] = useState(printOptions?.restaurantName ?? '');
    const [formCnpj, setFormCnpj] = useState(formatCnpj(printOptions?.cnpj ?? ''));
    const [formFooter, setFormFooter] = useState(printOptions?.footerMessage ?? '');

    const cnpjComplete = cleanCnpj(formCnpj).length === 14;
    const cnpjOk = !formCnpj || isValidCnpj(formCnpj);
    const cnpjError = !cnpjOk && cnpjComplete ? 'CNPJ inválido. Confira os números.' : '';

    const preview = generatePosBillDataHTML(PREVIEW_ORDER, {
        restaurantName: formName,
        cnpj: cnpjOk ? cleanCnpj(formCnpj) : '',
        footerMessage: formFooter,
    });

    const handleSave = () => {
        if (!cnpjOk) {
            showAlert(cnpjComplete ? 'CNPJ inválido. Confira os números.' : 'O CNPJ está incompleto. Digite os 14 caracteres ou deixe o campo vazio.');
            return;
        }
        updatePrintOptions({ restaurantName: formName, cnpj: cleanCnpj(formCnpj), footerMessage: formFooter });
        showAlert('Opções de impressão salvas com sucesso!');
    };

    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 380px', maxWidth: '560px', backgroundColor: 'white', borderRadius: '28px 4px 28px 4px', border: '1px solid #DDD3E8', padding: '28px', boxSizing: 'border-box' }}>
                <h3 style={{ margin: '0 0 22px 0', color: '#2A1440', fontSize: '24px' }}>Dados da empresa na impressão</h3>

                <div style={{ marginBottom: '20px' }}>
                    <label htmlFor="print-name" style={fieldLabel}>Nome do estabelecimento</label>
                    <input id="print-name" type="text" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Ex: Sabores Salinas" style={fieldInput} />
                    <p style={fieldHelp}>Sai na comanda da cozinha e na conta. Deixe vazio para não imprimir.</p>
                </div>

                <div style={{ marginBottom: '20px' }}>
                    <label htmlFor="print-cnpj" style={fieldLabel}>CNPJ da empresa</label>
                    <input
                        id="print-cnpj" type="text" value={formCnpj} maxLength={18} autoComplete="off"
                        onChange={(e) => setFormCnpj(formatCnpj(e.target.value))}
                        placeholder="00.000.000/0000-00"
                        aria-invalid={!!cnpjError} aria-describedby="print-cnpj-help"
                        style={{ ...fieldInput, borderColor: cnpjError ? '#C62828' : '#8D7BA3' }}
                    />
                    <p id="print-cnpj-help" style={{ ...fieldHelp, color: cnpjError ? '#C62828' : '#5F5170' }}>
                        {cnpjError || 'Sai na conta, abaixo do nome. Deixe vazio para não imprimir.'}
                    </p>
                </div>

                <div style={{ marginBottom: '26px' }}>
                    <label htmlFor="print-footer" style={fieldLabel}>Mensagem de rodapé</label>
                    <input id="print-footer" type="text" value={formFooter} onChange={(e) => setFormFooter(e.target.value)} placeholder="Ex: Obrigado pela preferência!" style={fieldInput} />
                    <p style={fieldHelp}>Sai no final da conta.</p>
                </div>

                <button onClick={handleSave} style={{ height: '50px', padding: '0 28px', backgroundColor: '#5B2A86', color: 'white', border: 'none', borderRadius: '20px 4px 20px 4px', fontWeight: 'bold', fontSize: '16px', cursor: 'pointer' }}>
                    Salvar
                </button>
            </div>

            <div style={{ flex: '0 0 auto', backgroundColor: '#C9D8C3', borderRadius: '28px 4px 28px 4px', padding: '24px 28px' }}>
                <div style={{ fontWeight: 600, fontSize: '15px', color: '#2A1440', marginBottom: '14px' }}>Prévia da conta</div>
                <iframe title="Prévia da conta impressa" srcDoc={preview} sandbox="" style={{ display: 'block', width: '274px', height: '600px', border: 'none', backgroundColor: 'white' }} />
            </div>
        </div>
    );
};

const AccessTypesSettings = () => {
    const roles = [
        { name: 'Administrador', desc: 'Acesso total ao sistema', color: '#FF5252' },
        { name: 'Caixa', desc: 'Vendas, sangria e fechamento', color: '#2196F3' },
        { name: 'Garçom', desc: 'Apenas pedidos e mesas', color: '#4CAF50' },
    ];

    return (
        <div style={{ display: 'grid', gap: '15px' }}>
            {roles.map(role => (
                <div key={role.name} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                        <div style={{ fontWeight: 'bold', fontSize: '16px', color: '#333' }}>{role.name}</div>
                        <div style={{ color: '#888', fontSize: '13px' }}>{role.desc}</div>
                    </div>
                    <span style={{ backgroundColor: role.color, color: 'white', padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}>ATIVO</span>
                </div>
            ))}
        </div>
    );
};

const ShiftsSettings = () => {
    const [shifts, setShifts] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const { showAlert, showConfirm } = useAlertStore();

    // Form state
    const [formName, setFormName] = useState('');
    const [formStart, setFormStart] = useState('06:00');
    const [formEnd, setFormEnd] = useState('18:00');

    const fetchShifts = async () => {
        try {
            setLoading(true);
            const userStr = localStorage.getItem('pdv_user');
            const rid = userStr ? JSON.parse(userStr).restaurantId : '';
            const res = await fetch(`${API_URL}/shifts${rid ? `?rid=${rid}` : ''}`);
            const data = await res.json();
            setShifts(data);
        } catch (error) {
            console.error("Erro ao carregar jornadas", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchShifts();
    }, []);

    const handleSave = async () => {
        const userStr = localStorage.getItem('pdv_user');
        const restaurantId = userStr ? JSON.parse(userStr).restaurantId : null;

        const payload = { name: formName, startTime: formStart, endTime: formEnd, restaurantId };
        
        try {
            if (editingId) {
                await fetch(`${API_URL}/shifts/${editingId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            } else {
                await fetch(`${API_URL}/shifts`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
            }
            fetchShifts();
            setIsDrawerOpen(false);
        } catch (error) {
            console.error(error);
        }
    };

    const handleDelete = async (id: number) => {
        showConfirm('Deseja realmente excluir esta jornada?', async () => {
            try {
                await fetch(`${API_URL}/shifts/${id}`, { method: 'DELETE' });
                fetchShifts();
            } catch (error) {
                console.error(error);
            }
        });
    };

    return (
        <div style={{ position: 'relative', height: '100%' }}>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px', marginTop: '-60px' }}>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setFormName('');
                        setFormStart('06:00');
                        setFormEnd('18:00');
                        setIsDrawerOpen(true);
                    }}
                    style={{
                        backgroundColor: '#5B2A86', color: 'white', border: 'none', padding: '10px 15px',
                        borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px',
                        fontSize: '13px', fontWeight: 'bold'
                    }}
                >
                    <Plus size={16} /> Nova Jornada
                </button>
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>Carregando jornadas...</div>
            ) : (
                <div style={{ display: 'grid', gap: '15px' }}>
                    {shifts.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px', backgroundColor: 'white', borderRadius: '8px', color: '#999' }}>
                            Nenhuma jornada cadastrada.
                        </div>
                    ) : shifts.map(shift => (
                        <div key={shift.id} style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px', boxShadow: '0 2px 5px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div>
                                <div style={{ fontWeight: 'bold', fontSize: '16px', color: '#333' }}>{shift.name}</div>
                                <div style={{ color: '#888', fontSize: '13px' }}><Clock size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />{shift.startTime} - {shift.endTime}</div>
                            </div>
                            <div style={{ display: 'flex', gap: '10px' }}>
                                <button
                                    onClick={() => {
                                        setEditingId(shift.id);
                                        setFormName(shift.name);
                                        setFormStart(shift.startTime);
                                        setFormEnd(shift.endTime);
                                        setIsDrawerOpen(true);
                                    }}
                                    style={{ border: '1px solid #DDD', background: 'white', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                                >
                                    Editar
                                </button>
                                <button
                                    onClick={() => handleDelete(shift.id)}
                                    style={{ border: '1px solid #FFEBEE', background: '#FFF', color: '#FF5252', padding: '5px 10px', borderRadius: '4px', cursor: 'pointer', fontSize: '12px' }}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {isDrawerOpen && (
                <>
                    <div onClick={() => setIsDrawerOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 99 }} />
                    <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: '400px', backgroundColor: '#F5F5F5', boxShadow: '-5px 0 15px rgba(0,0,0,0.1)', zIndex: 100, display: 'flex', flexDirection: 'column' }}>
                        <div style={{ backgroundColor: '#5B2A86', color: 'white', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold' }}>{editingId ? 'EDITAR JORNADA' : 'NOVA JORNADA'}</h3>
                            <button onClick={() => setIsDrawerOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}><X size={20} /></button>
                        </div>
                        <div style={{ padding: '20px', flex: 1, overflowY: 'auto' }}>
                            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px' }}>
                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px', fontWeight: 'bold' }}>NOME DA JORNADA *</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: Almoço, Jantar, Madrugada"
                                        value={formName}
                                        onChange={(e) => setFormName(e.target.value)}
                                        style={{ width: '100%', padding: '10px', border: '1px solid #DDD', borderRadius: '4px', outline: 'none', boxSizing: 'border-box' }}
                                    />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px', fontWeight: 'bold' }}>INÍCIO *</label>
                                        <input
                                            type="time"
                                            value={formStart}
                                            onChange={(e) => setFormStart(e.target.value)}
                                            style={{ width: '100%', padding: '10px', border: '1px solid #DDD', borderRadius: '4px', outline: 'none', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px', fontWeight: 'bold' }}>FIM *</label>
                                        <input
                                            type="time"
                                            value={formEnd}
                                            onChange={(e) => setFormEnd(e.target.value)}
                                            style={{ width: '100%', padding: '10px', border: '1px solid #DDD', borderRadius: '4px', outline: 'none', boxSizing: 'border-box' }}
                                        />
                                    </div>
                                </div>
                                <p style={{ fontSize: '11px', color: '#999', marginTop: '10px' }}>
                                    As jornadas servem para filtrar os relatórios de vendas e gorjetas.
                                </p>
                            </div>
                        </div>
                        <div style={{ padding: '20px', backgroundColor: '#EEE', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button onClick={() => setIsDrawerOpen(false)} style={{ padding: '10px 15px', backgroundColor: 'white', border: '1px solid #DDD', borderRadius: '4px', cursor: 'pointer', color: '#666' }}> Cancelar</button>
                            <button onClick={handleSave} disabled={!formName} style={{ padding: '10px 20px', backgroundColor: formName ? '#5B2A86' : '#CCC', border: 'none', borderRadius: '4px', cursor: formName ? 'pointer' : 'not-allowed', color: 'white', fontWeight: 'bold' }}>Salvar Jornada</button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};

// --- PRINTERS SETTINGS (REDESIGNED TO MATCH MOCKUP) ---
const PrintersSettings = () => {
    const { printers, addPrinter, removePrinter } = useSettingsStore();
    const [systemPrinters, setSystemPrinters] = useState<any[]>([]);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [editingPrinterId, setEditingPrinterId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [showAdvanced, setShowAdvanced] = useState(false);

    // Form State
    const [formInterface, setFormInterface] = useState('Driver Sistema Operativo');
    const [formPrinterName, setFormPrinterName] = useState('');
    const [formTableControl, setFormTableControl] = useState(false);
    const [formKitchens, setFormKitchens] = useState<string[]>([]);
    const [formPaperSize, setFormPaperSize] = useState<'58mm' | '80mm'>('58mm');

    const availableKitchens = ['Bar', 'Cozinha', 'Cozinha 2', 'Churrasqueira'];

    const fetchSystemPrinters = async () => {
        if ((window as any).electronAPI) {
            setLoading(true);
            try {
                const list = await (window as any).electronAPI.getPrinters();
                setSystemPrinters(Array.isArray(list) ? list : []);
            } catch (e) {
                console.error(e);
            } finally {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        fetchSystemPrinters();
    }, []);

    const handleOpenDrawer = (printerToEdit?: PrinterConfig) => {
        fetchSystemPrinters();
        if (printerToEdit) {
            setEditingPrinterId(printerToEdit.id);
            setFormInterface(printerToEdit.interface || 'Driver Sistema Operativo');
            setFormPrinterName(printerToEdit.printerName || printerToEdit.name || '');
            setFormTableControl(!!printerToEdit.tableControl);
            setFormKitchens(printerToEdit.kitchens || []);
            setFormPaperSize(printerToEdit.paperSize || '58mm');
        } else {
            setEditingPrinterId(null);
            setFormInterface('Driver Sistema Operativo');
            setFormPrinterName('');
            setFormTableControl(false);
            setFormKitchens([]);
            setFormPaperSize('58mm');
        }
        setIsDrawerOpen(true);
    };

    const handleSave = () => {
        const newPrinter: PrinterConfig = {
            id: editingPrinterId || Date.now(),
            name: formPrinterName || 'Nova Impressora',
            interface: formInterface,
            printerName: formPrinterName,
            tableControl: formTableControl,
            kitchens: formKitchens,
            paperSize: formPaperSize
        };
        if (editingPrinterId) {
            removePrinter(editingPrinterId);
        }
        addPrinter(newPrinter);
        setIsDrawerOpen(false);
    };

    const toggleKitchen = (kitchen: string) => {
        if (formKitchens.includes(kitchen)) {
            setFormKitchens(formKitchens.filter(k => k !== kitchen));
        } else {
            setFormKitchens([...formKitchens, kitchen]);
        }
    };

    return (
        <div style={{ display: 'flex', gap: '24px', height: '100%', minHeight: '650px', alignItems: 'stretch' }}>
            {/* LEFT MAIN PANEL (IMPRESSORAS TABLE) */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                {/* Header Row */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
                    <h2 style={{ fontSize: '22px', fontWeight: 'bold', color: '#2A1440', margin: 0, letterSpacing: '0.5px' }}>
                        IMPRESSORAS
                    </h2>
                    {!isDrawerOpen && (
                        <button
                            onClick={() => handleOpenDrawer()}
                            style={{
                                backgroundColor: '#5B2A86',
                                color: 'white',
                                border: 'none',
                                padding: '10px 20px',
                                borderRadius: '8px',
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '8px',
                                fontSize: '13px',
                                fontWeight: 'bold',
                                boxShadow: '0 4px 14px rgba(91, 42, 134, 0.3)'
                            }}
                        >
                            <Plus size={16} /> Nova impressora
                        </button>
                    )}
                </div>

                {/* Table Container */}
                <div style={{ backgroundColor: 'white', borderRadius: '12px', border: '1px solid #E4DBEE', boxShadow: '0 4px 20px rgba(91, 42, 134, 0.04)', overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead>
                            <tr style={{ backgroundColor: '#F9F7FC', borderBottom: '1px solid #E4DBEE' }}>
                                <th style={{ padding: '16px 20px', textAlign: 'left', color: '#5F5170', fontSize: '13px', fontWeight: '600', width: '160px' }}>ID</th>
                                <th style={{ padding: '16px 20px', textAlign: 'left', color: '#5F5170', fontSize: '13px', fontWeight: '600' }}>Nome</th>
                                <th style={{ padding: '16px 20px', textAlign: 'left', color: '#5F5170', fontSize: '13px', fontWeight: '600' }}>Interface</th>
                                <th style={{ padding: '16px 20px', textAlign: 'right', color: '#5F5170', fontSize: '13px', fontWeight: '600', width: '100px' }}>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {printers.length === 0 ? (
                                <tr>
                                    <td colSpan={4} style={{ padding: '40px', textAlign: 'center', color: '#9999AA', fontSize: '14px' }}>
                                        Nenhuma impressora configurada. Clique em "Nova impressora" para adicionar.
                                    </td>
                                </tr>
                            ) : (
                                printers.map((p) => (
                                    <tr key={p.id} style={{ borderBottom: '1px solid #EFE8F6', transition: 'background 0.2s' }}>
                                        <td style={{ padding: '16px 20px', color: '#5F5170', fontSize: '13px', fontFamily: 'monospace' }}>{p.id}</td>
                                        <td style={{ padding: '16px 20px', fontWeight: 'bold', color: '#2A1440', fontSize: '14px' }}>
                                            {p.name || p.printerName}
                                        </td>
                                        <td style={{ padding: '16px 20px' }}>
                                            <span style={{
                                                backgroundColor: '#EFE8F6',
                                                color: '#5B2A86',
                                                padding: '6px 12px',
                                                borderRadius: '8px',
                                                fontSize: '12px',
                                                fontWeight: '600',
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: '6px'
                                            }}>
                                                <Sliders size={13} />
                                                {p.interface || 'Driver Sistema Operativo'}
                                            </span>
                                        </td>
                                        <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                                                <button
                                                    onClick={() => handleOpenDrawer(p)}
                                                    style={{ border: 'none', background: '#F4F3F9', color: '#5B2A86', borderRadius: '6px', padding: '6px', cursor: 'pointer' }}
                                                    title="Editar"
                                                >
                                                    <Edit size={16} />
                                                </button>
                                                <button
                                                    onClick={() => removePrinter(p.id)}
                                                    style={{ border: 'none', background: '#FFF0F0', color: '#FF5252', borderRadius: '6px', padding: '6px', cursor: 'pointer' }}
                                                    title="Excluir"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                    <div style={{ marginTop: 'auto', padding: '16px 20px', borderTop: '1px solid #EFE8F6', fontSize: '13px', color: '#5F5170', backgroundColor: '#FAF8FD' }}>
                        Mostrando {printers.length} de {printers.length} impressoras
                    </div>
                </div>
            </div>

            {/* RIGHT DRAWER / PANEL */}
            {isDrawerOpen && (
                <div style={{
                    width: '420px',
                    backgroundColor: 'white',
                    borderRadius: '12px',
                    border: '1px solid #E4DBEE',
                    boxShadow: '0 4px 20px rgba(91, 42, 134, 0.08)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden'
                }}>
                    {/* Header */}
                    <div style={{ padding: '20px 24px', borderBottom: '1px solid #E4DBEE', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#EFE8F6', color: '#5B2A86', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                <Printer size={18} />
                            </div>
                            <span style={{ fontSize: '15px', fontWeight: 'bold', color: '#2A1440', letterSpacing: '0.5px' }}>
                                {editingPrinterId ? 'EDITAR IMPRESSORA' : 'NOVA IMPRESSORA'}
                            </span>
                        </div>
                        <button onClick={() => setIsDrawerOpen(false)} style={{ background: 'none', border: 'none', color: '#74667F', cursor: 'pointer', display: 'flex', alignItems: 'center' }}>
                            <X size={20} />
                        </button>
                    </div>

                    {/* Content Form Body */}
                    <div style={{ padding: '24px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>

                        {/* SECTION 1: CONFIGURAÇÃO DE CONEXÃO */}
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                                <Sliders size={16} color="#5B2A86" />
                                <span style={{ color: '#5B2A86', fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.5px' }}>CONFIGURAÇÃO DE CONEXÃO</span>
                            </div>

                            <div style={{ marginBottom: '16px' }}>
                                <label style={{ display: 'block', fontSize: '12px', color: '#5F5170', marginBottom: '6px', fontWeight: '600' }}>Interface *</label>
                                <select
                                    value={formInterface}
                                    onChange={(e) => setFormInterface(e.target.value)}
                                    style={{ width: '100%', padding: '12px 14px', backgroundColor: '#F9F7FC', border: '1px solid #DDD3E8', borderRadius: '8px', outline: 'none', fontSize: '14px', color: '#2A1440', boxSizing: 'border-box' }}
                                >
                                    <option>Driver Sistema Operativo</option>
                                </select>
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', color: '#5F5170', marginBottom: '6px', fontWeight: '600' }}>Impressora *</label>
                                <select
                                    value={formPrinterName}
                                    onChange={(e) => setFormPrinterName(e.target.value)}
                                    style={{ width: '100%', padding: '12px 14px', backgroundColor: '#F9F7FC', border: '1px solid #DDD3E8', borderRadius: '8px', outline: 'none', fontSize: '14px', color: '#2A1440', boxSizing: 'border-box' }}
                                >
                                    <option value="">Selecione...</option>
                                    {systemPrinters.map((p, idx) => (
                                        <option key={idx} value={p.name}>{p.name}</option>
                                    ))}
                                </select>
                                {loading && <div style={{ fontSize: '11px', color: '#74667F', marginTop: '4px' }}>Carregando impressoras do sistema...</div>}
                            </div>
                        </div>

                        {/* SECTION 2: PREFERÊNCIAS DE IMPRESSÃO */}
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                                <Sliders size={16} color="#5B2A86" />
                                <span style={{ color: '#5B2A86', fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.5px' }}>PREFERÊNCIAS DE IMPRESSÃO</span>
                            </div>

                            <div
                                onClick={() => setFormTableControl(!formTableControl)}
                                style={{
                                    backgroundColor: 'white',
                                    border: '1px solid #DDD3E8',
                                    borderRadius: '8px',
                                    padding: '14px 16px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '12px',
                                    cursor: 'pointer',
                                    marginBottom: '16px'
                                }}
                            >
                                <input
                                    type="checkbox"
                                    checked={formTableControl}
                                    onChange={(e) => setFormTableControl(e.target.checked)}
                                    style={{ width: '18px', height: '18px', accentColor: '#5B2A86', cursor: 'pointer' }}
                                />
                                <span style={{ fontSize: '14px', fontWeight: '600', color: '#2A1440' }}>Controle de Mesa</span>
                            </div>

                            <div style={{ marginBottom: '12px' }}>
                                <label style={{ display: 'block', fontSize: '12px', color: '#5F5170', marginBottom: '6px', fontWeight: '600' }}>Tamanho do Papel</label>
                                <select
                                    value={formPaperSize}
                                    onChange={(e) => setFormPaperSize(e.target.value as '58mm' | '80mm')}
                                    style={{ width: '100%', padding: '12px 14px', backgroundColor: '#F9F7FC', border: '1px solid #DDD3E8', borderRadius: '8px', outline: 'none', fontSize: '14px', color: '#2A1440', boxSizing: 'border-box' }}
                                >
                                    <option value="58mm">Bobina 58mm</option>
                                    <option value="80mm">Bobina 80mm</option>
                                </select>
                            </div>

                            <button
                                type="button"
                                onClick={() => setShowAdvanced(!showAdvanced)}
                                style={{ background: 'none', border: 'none', color: '#5B2A86', fontWeight: 'bold', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', padding: 0 }}
                            >
                                <PlusCircle size={15} /> {showAdvanced ? 'Ocultar opções avançadas' : 'Mostrar opções avançadas'}
                            </button>
                        </div>

                        {/* SECTION 3: SETORES (COZINHAS) */}
                        <div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                                <Network size={16} color="#5B2A86" />
                                <span style={{ color: '#5B2A86', fontWeight: 'bold', fontSize: '12px', letterSpacing: '0.5px' }}>SETORES (COZINHAS)</span>
                            </div>

                            <div style={{ backgroundColor: 'white', border: '1px solid #DDD3E8', borderRadius: '8px', padding: '16px' }}>
                                {availableKitchens.map((kitchen, idx) => (
                                    <div key={kitchen} style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: idx === availableKitchens.length - 1 ? 0 : '14px' }}>
                                        <input
                                            type="checkbox"
                                            id={`k-${kitchen}`}
                                            checked={formKitchens.includes(kitchen)}
                                            onChange={() => toggleKitchen(kitchen)}
                                            style={{ width: '18px', height: '18px', accentColor: '#5B2A86', cursor: 'pointer' }}
                                        />
                                        <label htmlFor={`k-${kitchen}`} style={{ fontSize: '14px', fontWeight: '500', color: '#2A1440', cursor: 'pointer' }}>
                                            {kitchen}
                                        </label>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* Footer Actions */}
                    <div style={{ padding: '16px 24px', backgroundColor: '#FAF8FD', borderTop: '1px solid #E4DBEE', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                        <button
                            onClick={() => setIsDrawerOpen(false)}
                            style={{ padding: '10px 20px', backgroundColor: 'white', border: '1px solid #DDD3E8', borderRadius: '8px', cursor: 'pointer', color: '#5F5170', fontWeight: 'bold', fontSize: '14px' }}
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={handleSave}
                            style={{ padding: '10px 24px', backgroundColor: '#5B2A86', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '14px', boxShadow: '0 4px 14px rgba(91, 42, 134, 0.35)' }}
                        >
                            Salvar
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

// --- PAYMENTS SETTINGS ---
const PaymentsSettings = () => {
    const [methods, setMethods] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const { showConfirm } = useAlertStore();

    // Form state
    const [formName, setFormName] = useState('');
    const [formType, setFormType] = useState('CASH');

    const fetchMethods = async () => {
        try {
            setLoading(true);
            const res = await fetch(`${API_URL}/payments`);
            const data = await res.json();
            setMethods(data);
        } catch (error) {
            console.error("Erro ao carregar métodos", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMethods();
    }, []);

    const handleSave = async () => {
        try {
            await fetch(`${API_URL}/payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: formName, type: formType, active: true })
            });
            fetchMethods();
            setIsDrawerOpen(false);
        } catch (error) {
            console.error(error);
        }
    };

    const toggleActive = async (id: number, currentStatus: boolean) => {
        try {
            await fetch(`${API_URL}/payments/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ active: !currentStatus })
            });
            fetchMethods();
        } catch (error) {
            console.error(error);
        }
    };

    const handleDelete = async (id: number) => {
        showConfirm('Deseja realmente excluir este método?', async () => {
            try {
                await fetch(`${API_URL}/payments/${id}`, { method: 'DELETE' });
                fetchMethods();
            } catch (error) {
                console.error(error);
            }
        });
    };

    const getTypeLabel = (type: string) => {
        switch (type) {
            case 'CASH': return 'Dinheiro';
            case 'PIX': return 'Pix';
            case 'CARD': return 'Cartão';
            default: return 'Outro';
        }
    };

    return (
        <div style={{ position: 'relative', height: '100%' }}>
            {/* Header Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px', marginTop: '-60px' }}>
                <button
                    onClick={() => {
                        setFormName('');
                        setFormType('CASH');
                        setIsDrawerOpen(true);
                    }}
                    style={{
                        backgroundColor: '#5B2A86', color: 'white', border: 'none', padding: '10px 15px',
                        borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px',
                        fontSize: '13px', fontWeight: 'bold'
                    }}
                >
                    <Plus size={16} /> Novo Método
                </button>
            </div>

            {loading ? (
                <div style={{ textAlign: 'center', padding: '40px', color: '#888' }}>Carregando métodos...</div>
            ) : (
                <div style={{ backgroundColor: 'white', borderRadius: '4px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                        <thead style={{ backgroundColor: '#F5F5F5', color: '#666', fontSize: '12px', textAlign: 'left' }}>
                            <tr>
                                <th style={{ padding: '15px', borderBottom: '1px solid #DDD', width: '50px' }}>ID</th>
                                <th style={{ padding: '15px', borderBottom: '1px solid #DDD' }}>Nome</th>
                                <th style={{ padding: '15px', borderBottom: '1px solid #DDD' }}>Tipo</th>
                                <th style={{ padding: '15px', borderBottom: '1px solid #DDD' }}>Status</th>
                                <th style={{ padding: '15px', borderBottom: '1px solid #DDD', textAlign: 'right' }}>Ações</th>
                            </tr>
                        </thead>
                        <tbody>
                            {methods.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ padding: '30px', textAlign: 'center', color: '#999' }}>Nenhum método cadastrado.</td>
                                </tr>
                            ) : (
                                methods.map((m) => (
                                    <tr key={m.id} style={{ borderBottom: '1px solid #EEE' }}>
                                        <td style={{ padding: '15px', color: '#333' }}>{m.id}</td>
                                        <td style={{ padding: '15px', fontWeight: 'bold', color: '#333' }}>{m.name}</td>
                                        <td style={{ padding: '15px', color: '#666' }}>
                                            <span style={{ backgroundColor: '#EEE', padding: '4px 8px', borderRadius: '4px', fontSize: '11px' }}>
                                                {getTypeLabel(m.type)}
                                            </span>
                                        </td>
                                        <td style={{ padding: '15px' }}>
                                            <button
                                                onClick={() => toggleActive(m.id, m.active)}
                                                style={{
                                                    border: 'none', background: m.active ? '#E8F5E9' : '#FFEBEE',
                                                    color: m.active ? '#2E7D32' : '#C62828',
                                                    padding: '4px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold', cursor: 'pointer'
                                                }}>
                                                {m.active ? 'ATIVO' : 'INATIVO'}
                                            </button>
                                        </td>
                                        <td style={{ padding: '15px', textAlign: 'right' }}>
                                            <button onClick={() => handleDelete(m.id)} style={{ color: '#FF5252', border: 'none', background: 'none', cursor: 'pointer' }} title="Excluir">
                                                <Trash2 size={18} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* DRAWER / SIDE PANEL */}
            {isDrawerOpen && (
                <>
                    <div onClick={() => setIsDrawerOpen(false)} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.3)', zIndex: 99 }} />
                    <div style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: '400px', backgroundColor: '#F5F5F5', boxShadow: '-5px 0 15px rgba(0,0,0,0.1)', zIndex: 100, display: 'flex', flexDirection: 'column' }}>

                        <div style={{ backgroundColor: '#5B2A86', color: 'white', padding: '15px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 'bold' }}>NOVO MÉTODO</h3>
                            <button onClick={() => setIsDrawerOpen(false)} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}><X size={20} /></button>
                        </div>

                        <div style={{ padding: '20px', flex: 1, overflowY: 'auto' }}>
                            <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '8px' }}>
                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px', fontWeight: 'bold' }}>NOME DO MÉTODO *</label>
                                    <input
                                        type="text"
                                        placeholder="Ex: Cartão de Crédito Visa"
                                        value={formName}
                                        onChange={(e) => setFormName(e.target.value)}
                                        style={{ width: '100%', padding: '10px', border: '1px solid #DDD', borderRadius: '4px', outline: 'none', boxSizing: 'border-box' }}
                                    />
                                </div>

                                <div style={{ marginBottom: '15px' }}>
                                    <label style={{ display: 'block', fontSize: '12px', color: '#666', marginBottom: '5px', fontWeight: 'bold' }}>TIPO *</label>
                                    <p style={{ fontSize: '11px', color: '#999', margin: '0 0 10px 0' }}>O tipo define como o sistema tratará este recebimento (ex: abrir gaveta para dinheiro).</p>
                                    <select
                                        value={formType}
                                        onChange={(e) => setFormType(e.target.value)}
                                        style={{ width: '100%', padding: '10px', border: '1px solid #DDD', borderRadius: '4px', outline: 'none', boxSizing: 'border-box' }}
                                    >
                                        <option value="CASH">Dinheiro</option>
                                        <option value="PIX">Pix</option>
                                        <option value="CARD">Cartão (Débito/Crédito)</option>
                                        <option value="OTHER">Outro (Vouchers, etc)</option>
                                    </select>
                                </div>
                            </div>
                        </div>

                        <div style={{ padding: '20px', backgroundColor: '#EEE', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                            <button onClick={() => setIsDrawerOpen(false)} style={{ padding: '10px 15px', backgroundColor: 'white', border: '1px solid #DDD', borderRadius: '4px', cursor: 'pointer', color: '#666' }}> Cancelar</button>
                            <button onClick={handleSave} disabled={!formName} style={{ padding: '10px 20px', backgroundColor: formName ? '#5B2A86' : '#CCC', border: 'none', borderRadius: '4px', cursor: formName ? 'pointer' : 'not-allowed', color: 'white', fontWeight: 'bold' }}>Salvar Método</button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
};
