import React, { useState, useEffect } from 'react';
import styles from './FormModal.module.css';

const PaymentMethodFormModal = ({ isOpen, onClose, onSave, initialData }) => {
    const [name, setName] = useState('');

    useEffect(() => {
        if (isOpen) {
            setName(initialData ? initialData.name : '');
        }
    }, [initialData, isOpen]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (name.trim() === '') {
            alert('O nome não pode estar em branco.');
            return;
        }
        onSave({ name });
    };

    if (!isOpen) return null;

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <h2>{initialData ? 'Editar Forma de Pagamento' : 'Nova Forma de Pagamento'}</h2>
                <form onSubmit={handleSubmit}>
                    <div className={styles.formGroup}>
                        <label htmlFor="name">Nome</label>
                        <input
                            id="name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Ex: Cartão de Crédito"
                            autoFocus
                        />
                    </div>
                    <div className={styles.modalActions}>
                        <button type="button" onClick={onClose} className={`${styles.modalButton} ${styles.cancelButton}`}>
                            Cancelar
                        </button>
                        <button type="submit" className={`${styles.modalButton} ${styles.confirmButton}`}>
                            Salvar
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PaymentMethodFormModal;