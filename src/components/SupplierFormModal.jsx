// src/components/SupplierFormModal.jsx (VERSÃO FINAL COM MÁSCARAS)

import React, { useState, useEffect } from 'react';
import styles from './FormModal.module.css';
// ✅ 1. Importar o componente de máscara
import { IMaskInput } from 'react-imask';

const SupplierFormModal = ({ isOpen, onClose, onSave, initialData }) => {
    const [supplier, setSupplier] = useState({ name: '', contactPerson: '', phone: '', email: '', cnpj: '' });

    useEffect(() => {
        if (isOpen) {
            setSupplier(initialData ? initialData : { name: '', contactPerson: '', phone: '', email: '', cnpj: '' });
        }
    }, [initialData, isOpen]);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setSupplier(prev => ({ ...prev, [name]: value }));
    };

    // Função para lidar com as máscaras. O onAccept já nos dá o valor limpo.
    const handleMaskedChange = (value, name) => {
        setSupplier(prev => ({ ...prev, [name]: value }));
    }

    const handleSubmit = (e) => {
        e.preventDefault();
        if (supplier.name.trim() === '') {
            alert('O nome do fornecedor é obrigatório.'); // Para uma melhor UX, substitua por um toast
            return;
        }
        onSave(supplier);
    };

    if (!isOpen) return null;

    // ✅ 2. Máscara dinâmica para CPF ou CNPJ
    const cpfCnpjMask = [
        { mask: '000.000.000-00', maxLength: 11 },
        { mask: '00.000.000/0000-00' }
    ];

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
                <h2>{initialData ? 'Editar Fornecedor' : 'Novo Fornecedor'}</h2>
                <form onSubmit={handleSubmit}>
                    <div className={styles.formGroup}>
                        <label>Nome do Fornecedor*</label>
                        <input name="name" value={supplier.name} onChange={handleChange} autoFocus />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Pessoa de Contato</label>
                        <input name="contactPerson" value={supplier.contactPerson} onChange={handleChange} />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Telefone</label>
                        {/* ✅ 3. Substituir o input normal pelo IMaskInput */}
                        <IMaskInput
                            mask="(00) 00000-0000"
                            name="phone"
                            value={supplier.phone}
                            onAccept={(value) => handleMaskedChange(value, 'phone')}
                            placeholder="(22) 98171-4165"
                        />
                    </div>
                    <div className={styles.formGroup}>
                        <label>Email</label>
                        <input type="email" name="email" value={supplier.email} onChange={handleChange} />
                    </div>
                     <div className={styles.formGroup}>
                        <label>CNPJ / CPF</label>
                        {/* ✅ 4. Substituir o input normal pelo IMaskInput com a máscara dinâmica */}
                        <IMaskInput
                            mask={cpfCnpjMask}
                            name="cnpj"
                            value={supplier.cnpj}
                            onAccept={(value) => handleMaskedChange(value, 'cnpj')}
                            placeholder="00.000.000/0000-00"
                        />
                    </div>
                    <div className={styles.modalActions}>
                        <button type="button" onClick={onClose} className={`${styles.modalButton} ${styles.cancelButton}`}>Cancelar</button>
                        <button type="submit" className={`${styles.modalButton} ${styles.confirmButton}`}>Salvar</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SupplierFormModal;