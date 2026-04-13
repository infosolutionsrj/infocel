// src/views/CashierClosingReportView.jsx

import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { collection, getDocs, query, where, orderBy, Timestamp } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import styles from './CashierClosingReportView.module.css'; 
import DatePicker from 'react-datepicker';
import { ptBR } from 'date-fns/locale';
import 'react-datepicker/dist/react-datepicker.css';
import toast from 'react-hot-toast';
import ClosingDetailsModal from '../components/ClosingDetailsModal';

const CashierClosingReportView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [employees, setEmployees] = useState([]);
    const [closings, setClosings] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [selectedClosing, setSelectedClosing] = useState(null);
    
    const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
    const [endDate, setEndDate] = useState(new Date());
    const [selectedEmployee, setSelectedEmployee] = useState('');

    useEffect(() => {
        const fetchEmployees = async () => {
            if (!storeId) return;
            try {
                const employeesRef = collection(db, 'lojas', storeId, 'funcionarios');
                const snapshot = await getDocs(employeesRef);
                const employeeList = snapshot.docs.map(doc => ({ id: doc.id, name: doc.data().name }));
                setEmployees(employeeList);
            } catch (error) {
                console.error("Erro ao buscar funcionários:", error);
            }
        };
        fetchEmployees();
    }, [storeId]);

    // ▼▼▼ FUNÇÃO handleGenerateReport TOTALMENTE CORRIGIDA ▼▼▼
    const handleGenerateReport = async () => {
        if (!storeId) return;

        // Para esta consulta funcionar com as regras de segurança, um funcionário deve ser selecionado.
        if (!selectedEmployee) {
            toast.error("Por favor, selecione um funcionário para gerar o relatório.");
            return;
        }

        setIsLoading(true);
        setClosings([]);

        try {
            // 1. Constrói um caminho direto para a subcoleção 'caixas' do funcionário selecionado.
            // Isto respeita as suas regras de segurança e é mais eficiente.
            const caixasRef = collection(db, 'lojas', storeId, 'funcionarios', selectedEmployee, 'caixas');

            // 2. Garante que as datas cubram o dia inteiro.
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            
            // 3. Cria a consulta direcionada, sem usar collectionGroup.
            const q = query(
                caixasRef,
                where('fechadoEm', '>=', Timestamp.fromDate(start)),
                where('fechadoEm', '<=', Timestamp.fromDate(end)),
                orderBy('fechadoEm', 'desc')
            );
            
            const snapshot = await getDocs(q);
            const closingsList = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            
            setClosings(closingsList);

            if (closingsList.length === 0) {
                toast.success("Nenhum fechamento encontrado para os filtros selecionados.");
            }

        } catch (error) {
            console.error("Erro ao gerar relatório de caixa:", error);
            // 4. Mensagens de erro mais específicas para o usuário.
            if (error.code === 'permission-denied') {
                toast.error("Você não tem permissão para gerar este relatório.");
            } else if (error.code === 'failed-precondition') {
                toast.error("Consulta complexa. O Firestore pode exigir um índice. Verifique o console do navegador para um link de criação.");
            } else {
                toast.error("Ocorreu um erro ao gerar o relatório.");
            }
        } finally {
            setIsLoading(false);
        }
    };
    
    // Mantém a busca inicial ao carregar a página, se desejar.
    useEffect(() => {
        if (storeId && selectedEmployee) {
            handleGenerateReport();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storeId]); // Removido handleGenerateReport para evitar loop, pois ele é chamado manualmente

    const formatTimestamp = (timestamp) => (timestamp && timestamp.toDate) ? timestamp.toDate().toLocaleString('pt-BR') : 'N/A';
    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    return (
        <>
            <div className={styles.reportPage}>
                <header className={styles.header}>
                    <h1>Relatório de Fechamento de Caixa</h1>
                </header>

                <div className={styles.filters}>
                    <div className={styles.filterGroup}>
                        <label>De:</label>
                        <DatePicker
                            selected={startDate}
                            onChange={(date) => setStartDate(date)}
                            dateFormat="dd/MM/yyyy"
                            locale={ptBR}
                            className={styles.datePickerInput}
                        />
                    </div>
                    <div className={styles.filterGroup}>
                        <label>Até:</label>
                        <DatePicker
                            selected={endDate}
                            onChange={(date) => setEndDate(date)}
                            dateFormat="dd/MM/yyyy"
                            locale={ptBR}
                            className={styles.datePickerInput}
                        />
                    </div>
                    <div className={styles.filterGroup}>
                        <label>Funcionário:</label>
                        <select value={selectedEmployee} onChange={(e) => setSelectedEmployee(e.target.value)} className={styles.selectFilter}>
                            <option value="">Selecione...</option>
                            {employees.map(emp => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                            ))}
                        </select>
                    </div>
                    <button onClick={handleGenerateReport} disabled={isLoading}>
                        {isLoading ? 'Gerando...' : 'Gerar Relatório'}
                    </button>
                </div>

                <div className={styles.tableContainer}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Data de Abertura</th>
                                <th>Data de Fechamento</th>
                                <th>Funcionário</th>
                                <th>Valor Abertura</th>
                                <th>Total Vendas</th>
                                <th>Valor Final (Informado)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan="6" style={{textAlign: 'center', padding: '2rem'}}>A carregar...</td></tr>
                            ) : closings.length > 0 ? (
                                closings.map(closing => (
                                    <tr key={closing.id} onClick={() => setSelectedClosing(closing)} className={styles.clickableRow} title="Clique para ver detalhes">
                                        <td>{formatTimestamp(closing.abertoEm)}</td>
                                        <td>{formatTimestamp(closing.fechadoEm)}</td>
                                        <td>{closing.operadorNome}</td>
                                        <td>{formatCurrency(closing.valorInicial)}</td>
                                        <td>{formatCurrency(closing.totalVendas)}</td>
                                        <td>{formatCurrency(closing.valorFinal)}</td>
                                    </tr>
                                ))
                            ) : (
                                <tr><td colSpan="6" style={{textAlign: 'center', padding: '2rem'}}>Nenhum fechamento de caixa encontrado para os filtros selecionados.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
            
            <ClosingDetailsModal
                isOpen={!!selectedClosing}
                onClose={() => setSelectedClosing(null)}
                shift={selectedClosing}
            />
        </>
    );
};

export default CashierClosingReportView;