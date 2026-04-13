// src/components/WhatsAppStatusIndicator.jsx
import React from 'react';
import styles from './WhatsAppStatusIndicator.module.css'; // Usaremos um CSS próprio

const WhatsAppStatusIndicator = ({ status }) => {
    let statusClass = styles.neutral;
    let statusText = status;

    switch (status) {
        case 'Conectado':
            statusClass = styles.connected;
            break;
        case 'Conectando':
        case 'Aguardando QR Code':
        case 'Verificando...':
            statusClass = styles.connecting;
            break;
        case 'Desconectado':
            statusClass = styles.disconnected;
            break;
        default:
            statusClass = styles.neutral;
            break;
    }

    return (
        <div className={`${styles.statusIndicator} ${statusClass}`}>
            <div className={styles.dot}></div>
            <span>{statusText || 'Indeterminado'}</span>
        </div>
    );
};

export default WhatsAppStatusIndicator;