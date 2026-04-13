// src/components/PaymentHistoryModal.jsx - VERSÃO COM A FORMATAÇÃO DE DATA DEFINITIVA

import React, { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import styles from './PaymentHistoryModal.module.css';
import { LuX, LuLoader } from 'react-icons/lu';

const PaymentHistoryModal = ({
    store,
    onClose,
    getPaymentsCallable,
    markAsPaidCallable,
    onPaymentUpdated
}) => {
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);

    const fetchPayments = useCallback(async () => {
        if (!getPaymentsCallable) {
            toast.error("Função para buscar pagamentos não foi fornecida.");
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const result = await getPaymentsCallable({ storeId: store.id });
            setPayments(result.data);
        } catch (error) {
            console.error("Erro ao buscar pagamentos:", error);
            toast.error(error.message || "Não foi possível carregar o histórico de pagamentos.");
        } finally {
            setLoading(false);
        }
    }, [store.id, getPaymentsCallable]);

    useEffect(() => {
        fetchPayments();
    }, [fetchPayments]);

    const handleMarkAsPaid = async (paymentId) => {
        if (!window.confirm("Tem a certeza de que deseja marcar esta fatura como paga?")) {
            return;
        }
        setUpdatingId(paymentId);
        try {
            await markAsPaidCallable({ storeId: store.id, paymentId });
            toast.success("Fatura atualizada com sucesso!");
            
            if (onPaymentUpdated) {
                onPaymentUpdated();
            }
            
            await fetchPayments();
        } catch (error) {
            console.error("Erro ao quitar fatura:", error);
            toast.error(error.message || "Não foi possível quitar a fatura.");
        } finally {
            setUpdatingId(null);
        }
    };
    
    // ✅ =================================================================
    // CORREÇÃO DEFINITIVA APLICADA AQUI
    // =================================================================
    const formatDate = (date) => {
        if (!date) return '—';
    
        let jsDate;
        
        // 1. Verifica se a data é um objeto com a propriedade `_seconds` (formato do Firebase Functions)
        if (date && typeof date._seconds === 'number') {
            jsDate = new Date(date._seconds * 1000);
        }
        // 2. Verifica se é um objeto Timestamp do Firestore (se os dados vierem do frontend)
        else if (typeof date.toDate === 'function') {
            jsDate = date.toDate();
        }
        // 3. Tenta converter qualquer outra coisa (como uma string de data)
        else {
            jsDate = new Date(date);
        }
    
        // Garante que a data é válida antes de tentar formatar
        if (isNaN(jsDate.getTime())) {
            return 'Data Inválida';
        }
    
        return format(jsDate, 'dd/MM/yyyy');
    };

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                <button onClick={onClose} className={styles.closeButton}><LuX /></button>
                <h2 className={styles.title}>Histórico de Pagamentos de: {store.name}</h2>

                {loading ? (
                    <p>A carregar histórico...</p>
                ) : (
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Vencimento</th>
                                <th>Data Pag.</th>
                                <th>Status</th>
                                <th>Ação</th>
                            </tr>
                        </thead>
                        <tbody>
                            {payments.map(payment => (
                                <tr key={payment.id}>
                                    <td>{formatDate(payment.dueDate)}</td>
                                    <td>{formatDate(payment.paymentDate)}</td>
                                    <td>
                                        <span className={payment.status === 'paid' ? styles.statusPaid : styles.statusPending}>
                                            {payment.status === 'paid' ? 'Pago' : 'Pendente'}
                                        </span>
                                    </td>
                                    <td>
                                        {payment.status === 'pending' && (
                                            <button 
                                                className={styles.actionButton} 
                                                onClick={() => handleMarkAsPaid(payment.id)}
                                                disabled={updatingId === payment.id}
                                            >
                                                {updatingId === payment.id ? (
                                                    <LuLoader className={styles.spinner} />
                                                ) : (
                                                    'Marcar como Pago'
                                                )}
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
                {payments.length === 0 && !loading && <p>Nenhum histórico de pagamento encontrado.</p>}
            </div>
        </div>
    );
};

export default PaymentHistoryModal;