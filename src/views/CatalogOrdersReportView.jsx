// src/views/CatalogOrdersReportView.jsx - VERSÃO COM CORREÇÃO DE FUSO HORÁRIO

import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebaseConfig';
import { collection, query, where, orderBy, getDocs, Timestamp } from 'firebase/firestore';
import toast from 'react-hot-toast';
import styles from './ReportView.module.css';

const CatalogOrdersReportView = () => {
    const { currentStore } = useAuth();
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [orders, setOrders] = useState([]);
    const [summary, setSummary] = useState({ totalRevenue: 0, totalOrders: 0 });
    const [loading, setLoading] = useState(false);

    const handleGenerateReport = async () => {
        if (!currentStore) {
            toast.error("Loja não encontrada.");
            return;
        }
        if (!startDate || !endDate) {
            toast.error("Por favor, selecione as datas de início e fim.");
            return;
        }

        setLoading(true);
        setOrders([]);
        setSummary({ totalRevenue: 0, totalOrders: 0 });

        try {
            // ▼▼▼ CORREÇÃO DE FUSO HORÁRIO APLICADA AQUI ▼▼▼
            // Força a interpretação das datas no fuso horário local
            const startTimestamp = Timestamp.fromDate(new Date(`${startDate}T00:00:00`));
            const endTimestamp = Timestamp.fromDate(new Date(`${endDate}T23:59:59`));

            const ordersRef = collection(db, 'lojas', currentStore.id, 'catalogOrders');
            const q = query(ordersRef,
                where('status', '==', 'completed'),
                where('createdAt', '>=', startTimestamp),
                where('createdAt', '<=', endTimestamp),
                orderBy('createdAt', 'desc')
            );

            const querySnapshot = await getDocs(q);
            const fetchedOrders = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (fetchedOrders.length === 0) {
                toast.success("Nenhum pedido finalizado encontrado no período selecionado.");
            }

            setOrders(fetchedOrders);
            
            const totalRevenue = fetchedOrders.reduce((acc, order) => acc + (order.total || 0), 0);
            setSummary({
                totalRevenue: totalRevenue,
                totalOrders: fetchedOrders.length,
            });

        } catch (error) {
            console.error("Erro ao gerar relatório de pedidos:", error);
            toast.error("Falha ao gerar o relatório. Verifique o console para um link de criação de índice do Firestore.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Relatório de Pedidos Online Finalizados</h1>
            </header>

            <div className={styles.filters}>
                <div className={styles.filterGroup}>
                    <label htmlFor="startDate">Data de Início</label>
                    <input type="date" id="startDate" value={startDate} onChange={e => setStartDate(e.target.value)} />
                </div>
                <div className={styles.filterGroup}>
                    <label htmlFor="endDate">Data de Fim</label>
                    <input type="date" id="endDate" value={endDate} onChange={e => setEndDate(e.target.value)} />
                </div>
                <button onClick={handleGenerateReport} disabled={loading} className={styles.generateButton}>
                    {loading ? 'Gerando...' : 'Gerar Relatório'}
                </button>
            </div>

            <div className={styles.summary}>
                <div className={styles.summaryCard}>
                    <h2>Total Arrecadado</h2>
                    <p>{summary.totalRevenue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                </div>
                <div className={styles.summaryCard}>
                    <h2>Pedidos Finalizados</h2>
                    <p>{summary.totalOrders}</p>
                </div>
            </div>

            <div className={styles.results}>
                <h2>Detalhes dos Pedidos</h2>
                {orders.length > 0 ? (
                    <table className={styles.resultsTable}>
                        <thead>
                            <tr>
                                <th>Data</th>
                                <th>Cliente</th>
                                <th>Itens</th>
                                <th>Valor Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {orders.map(order => (
                                <tr key={order.id}>
                                    <td>{order.createdAt?.toDate().toLocaleString('pt-BR')}</td>
                                    <td>{order.customerName}</td>
                                    <td>
                                        <ul>
                                            {order.items.map((item, index) => (
                                                <li key={index}>{item.quantity}x {item.itemName}</li>
                                            ))}
                                        </ul>
                                    </td>
                                    <td>{(order.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p>Nenhum pedido para exibir. Gere um relatório para ver os resultados.</p>
                )}
            </div>
        </div>
    );
};

export default CatalogOrdersReportView;