import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../firebaseConfig';
import { collection, query, where, documentId, getDocs } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import styles from './ClosingDetailsModal.module.css'; // Criaremos este CSS a seguir

const ClosingDetailsModal = ({ isOpen, onClose, shift }) => {
    const { currentStore } = useAuth();
    const [salesDetails, setSalesDetails] = useState([]);
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        if (!isOpen || !shift?.vendas || shift.vendas.length === 0) {
            setSalesDetails([]);
            return;
        }

        const fetchSalesDetails = async () => {
            setIsLoading(true);
            try {
                const salesRef = collection(db, 'lojas', currentStore.id, 'sales');
                const q = query(salesRef, where(documentId(), 'in', shift.vendas));
                const snapshot = await getDocs(q);
                const salesData = snapshot.docs.map(doc => doc.data());
                setSalesDetails(salesData);
            } catch (error) {
                console.error("Erro ao buscar detalhes das vendas:", error);
            } finally {
                setIsLoading(false);
            }
        };

        fetchSalesDetails();
    }, [isOpen, shift, currentStore]);

    const groupedSales = useMemo(() => {
        const groups = {};
        salesDetails.forEach(sale => {
            let paymentMethodName = 'Pagamento Misto';
            if (sale.paymentMethods && sale.paymentMethods.length === 1) {
                paymentMethodName = sale.paymentMethods[0].method;
            }

            if (!groups[paymentMethodName]) {
                groups[paymentMethodName] = { sales: [], total: 0 };
            }
            groups[paymentMethodName].sales.push(sale);
            groups[paymentMethodName].total += sale.total;
        });
        return groups;
    }, [salesDetails]);

    if (!isOpen) return null;

    const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={e => e.stopPropagation()}>
                <div className={styles.header}>
                    <h2>Detalhes do Fechamento de Caixa</h2>
                    <button onClick={onClose} className={styles.closeButton}>&times;</button>
                </div>
                <div className={styles.content}>
                    {isLoading ? (
                        <p>A carregar detalhes das vendas...</p>
                    ) : Object.keys(groupedSales).length === 0 ? (
                        <p>Nenhuma venda encontrada para este fechamento.</p>
                    ) : (
                        Object.entries(groupedSales).map(([method, group]) => (
                            <div key={method} className={styles.paymentGroup}>
                                <div className={styles.groupHeader}>
                                    <h3>{method}</h3>
                                    <span>{formatCurrency(group.total)}</span>
                                </div>
                                {group.sales.map((sale, index) => (
                                    <div key={index} className={styles.sale}>
                                        <div className={styles.saleHeader}>
                                            <span>Cupom: {sale.cupomNumber}</span>
                                            <span>Total: {formatCurrency(sale.total)}</span>
                                        </div>
                                        <ul className={styles.itemList}>
                                            {sale.items.map((item, itemIndex) => (
                                                <li key={itemIndex}>
                                                    <span>{item.quantity}x {item.name}</span>
                                                    <span>{formatCurrency(item.price * item.quantity)}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default ClosingDetailsModal;