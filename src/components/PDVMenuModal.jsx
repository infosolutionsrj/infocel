// src/components/PDVMenuModal.jsx
import React, { useState } from 'react';
import styles from './PDVMenuModal.module.css';
import InputField from './InputField';

const XMarkIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>);

const PDVMenuModal = ({ isOpen, onClose, seller, onApplyDiscount, onListSales, onCloseShift }) => {
    const [discountType, setDiscountType] = useState('fixed');
    const [discountValue, setDiscountValue] = useState(0);

    if (!isOpen) return null;

    const handleApplyClick = () => {
        onApplyDiscount({ type: discountType, value: parseFloat(discountValue) || 0 });
    };

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div className={styles.header}>
                    <h2>Menu do Caixa</h2>
                    <button onClick={onClose} className={styles.closeButton}><XMarkIcon /></button>
                </div>
                <div className={styles.sellerBox}>
                    <p style={{margin: 0, fontSize: '0.875rem', color: '#6b7280'}}>Vendedor no Caixa</p>
                    <p style={{margin: 0, fontSize: '1.25rem', fontWeight: 'bold'}}>{seller.name}</p>
                </div>
                <div>
                    <label style={{display: 'block', marginBottom: '0.5rem', fontWeight: '500'}}>Aplicar Desconto</label>
                    <div className={styles.discountToggle}>
                        <button onClick={() => setDiscountType('fixed')} className={discountType === 'fixed' ? styles.active : ''}>R$</button>
                        <button onClick={() => setDiscountType('percentage')} className={discountType === 'percentage' ? styles.active : ''}>%</button>
                    </div>
                    <div className={styles.discountApply}>
                        <InputField placeholder="0" type="number" value={discountValue} onChange={e => setDiscountValue(e.target.value)} />
                        <button onClick={handleApplyClick} className={styles.applyButton}>Aplicar</button>
                    </div>
                </div>
                <button onClick={onListSales} className={styles.menuOption}>Listar Minhas Vendas</button>
                <button onClick={onCloseShift} className={styles.menuOption}>Fechar Caixa</button>
            </div>
        </div>
    );
};

export default PDVMenuModal;