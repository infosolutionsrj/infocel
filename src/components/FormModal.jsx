// src/components/FormModal.jsx (VERSÃO CORRIGIDA E REUTILIZÁVEL)
import React, { useState, useEffect } from 'react';
import styles from './FormModal.module.css';
import InputField from './InputField';

const XMarkIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>);

const FormModal = ({ isOpen, onClose, onSave, item, title, placeholder }) => {
    const [name, setName] = useState('');

    useEffect(() => {
        if (isOpen) {
            setName(item ? item.name : '');
        }
    }, [item, isOpen]);

    if (!isOpen) return null;

    const handleSave = () => {
        if (!name.trim()) {
            alert('O nome não pode estar vazio.'); // Use toast para uma melhor UX
            return;
        }
        onSave({ ...item, name });
    };

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div className={styles.header}>
                    <h2>{item ? `Editar ${title}` : `Nova ${title}`}</h2>
                    <button onClick={onClose} className={styles.closeButton}><XMarkIcon /></button>
                </div>
                <InputField 
                    label="Nome" 
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={placeholder || `Ex: Dinheiro`}
                />
                <div className={styles.footer}>
                    <button onClick={onClose} className={styles.cancelButton}>Cancelar</button>
                    <button onClick={handleSave} className={styles.saveButton}>Salvar</button>
                </div>
            </div>
        </div>
    );
};

export default FormModal;