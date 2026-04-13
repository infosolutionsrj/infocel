// src/components/BlockedStoreModal.jsx

import React from 'react';
import styles from './BlockedStoreModal.module.css';
// ✅ CORREÇÃO: Importando da biblioteca 'Font Awesome' (fa), que é mais universal
import { FaExclamationTriangle, FaExternalLinkAlt } from 'react-icons/fa';

const BlockedStoreModal = ({ invoiceUrl }) => {
    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                {/* ✅ CORREÇÃO: Usando o ícone do Font Awesome */}
                <FaExclamationTriangle size={48} className={styles.icon} />
                <h1 className={styles.title}>Acesso Bloqueado</h1>
                <p className={styles.message}>
                    A sua loja encontra-se bloqueada por falta de pagamento.
                </p>
                <p className={styles.message}>
                    Para regularizar a situação e liberar o acesso ao sistema, por favor, efetue o pagamento da sua mensalidade.
                </p>
                {invoiceUrl ? (
                    <a 
                        href={invoiceUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className={styles.actionButton}
                    >
                        Pagar Fatura Pendente
                        {/* ✅ CORREÇÃO: Usando o ícone do Font Awesome */}
                        <FaExternalLinkAlt size={16} />
                    </a>
                ) : (
                    <p className={styles.supportMessage}>
                        Não foi encontrada uma fatura pendente. Por favor, entre em contato com o suporte.
                    </p>
                )}
            </div>
        </div>
    );
};

export default BlockedStoreModal;