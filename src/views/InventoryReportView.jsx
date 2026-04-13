// src/views/InventoryReportView.jsx - VERSÃO 100% COMPLETA E CORRIGIDA

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './InventoryReportView.module.css';
import PrintFilterModal from '../components/PrintFilterModal';

const InventoryReportView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [inventory, setInventory] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    useEffect(() => {
        const fetchInventory = async () => {
            if (!storeId) {
                setLoading(false);
                return;
            }
            try {
                const inventoryCollectionRef = collection(db, 'lojas', storeId, 'inventory');
                const q = query(inventoryCollectionRef, orderBy('nome'));
                const querySnapshot = await getDocs(q);
                const inventoryData = querySnapshot.docs.map(doc => {
                    const data = doc.data();
                    const isLowStock = data.estoqueAtual <= (data.estoqueMinimo || 0) && data.tipo !== 'Mão de Obra';
                    return {
                        id: doc.id,
                        ...data,
                        status: isLowStock ? 'low' : 'ok',
                    };
                });
                setInventory(inventoryData);
            } catch (error) {
                console.error("Erro ao buscar inventário: ", error);
                toast.error("Não foi possível carregar o relatório de inventário.");
            } finally {
                setLoading(false);
            }
        };
        fetchInventory();
    }, [storeId]);
    
    const handlePrint = (filter) => {
        setIsModalOpen(false);
        
        let itemsToPrint = inventory;
        let reportTitle = 'Relatório de Inventário Completo';

        if (filter === 'ok') {
            itemsToPrint = inventory.filter(item => item.status === 'ok');
            reportTitle = 'Relatório de Itens com Estoque OK';
        } else if (filter === 'low') {
            itemsToPrint = inventory.filter(item => item.status === 'low');
            reportTitle = 'Relatório de Itens com Estoque Baixo';
        }
        
        const printContent = `
            <html>
                <head>
                    <title>${reportTitle} - ${new Date().toLocaleDateString('pt-BR')}</title>
                    <style>
                        body { font-family: Arial, sans-serif; }
                        table { width: 100%; border-collapse: collapse; }
                        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 12px;}
                        th { background-color: #f2f2f2; }
                        h1 { text-align: center; }
                    </style>
                </head>
                <body>
                    <h1>${reportTitle}</h1>
                    <table>
                        <thead>
                            <tr>
                                <th>Nome</th>
                                <th>Tipo</th>
                                <th>Estoque Atual</th>
                                <th>Preço de Custo</th>
                                <th>Preço de Venda</th>
                                <th>Valor Total em Estoque</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsToPrint.map(item => {
                                const costPrice = item.precoDeCusto || item.precoCusto || 0;
                                const salePrice = item.precoVenda || 0;
                                const stock = item.estoqueAtual || 0;
                                return `
                                    <tr>
                                        <td>${item.nome || ''}</td>
                                        <td>${item.tipo || ''}</td>
                                        <td>${stock}</td>
                                        <td>${costPrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                        <td>${salePrice.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                        <td>${(costPrice * stock).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                                    </tr>
                                `}).join('')}
                        </tbody>
                    </table>
                </body>
            </html>
        `;

        const iframe = document.createElement('iframe');
        iframe.style.position = 'absolute';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = 'none';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow.document;
        doc.open();
        doc.write(printContent);
        doc.close();
        
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        
        setTimeout(() => {
            document.body.removeChild(iframe);
        }, 1000);
    };

    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    const totals = useMemo(() => {
        const totalCostValue = inventory.reduce((acc, item) => {
            const costPrice = item.precoDeCusto || item.precoCusto || 0;
            return acc + (costPrice * (item.estoqueAtual || 0));
        }, 0);
        
        const totalSaleValue = inventory.reduce((acc, item) => {
            return acc + ((item.precoVenda || 0) * (item.estoqueAtual || 0));
        }, 0);

        const uniqueItemCount = inventory.length;
        const totalUnitCount = inventory.reduce((acc, item) => acc + (item.estoqueAtual || 0), 0);

        return { totalCostValue, totalSaleValue, uniqueItemCount, totalUnitCount };
    }, [inventory]);

    if (loading) return <p>Carregando relatório...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Relatório de Inventário</h1>
                <button onClick={() => setIsModalOpen(true)} className={styles.printButton}>Imprimir</button>
            </header>

            <div className={styles.legend}>
                <div className={styles.legendItem}>
                    <span className={`${styles.statusIndicator} ${styles.ok}`}></span> Estoque OK
                </div>
                <div className={styles.legendItem}>
                    <span className={`${styles.statusIndicator} ${styles.low}`}></span> Estoque Baixo
                </div>
            </div>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th style={{width: '5%'}}></th>
                            <th>Nome</th>
                            <th>Tipo</th>
                            <th>Estoque Atual</th>
                            <th>Preço de Custo</th>
                            <th>Preço de Venda</th>
                            <th>Valor Total (Custo)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {inventory.map(item => {
                            const costPrice = item.precoDeCusto || item.precoCusto || 0;
                            return (
                                <tr key={item.id}>
                                    <td>
                                        <span 
                                            title={item.status === 'ok' ? 'Estoque OK' : `Estoque Baixo (Mínimo: ${item.estoqueMinimo || 0})`}
                                            className={`${styles.statusIndicator} ${styles[item.status]}`}
                                        ></span>
                                    </td>
                                    <td>{item.nome}</td>
                                    <td>{item.tipo}</td>
                                    <td>{item.estoqueAtual || 0}</td>
                                    <td>{formatCurrency(costPrice)}</td>
                                    <td>{formatCurrency(item.precoVenda)}</td>
                                    <td>{formatCurrency(costPrice * (item.estoqueAtual || 0))}</td>
                                </tr>
                            )
                        })}
                    </tbody>
                    {/* ALTERAÇÃO 1: O <tfoot> foi completamente removido daqui. */}
                </table>
            </div>
            
            {/* ALTERAÇÃO 2: Nova seção de totais adicionada aqui, fora do tableContainer. */}
            <div className={styles.summaryContainer}>
                <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Valor Total do Estoque (a Custo)</span>
                    <span className={styles.summaryValue}>{formatCurrency(totals.totalCostValue)}</span>
                </div>
                <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Tipos de Itens (SKUs)</span>
                    <span className={styles.summaryValue}>{totals.uniqueItemCount}</span>
                </div>
                <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Total de Unidades em Estoque</span>
                    <span className={styles.summaryValue}>{totals.totalUnitCount}</span>
                </div>
            </div>
            
            <PrintFilterModal 
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onPrint={handlePrint}
            />
        </div>
    );
};

export default InventoryReportView;