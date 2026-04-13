// src/components/UpcomingInvoiceCard.jsx - (VERSÃO COM ESTRUTURA PARA NOVO LAYOUT)

import React from 'react';
import styles from './UpcomingInvoiceCard.module.css';
import { formatDate } from '../utils/formatters';
import { LuBadgeDollarSign, LuFileWarning } from 'react-icons/lu';

const UpcomingInvoiceCard = ({ invoices }) => {
    if (!invoices || invoices.length === 0) {
        return (
            <div className={`${styles.card} ${styles.noInvoices}`}>
                <h2 className={styles.title}>Próximas Faturas</h2>
                <p>Nenhuma fatura pendente encontrada.</p>
            </div>
        );
    }

    return (
        <div className={styles.card}>
            <h2 className={styles.title}>Próximas Faturas</h2>
            <ul className={styles.invoiceList}>
                {invoices.map(invoice => {
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);

                    let dueDate = new Date();
                    if (invoice.dueDate && typeof invoice.dueDate.toDate === 'function') {
                        dueDate = invoice.dueDate.toDate();
                    } else if (invoice.dueDate && invoice.dueDate._seconds) {
                        dueDate = new Date(invoice.dueDate._seconds * 1000);
                    }
                    dueDate.setHours(0, 0, 0, 0);

                    const timeDiff = dueDate.getTime() - today.getTime();
                    const daysUntilDue = Math.round(timeDiff / (1000 * 3600 * 24));

                    const isUrgent = daysUntilDue >= 0 && daysUntilDue <= 10;
                    const isOverdue = daysUntilDue < 0;

                    let daysText;
                    if (isOverdue) {
                        daysText = `(Vencida há ${Math.abs(daysUntilDue)} dias)`;
                    } else if (daysUntilDue === 0) {
                        daysText = `(Vence hoje)`;
                    } else if (daysUntilDue === 1) {
                        daysText = `(Vence em 1 dia)`;
                    } else {
                        daysText = `(Vence em ${daysUntilDue} dias)`;
                    }

                    return (
                        // O layout deste item será controlado pelo CSS
                        <li key={invoice.id} className={`${styles.invoiceItem} ${isUrgent ? styles.urgent : ''} ${isOverdue ? styles.overdue : ''}`}>
                            {/* Div para o conteúdo de texto */}
                            <div className={styles.invoiceInfo}>
                                <span className={styles.invoiceDescription}>Mensalidade do Sistema</span>
                                <span className={styles.dueDate}>
                                    {(isUrgent || isOverdue) && <LuFileWarning />}
                                    Vence em: <strong>{formatDate(invoice.dueDate)}</strong> {daysText}
                                </span>
                            </div>
                            {/* Botão de pagamento */}
                            <a href={invoice.invoiceUrl} target="_blank" rel="noopener noreferrer" className={styles.payButton}>
                                <LuBadgeDollarSign size={16} />
                                Pagar
                            </a>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
};

export default UpcomingInvoiceCard;