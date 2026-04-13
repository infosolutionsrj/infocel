import React, { useState, useEffect, useMemo } from 'react';
import { collection, getDocs, query, where, Timestamp, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import DatePicker from "react-datepicker";
import { ptBR } from 'date-fns/locale';
import "react-datepicker/dist/react-datepicker.css";
import styles from './SalesReportView.module.css';
import { useAuth } from '../contexts/AuthContext.jsx';

const getMonthDateRange = () => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    const end = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59);
    return { start, end };
};

const SalesReportView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [allSales, setAllSales] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [startDate, setStartDate] = useState(getMonthDateRange().start);
    const [endDate, setEndDate] = useState(getMonthDateRange().end);
    const [searchTerm, setSearchTerm] = useState('');
    
    useEffect(() => {
        const fetchSalesData = async () => {
            if (!storeId) {
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const salesRef = collection(db, 'lojas', storeId, 'sales');
                const inventoryRef = collection(db, 'lojas', storeId, 'inventory');
                
                const adjustedEndDate = new Date(endDate);
                adjustedEndDate.setHours(23, 59, 59, 999);

                const salesQuery = query(
                    salesRef,
                    where('createdAt', '>=', Timestamp.fromDate(startDate)),
                    where('createdAt', '<=', Timestamp.fromDate(adjustedEndDate)),
                    orderBy('createdAt', 'desc')
                );
                
                const [salesSnapshot, inventorySnapshot] = await Promise.all([
                    getDocs(salesQuery),
                    getDocs(inventoryRef)
                ]);

                const inventoryMap = new Map();
                inventorySnapshot.forEach(doc => inventoryMap.set(doc.id, doc.data()));

                const salesData = salesSnapshot.docs.map(doc => {
                    const sale = doc.data();
                    const totalCost = (sale.items || []).reduce((acc, item) => {
                        const inventoryItem = inventoryMap.get(item.id);
                        const cost = inventoryItem?.precoCusto || inventoryItem?.precoDeCusto || 0; 
                        return acc + (cost * item.quantity);
                    }, 0);
                    const profit = (sale.total || 0) - totalCost;
                    return { id: doc.id, ...sale, profit: profit };
                });
                
                setAllSales(salesData);

            } catch (error) {
                console.error("Erro ao buscar relatório de vendas:", error);
                toast.error("Falha ao carregar relatório.");
            } finally {
                setLoading(false);
            }
        };
        fetchSalesData();
    }, [storeId, startDate, endDate]);

    const filteredSales = useMemo(() => {
        if (!searchTerm) return allSales;
        const lowercasedTerm = searchTerm.toLowerCase();
        return allSales.filter(sale => 
            (sale.customer?.name?.toLowerCase().includes(lowercasedTerm)) ||
            (sale.seller?.name?.toLowerCase().includes(lowercasedTerm)) ||
            (sale.cupomNumber?.toLowerCase().includes(lowercasedTerm))
        );
    }, [searchTerm, allSales]);

    const calculateTotals = (sales) => sales.reduce((acc, sale) => {
        acc.total += sale.total || 0;
        acc.profit += sale.profit || 0;
        return acc;
    }, { total: 0, profit: 0 });

    const totals = calculateTotals(filteredSales);
    
    const formatDate = (timestamp) => {
        if (!timestamp || !timestamp.toDate) return 'N/A';
        return timestamp.toDate().toLocaleString('pt-BR');
    };
    
    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    
    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        const reportHtml = `
            <html>
                <head>
                    <title>Relatório de Vendas</title>
                    <style>
                        body { font-family: Arial, sans-serif; margin: 1.5rem; color: #212529; }
                        .report-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #dee2e6; padding-bottom: 1rem; margin-bottom: 1rem; }
                        .report-header img { max-height: 50px; }
                        .store-details { text-align: right; font-size: 0.9rem; color: #6c757d; }
                        .report-title { text-align: center; margin-bottom: 2rem; }
                        .report-title h1 { margin: 0; font-size: 26px; }
                        .report-title p { margin: 5px 0; font-size: 14px; color: #6c757d; }
                        table { width: 100%; border-collapse: collapse; font-size: 12px; }
                        th, td { padding: 10px; text-align: left; }
                        thead th { border-bottom: 2px solid #dee2e6; background-color: #f8f9fa; font-weight: 600; color: #495057; }
                        tbody tr:nth-child(even) { background-color: #f8f9fa; }
                        tfoot td { font-weight: bold; border-top: 2px solid #dee2e6; font-size: 14px; }
                        .text-right { text-align: right; }
                    </style>
                </head>
                <body>
                    <header class="report-header">
                        ${currentStore?.logoUrl ? `<img src="${currentStore.logoUrl}" alt="Logo" />` : `<h2>${currentStore?.name}</h2>`}
                        <div class="store-details">
                            <strong>${currentStore?.name}</strong><br>
                            ${currentStore?.logradouro ? `${currentStore.logradouro}, ${currentStore.numero}` : ''}<br>
                            ${currentStore?.storePhone || ''}
                        </div>
                    </header>
                    <div class="report-title">
                        <h1>Relatório de Vendas</h1>
                        <p>Período: ${startDate.toLocaleDateString('pt-BR')} a ${endDate.toLocaleDateString('pt-BR')}</p>
                    </div>
                    <table>
                        <thead>
                            <tr>
                                <th>Data</th><th>Cupom</th><th>Cliente</th><th>Vendedor</th>
                                <th class="text-right">Total</th><th class="text-right">Lucro (Estimado)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${filteredSales.map(sale => `
                                <tr>
                                    <td>${sale.createdAt.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</td>
                                    <td>${sale.cupomNumber || ''}</td>
                                    <td>${sale.customer?.name || 'Cliente Avulso'}</td>
                                    <td>${sale.seller?.name || 'N/A'}</td>
                                    <td class="text-right">${formatCurrency(sale.total)}</td>
                                    <td class="text-right">${formatCurrency(sale.profit)}</td>
                                </tr>`).join('')}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="4" class="text-right">TOTAIS</td>
                                <td class="text-right">${formatCurrency(totals.total)}</td>
                                <td class="text-right">${formatCurrency(totals.profit)}</td>
                            </tr>
                        </tfoot>
                    </table>
                    <p style="margin-top: 2rem;"><strong>Total de Vendas no período:</strong> ${filteredSales.length}</p>
                </body>
            </html>
        `;

        printWindow.document.write(reportHtml);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
    };

    if (loading) return <p>Carregando relatório...</p>;

    return (
        <div className={styles.reportPage}>
            <header className={styles.header}>
                <h1>Relatório de Vendas</h1>
                <button onClick={handlePrint} className={styles.printButton} disabled={filteredSales.length === 0}>Imprimir</button>
            </header>

            <div className={styles.filters}>
                <div className={styles.filterGroup}>
                    <label>Data de Início</label>
                    <DatePicker
                        selected={startDate}
                        onChange={(date) => setStartDate(date)}
                        dateFormat="dd/MM/yyyy"
                        locale={ptBR}
                        className={styles.datePickerInput}
                    />
                </div>
                <div className={styles.filterGroup}>
                    <label>Data de Fim</label>
                    <DatePicker
                        selected={endDate}
                        onChange={(date) => setEndDate(date)}
                        dateFormat="dd/MM/yyyy"
                        locale={ptBR}
                        className={styles.datePickerInput}
                    />
                </div>
                <div className={styles.filterGroup} style={{flexGrow: 1}}>
                    <label>Busca Rápida</label>
                    <input 
                        className={styles.selectFilter} 
                        type="text" 
                        placeholder="Buscar por cliente, vendedor, cupom..." 
                        value={searchTerm} 
                        onChange={e => setSearchTerm(e.target.value)} 
                    />
                </div>
            </div>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Data</th>
                            <th>Cupom</th>
                            <th>Cliente</th>
                            <th>Vendedor</th>
                            <th className={styles.textRight}>Total</th>
                            <th className={styles.textRight}>Lucro (Estimado)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredSales.map(sale => (
                            <tr key={sale.id}>
                                <td>{formatDate(sale.createdAt)}</td>
                                <td>{sale.cupomNumber}</td>
                                <td>{sale.customer?.name || 'Cliente Avulso'}</td>
                                <td>{sale.seller?.name || 'N/A'}</td>
                                <td className={styles.textRight}>{formatCurrency(sale.total)}</td>
                                <td className={styles.textRight}>{formatCurrency(sale.profit)}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr className={styles.totalsRow}>
                            <td colSpan="4" className={styles.textRight}>TOTAIS</td>
                            <td className={styles.textRight}>{formatCurrency(totals.total)}</td>
                            {/* =================================================================== */}
                            {/* CORREÇÃO DO ERRO DE DIGITAÇÃO ABAIXO                             */}
                            {/* =================================================================== */}
                            <td className={styles.textRight}>{formatCurrency(totals.profit)}</td>
                        </tr>
                        <tr className={styles.countRow}>
                            <td colSpan="6">{filteredSales.length} venda(s) encontrada(s)</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
};

export default SalesReportView;