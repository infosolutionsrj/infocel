// src/views/ShiftReportView.jsx
import React from 'react';
import styles from './ShiftReportView.module.css';

const ShiftReportView = ({ setView, shift, sales, onConfirmClose }) => {
    const totalByPaymentMethod = sales.reduce((acc, sale) => {
        sale.paymentMethods.forEach(p => {
            acc[p.method] = (acc[p.method] || 0) + p.amount;
        });
        return acc;
    }, {});

    return (
        <div>
            <header className={styles.header}>
                <h1 className={styles.title}>Relatório de Fechamento de Caixa</h1>
                <div>
                    <button onClick={() => setView('new-sale')} className={`${styles.button} ${styles.backButton}`}>Voltar ao PDV</button>
                    <button onClick={onConfirmClose} className={`${styles.button} ${styles.confirmButton}`}>Confirmar Fechamento</button>
                </div>
            </header>

            <div className={styles.reportContainer}>
                <div className={styles.reportHeader}>
                    <h2>Fechamento de Caixa</h2>
                    <p><strong>Vendedor:</strong> {shift.vendedorNome}</p>
                    <p><strong>Abertura:</strong> {new Date(shift.abertoEm.seconds * 1000).toLocaleString('pt-BR')}</p>
                </div>

                <div className={styles.summarySection}>
                    <h4>Resumo por Forma de Pagamento</h4>
                    {Object.entries(totalByPaymentMethod).map(([method, total]) => (
                        <div key={method} className={styles.summaryLine}>
                            <span>{method}</span>
                            <span>{total.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</span>
                        </div>
                    ))}
                </div>

                <div className={styles.summaryLine}>
                    <span>Fundo de Troco (Abertura):</span>
                    <span>{shift.valorAbertura.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</span>
                </div>
                 <div className={styles.summaryLine}>
                    <span>Total de Vendas no Turno:</span>
                    <span>{shift.totalVendas.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</span>
                </div>
                 <div className={`${styles.summaryLine} ${styles.totalLine}`}>
                    <span>Total em Caixa:</span>
                    <span>{(shift.valorAbertura + shift.totalVendas).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</span>
                </div>
            </div>
        </div>
    );
};

export default ShiftReportView;