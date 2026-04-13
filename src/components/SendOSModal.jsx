// src/components/SendOSModal.jsx
import React from 'react';
import styles from './SendOSModal.module.css';

const XMarkIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}> <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /> </svg>);

const SendOSModal = ({ os, onClose }) => {
    if (!os) return null;

    const handleSend = (method) => {
        alert(`Simulando: Enviando OS ${os.id} para ${os.client.name} via ${method}`);
        onClose();
    };

    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <div className={styles.header}>
                    <h2>Enviar OS: {os.id}</h2>
                    <button onClick={onClose} className={styles.closeButton}><XMarkIcon /></button>
                </div>
                <p>Selecione o método de envio para o cliente <strong>{os.client.name}</strong>.</p>
                <div className={styles.actions}>
                    <button onClick={() => handleSend('WhatsApp')} className={styles.whatsappButton}>Enviar por WhatsApp</button>
                    <button onClick={() => handleSend('E-mail')} className={styles.emailButton}>Enviar por E-mail</button>
                </div>
            </div>
        </div>
    );
};

export default SendOSModal;