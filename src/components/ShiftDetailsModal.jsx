import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { collection, query, where, getDocs, documentId } from 'firebase/firestore';
import styles from './ShiftDetailsModal.module.css';
import InputField from './InputField';
import { useAuth } from '../contexts/AuthContext'; // ✅ 1. IMPORTAR O useAuth

// Função para dividir um array em pedaços menores (chunks)
const chunkArray = (array, size) => {
    const chunked_arr = [];
    for (let i = 0; i < array.length; i += size) {
        chunked_arr.push(array.slice(i, i + size));
    }
    return chunked_arr;
};

// ✅ 2. REMOVER O storeId DAS PROPS
const ShiftDetailsModal = ({ isOpen, onClose, shift, onConfirmClose }) => {
    const { currentStore } = useAuth(); // ✅ 3. OBTER A LOJA (E O ID) DO CONTEXTO
    const storeId = currentStore?.id;

    const [salesDetails, setSalesDetails] = useState([]);
    const [groupedSales, setGroupedSales] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [finalAmount, setFinalAmount] = useState('');
    const [soldProducts, setSoldProducts] = useState([]);

    useEffect(() => {
        if (isOpen) {
            setFinalAmount('');
            setSalesDetails([]);
            setGroupedSales({});
            setSoldProducts([]);
            setIsLoading(true); // Começa a carregar quando abre
        }

        if (!isOpen || !shift?.vendas || shift.vendas.length === 0 || !storeId) {
            if (isOpen) setIsLoading(false);
            return;
        }

        const fetchSalesDetails = async () => {
            try {
                const salesIds = shift.vendas;
                const idChunks = chunkArray(salesIds, 10);

                const salesPromises = idChunks.map(chunk => {
                    const salesRef = collection(db, 'lojas', storeId, 'sales');
                    const salesQuery = query(salesRef, where(documentId(), 'in', chunk));
                    return getDocs(salesQuery);
                });
                
                const snapshots = await Promise.all(salesPromises);
                
                const salesFromDb = [];
                snapshots.forEach(snapshot => {
                    snapshot.docs.forEach(doc => {
                        salesFromDb.push({ id: doc.id, ...doc.data() });
                    });
                });

                setSalesDetails(salesFromDb);

            } catch (error) {
                console.error("Erro ao buscar detalhes das vendas:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchSalesDetails();
    }, [isOpen, shift, storeId]);

    useEffect(() => {
        const paymentGroups = {};
        salesDetails.forEach(sale => {
            (sale.paymentMethods || []).forEach(pm => {
                const methodName = pm.method || 'Indefinido';
                if (!paymentGroups[methodName]) {
                    paymentGroups[methodName] = 0;
                }
                paymentGroups[methodName] += pm.amount;
            });
        });
        setGroupedSales(paymentGroups);

        const productSummary = {};
        salesDetails.forEach(sale => {
            (sale.items || []).forEach(item => {
                const name = item.name; 
                const quantity = item.quantity || 0;
                if (!productSummary[name]) {
                    productSummary[name] = 0;
                }
                productSummary[name] += quantity;
            });
        });
        
        const productsArray = Object.keys(productSummary).map(name => ({
            name: name,
            quantity: productSummary[name]
        }));
        setSoldProducts(productsArray);

    }, [salesDetails]);

    if (!isOpen || !shift) return null;

    const totalVendas = Object.values(groupedSales).reduce((acc, val) => acc + val, 0);
    const valorInicial = shift.valorInicial || 0;
    const totalEsperado = valorInicial + totalVendas;
    
    const formatCurrency = (value) => (value != null ? value : 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    const formatTimestamp = (timestamp) => (timestamp && timestamp.toDate) ? timestamp.toDate().toLocaleString('pt-BR') : 'N/A';

    return (
        <>
            <div className={`${styles.overlay} no-print`} onClick={onClose}>
                <div className={`${styles.modal} ${styles.scrollable}`} onClick={e => e.stopPropagation()}>
                    <div className={styles.header}>
                        <h3>Resumo de Fechamento de Caixa</h3>
                        <button onClick={onClose} className={styles.closeButton}>&times;</button>
                    </div>
                    {/* ✅ 4. CORRIGIR O NOME DA PROPRIEDADE PARA 'operadorNome' */}
                    <p className={styles.subHeader}>Operador: <strong>{shift?.operadorNome || 'N/A'}</strong></p>
                    
                    <div className={styles.content}>
                        {isLoading ? <p>A carregar detalhes do turno...</p> : (
                            <>
                                <div className={styles.summarySection}>
                                    <h4>Resumo Financeiro</h4>
                                    <div className={styles.summaryLine}><span>Fundo de Troco (Inicial)</span> <span>{formatCurrency(valorInicial)}</span></div>
                                    <div className={styles.summaryLine}><span>Total de Vendas no Turno</span> <span>{formatCurrency(totalVendas)}</span></div>
                                    <div className={`${styles.summaryLine} ${styles.total}`}><span>Total Esperado em Caixa</span> <span>{formatCurrency(totalEsperado)}</span></div>
                                </div>
                                <div className={styles.summarySection}>
                                    <h4>Vendas por Forma de Pagamento</h4>
                                    {Object.keys(groupedSales).length > 0 ? Object.entries(groupedSales).map(([method, total]) => (
                                        <div key={method} className={styles.summaryLine}><span>{method}</span> <span>{formatCurrency(total)}</span></div>
                                    )) : <p>Nenhuma venda registada neste turno.</p>}
                                </div>
                                <div className={styles.summarySection}>
                                    <h4>Produtos Vendidos no Turno</h4>
                                    {soldProducts.length > 0 ? soldProducts.map(product => (
                                        <div key={product.name} className={styles.summaryLine}><span>{product.quantity}x {product.name}</span></div>
                                    )) : <p>Nenhum produto vendido neste turno.</p>}
                                </div>
                                {onConfirmClose &&
                                    <div className={styles.finalAmount}>
                                        <InputField
                                            label="Valor Final Contado em Caixa (R$)"
                                            type="number"
                                            placeholder="0,00"
                                            value={finalAmount}
                                            onChange={(e) => setFinalAmount(e.target.value)}
                                        />
                                    </div>
                                }
                            </>
                        )}
                    </div>
                    <div className={styles.footer}>
                        <button className={styles.printButton} onClick={() => window.print()}>Imprimir</button>
                        {onConfirmClose &&
                            <button className={styles.confirmButton} onClick={() => onConfirmClose(parseFloat(finalAmount) || 0)}>Confirmar Fecho</button>
                        }
                    </div>
                </div>
            </div>

            <div className="printable-container">
                <h2>Relatório de Fechamento de Caixa</h2>
                {/* ✅ 4. CORRIGIR O NOME DA PROPRIEDADE PARA 'operadorNome' na impressão também */}
                <p><span>Operador:</span> <span>{shift?.operadorNome || 'N/A'}</span></p>
                <p><span>Abertura:</span> <span>{formatTimestamp(shift?.abertoEm)}</span></p>
                <p><span>Fechamento:</span> <span>{formatTimestamp(shift?.fechadoEm)}</span></p>
                <hr />
                <h3>Resumo Financeiro</h3>
                <p><span>Fundo de Troco (Inicial):</span> <span>{formatCurrency(valorInicial)}</span></p>
                <p><span>Total de Vendas no Turno:</span> <span>{formatCurrency(totalVendas)}</span></p>
                <p><span>Total Esperado em Caixa:</span> <span>{formatCurrency(totalEsperado)}</span></p>
                <hr />
                <h3>Vendas por Forma de Pagamento</h3>
                {Object.entries(groupedSales).map(([method, total]) => (
                    <p key={method}><span>{method}:</span> <span>{formatCurrency(total)}</span></p>
                ))}
                <hr />
                <h3>Produtos Vendidos</h3>
                {soldProducts.map(product => (
                    <p key={product.name}><span>{product.quantity}x {product.name}</span></p>
                ))}
            </div>
        </>
    );
};

export default ShiftDetailsModal;