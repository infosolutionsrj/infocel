// src/components/SalesHistoryModal.jsx
import React from 'react';
import styles from './SalesHistoryModal.module.css';

const XMarkIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const PrinterIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
  </svg>
);

const SalesHistoryModal = ({ isOpen, onClose, seller, sales, isLoading, onReprint }) => {
  if (!isOpen) return null;

  const totalValue = sales.reduce((acc, sale) => acc + sale.total, 0);

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <div>
            <h2>Vendas do Turno</h2>
            <p style={{ margin: 0, color: '#6b7280' }}>
              Vendedor: <strong>{seller.name}</strong>
            </p>
          </div>
          <button onClick={onClose} className={styles.closeButton}>
            <XMarkIcon />
          </button>
        </div>

        <div className={styles.tableContainer}>
          {isLoading ? (
            <p>Buscando vendas...</p>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>ID Venda</th>
                  <th>Horário</th>
                  <th>Cliente</th>
                  <th style={{ textAlign: 'right' }}>Total</th>
                  <th style={{ textAlign: 'center' }}>Ações</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => (
                  <tr key={sale.id}>
                    <td>{sale.id.substring(0, 6)}...</td>
                    <td>{new Date(sale.createdAt.seconds * 1000).toLocaleTimeString('pt-BR')}</td>
                    <td>{sale.customer.name}</td>
                    <td style={{ textAlign: 'right', fontWeight: 'bold' }}>
                      {sale.total.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      })}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button title="Reimprimir" onClick={() => onReprint(sale)}>
                        <PrinterIcon />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {!isLoading && (
          <div className={styles.footer}>
            <span>Total de Vendas: <strong>{sales.length}</strong></span>
            <span>
              Valor Total:{' '}
              <strong>
                {totalValue.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
              </strong>
            </span>
          </div>
        )}
      </div>
    </div>
  );
  // Adicione este bloco em algum lugar no final do 'return' do seu NewSaleView.jsx

<SalesHistoryModal
    isOpen={isSalesHistoryModalOpen}
    onClose={() => setIsSalesHistoryModalOpen(false)}
    storeId={storeId} // Passe as propriedades necessárias
/>
};

export default SalesHistoryModal;
