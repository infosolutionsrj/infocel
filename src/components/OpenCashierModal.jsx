import React, { useState } from 'react';
import InputField from './InputField';
import styles from './OpenCashierModal.module.css';

const OpenCashierModal = ({ isOpen, onClose, onOpen, isOpeningAllowed }) => { // 1. Adiciona a nova propriedade
    const [initialAmount, setInitialAmount] = useState('');

    if (!isOpen) return null;

    const handleOpen = () => {
        onOpen(parseFloat(initialAmount) || 0);
    };

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <h2>Abrir Caixa</h2>
                <p>Para iniciar as vendas, por favor, informe o valor inicial do fundo de troco.</p>
                <InputField
                    label="Fundo de Troco (R$)"
                    type="number"
                    value={initialAmount}
                    onChange={(e) => setInitialAmount(e.target.value)}
                    placeholder="0,00"
                />
                <div className={styles.modalActions}>
                    <button onClick={onClose} className={`${styles.modalButton} ${styles.cancelButton}`}>Cancelar</button>
                    {/* 2. O botão agora fica desativado e muda de texto se os dados não estiverem prontos */}
                    <button 
                        onClick={handleOpen} 
                        className={`${styles.modalButton} ${styles.confirmButton}`}
                        disabled={!isOpeningAllowed}
                    >
                        {isOpeningAllowed ? 'Abrir Caixa' : 'Aguarde...'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OpenCashierModal;