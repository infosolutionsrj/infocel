// src/components/DemoLimitModal.jsx - VERSÃO CORRIGIDA

import React from 'react';
// ▼▼▼ CORREÇÃO APLICADA AQUI ▼▼▼
// Alterado o nome do ficheiro de estilos para um que já existe no seu projeto.
import styles from './BlockedStoreModal.module.css'; 

const DemoLimitModal = ({ isOpen, reason }) => {
    if (!isOpen) return null;

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <h2>Período de Demonstração Expirou</h2>
                <p>
                    A sua loja atingiu o {reason}.
                </p>
                <p>
                    Para continuar a usar o sistema e desbloquear todas as funcionalidades, por favor entre em contato com o nosso suporte para ativar o seu plano.
                </p>
                <p>
                    <strong>Contato:</strong> seu.email@provedor.com
                </p>
                 {/* Opcional: Adicionar um botão de logout ou de contato */}
            </div>
        </div>
    );
};

export default DemoLimitModal;