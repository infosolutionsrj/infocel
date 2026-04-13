import React from 'react';
import styles from './PrintFilterModal.module.css';

const PrintFilterModal = ({ isOpen, onClose, onPrint }) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h2 className={styles.title}>Opções de Impressão</h2>
        <p className={styles.description}>
          Selecione quais itens você deseja incluir no relatório de impressão.
        </p>
        <div className={styles.buttonGroup}>
          <button onClick={() => onPrint('ok')} className={styles.button}>
            Apenas Estoque OK
          </button>
          <button onClick={() => onPrint('low')} className={styles.button}>
            Apenas Estoque Baixo
          </button>
          <button onClick={() => onPrint('all')} className={`${styles.button} ${styles.primary}`}>
            Imprimir Todos os Itens
          </button>
        </div>
        <button onClick={onClose} className={styles.closeButton}>
          Cancelar
        </button>
      </div>
    </div>
  );
};

export default PrintFilterModal;