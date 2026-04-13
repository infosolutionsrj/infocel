import React, { useState, useEffect } from 'react';
import { collection, getDocs, query, where, Timestamp, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';

// --- 1. IMPORTAR O useAuth ---
import { useAuth } from '../contexts/AuthContext.jsx';

import DatePicker from "react-datepicker";
import { ptBR } from 'date-fns/locale';
import "react-datepicker/dist/react-datepicker.css";

import styles from './OSReportView.module.css';

// --- 2. REMOVER { storeId } DAS PROPS ---
const OSReportView = () => {
    // --- 3. OBTER O storeId DO CONTEXTO ---
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(false);
    const [technicians, setTechnicians] = useState([]);
    
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [endDate, setEndDate] = useState(new Date());
    const [selectedStatus, setSelectedStatus] = useState('');
    const [selectedTechnician, setSelectedTechnician] = useState('');

    // Busca os técnicos para popular o filtro
    useEffect(() => {
        const fetchTechnicians = async () => {
            if (!storeId) return;
            try {
                const techRef = collection(db, "lojas", storeId, "funcionarios");
                // --- CORREÇÃO: Usar 'roleId' em vez de 'role' ---
                const q = query(techRef, where("roleId", "in", ["tecnico", "admin"]));
                const querySnapshot = await getDocs(q);
                const techList = querySnapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name }));
                setTechnicians(techList);
            } catch (error) {
                console.error("Erro ao buscar técnicos:", error);
                toast.error("Não foi possível carregar a lista de técnicos.");
            }
        };
        fetchTechnicians();
    }, [storeId]);
    
    const handleGenerateReport = async () => {
        if (!storeId) return;
        setLoading(true);
        try {
            const osRef = collection(db, 'lojas', storeId, 'ordensDeServico');
            
            // A query principal filtra por data e opcionalmente por status (mais comum)
            let queries = [
                where('createdAt', '>=', Timestamp.fromDate(startDate)),
                where('createdAt', '<=', Timestamp.fromDate(new Date(endDate.setHours(23, 59, 59)))),
            ];
            if (selectedStatus) {
                queries.push(where('status', '==', selectedStatus));
            }
            queries.push(orderBy('createdAt', 'desc'));

            const q = query(osRef, ...queries);
            const querySnapshot = await getDocs(q);
            let osData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            // O filtro por técnico é feito no cliente para evitar a necessidade de múltiplos índices
            if (selectedTechnician) {
                osData = osData.filter(os => os.assignedTechnician === selectedTechnician);
            }

            setOrders(osData);
            
            if (osData.length === 0) {
                toast.success("Nenhuma Ordem de Serviço encontrada para os filtros selecionados.");
            }

        } catch (error) {
            console.error("Erro ao gerar relatório de OS:", error);
            toast.error("Falha ao gerar o relatório. Verifique o console para criar índices, se necessário.");
        } finally {
            setLoading(false);
        }
    };
    
    // --- MELHORIA: Gerar o relatório para o mês atual ao carregar a página ---
    useEffect(() => {
        if(storeId) {
            handleGenerateReport();
        }
    }, [storeId]); // Dispara a função assim que o storeId estiver disponível

    const formatDate = (timestamp) => {
        if (!timestamp || !timestamp.toDate) return 'N/A';
        return timestamp.toDate().toLocaleDateString('pt-BR');
    };
    
    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const statusOptions = ["Aguardando Laudo", "Aguardando Aprovação", "Aprovado", "Em Andamento", "Pronto para Retirada", "Finalizado", "Cancelado"];

    return (
        <div className={styles.container}>
            <h1 className={styles.title}>Relatório de Ordens de Serviço</h1>

            <div className={styles.filters}>
                <div className={styles.filterGroup}>
                    <label>De:</label>
                    <DatePicker selected={startDate} onChange={(date) => setStartDate(date)} dateFormat="dd/MM/yyyy" locale={ptBR} className={styles.datePickerInput} />
                </div>
                <div className={styles.filterGroup}>
                    <label>Até:</label>
                    <DatePicker selected={endDate} onChange={(date) => setEndDate(date)} dateFormat="dd/MM/yyyy" locale={ptBR} className={styles.datePickerInput} />
                </div>
                <div className={styles.filterGroup}>
                    <label>Status:</label>
                    <select value={selectedStatus} onChange={(e) => setSelectedStatus(e.target.value)}>
                        <option value="">Todos</option>
                        {statusOptions.map(status => <option key={status} value={status}>{status}</option>)}
                    </select>
                </div>
                <div className={styles.filterGroup}>
                    <label>Técnico:</label>
                     <select value={selectedTechnician} onChange={(e) => setSelectedTechnician(e.target.value)}>
                        <option value="">Todos</option>
                        {technicians.map(tech => <option key={tech.id} value={tech.name}>{tech.name}</option>)}
                    </select>
                </div>
                <button onClick={handleGenerateReport} className={styles.reportButton} disabled={loading}>
                    {loading ? 'Gerando...' : 'Gerar Relatório'}
                </button>
            </div>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nº OS</th>
                            <th>Data Criação</th>
                            <th>Cliente</th>
                            <th>Equipamento</th>
                            <th>Técnico</th>
                            <th>Status</th>
                            <th className={styles.textRight}>Valor Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr><td colSpan="7">A carregar...</td></tr>
                        ) : orders.length > 0 ? (
                            orders.map(os => (
                                <tr key={os.id}>
                                    <td>{os.osNumber}</td>
                                    <td>{formatDate(os.createdAt)}</td>
                                    <td>{os.clientName}</td>
                                    <td>{`${os.deviceBrand || ''} ${os.deviceModel || ''}`}</td>
                                    <td>{os.assignedTechnician || 'N/A'}</td>
                                    <td>{os.status}</td>
                                    <td className={styles.textRight}>{formatCurrency(os.total)}</td>
                                </tr>
                            ))
                        ) : (
                            <tr><td colSpan="7">Nenhum resultado para exibir. Ajuste os filtros e clique em "Gerar Relatório".</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default OSReportView;