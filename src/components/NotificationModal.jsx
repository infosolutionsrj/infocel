// src/components/NotificationModal.jsx
import React from 'react';
import styles from './NotificationModal.module.css';
import { LuX } from 'react-icons/lu';

const NotificationModal = ({ notification, onClose }) => {
    return (
        <div className={styles.overlay}>
            <div className={styles.modal}>
                <header className={styles.header}>
                    <h2>{notification.subject}</h2>
                    <button onClick={onClose} className={styles.closeButton}><LuX /></button>
                </header>
                <div 
                    className={styles.body}
                    dangerouslySetInnerHTML={{ __html: notification.body }} 
                />
            </div>
        </div>
    );
};

export default NotificationModal;