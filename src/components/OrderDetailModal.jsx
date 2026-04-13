// src/components/OrderDetailModal.jsx - NOVO ARQUIVO

import React from 'react';
import styles from '../views/PublicCatalogView.module.css';

const OrderDetailModal = ({ isOpen, onClose, order }) => {
    if (!isOpen || !order) return null;

    const getStatusLabel = (status) => {
        switch (status) {
            case 'pending': return { text: 'Pendente', color: '#f59e0b' };
            case 'confirmed': return { text: 'Confirmado', color: '#22c55e' };
            case 'cancelled': return { text: 'Cancelado', color: '#ef4444' };
            case 'completed': return { text: 'Finalizado', color: '#6b7280' };
            default: return { text: status, color: '#6b7280' };
        }
    };
    
    const statusInfo = getStatusLabel(order.status);

    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2>Detalhes do Pedido</h2>
                    <button onClick={onClose} className={styles.closeButton}>&times;</button>
                </div>
                <div className={styles.modalBody}>
                    <p><strong>Data:</strong> {order.createdAt?.toDate().toLocaleString('pt-BR')}</p>
                    <p><strong>Status:</strong> <span style={{ color: statusInfo.color, fontWeight: 'bold' }}>{statusInfo.text}</span></p>
                    <hr className={styles.divider} />
                    <h4>Itens:</h4>
                    {order.items.map((item, index) => (
                        <div key={index} className={styles.cartItem}>
                            <div className={styles.cartItemInfo}>
                                <h3>{item.quantity}x {item.itemName}</h3>
                                <p>{(item.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                            </div>
                        </div>
                    ))}
                    <hr className={styles.divider} />
                    <div className={styles.totalPrice}>
                        <span>Total do Pedido:</span>
                        <span>{(order.total || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default OrderDetailModal;