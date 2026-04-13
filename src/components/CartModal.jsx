// src/components/CartModal.jsx

import React from 'react';
import styles from '../views/PublicCatalogView.module.css'; // Reutilizaremos o mesmo CSS

// Ícones para os controles do carrinho
const PlusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="16" height="16"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" /></svg>;
const MinusIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="16" height="16"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 12h-15" /></svg>;
const TrashIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="20" height="20"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.134-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.067-2.09.92-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>;


const CartModal = ({ isOpen, onClose, cartItems, onUpdateQuantity, onRemoveItem, onFinalizeOrder, themeColor }) => {
    if (!isOpen) return null;

    const total = cartItems.reduce((acc, item) => acc + item.precoVenda * item.quantity, 0);

    return (
        <div className={styles.modalOverlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
                <div className={styles.modalHeader}>
                    <h2>Sacola de Compras</h2>
                    <button onClick={onClose} className={styles.closeButton}>&times;</button>
                </div>
                
                <div className={styles.modalBody}>
                    {cartItems.length === 0 ? (
                        <p>Sua sacola está vazia.</p>
                    ) : (
                        cartItems.map(item => (
                            <div key={item.id} className={styles.cartItem}>
                                <img src={item.imageUrl || 'https://via.placeholder.com/80'} alt={item.nome} className={styles.cartItemImage} />
                                <div className={styles.cartItemInfo}>
                                    <h3>{item.nome}</h3>
                                    <p>{(item.precoVenda).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                                </div>
                                <div className={styles.cartItemControls}>
                                    <div className={styles.quantityControl}>
                                        <button onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}><MinusIcon /></button>
                                        <span>{item.quantity}</span>
                                        <button onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}><PlusIcon /></button>
                                    </div>
                                    <button onClick={() => onRemoveItem(item.id)} className={styles.removeItemButton}><TrashIcon /></button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {cartItems.length > 0 && (
                    <div className={styles.modalFooter}>
                        <div className={styles.totalPrice}>
                            <span>Total:</span>
                            <span>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                        </div>
                        <button 
                            className={styles.finalizeButton} 
                            style={{ backgroundColor: themeColor }}
                            onClick={onFinalizeOrder}
                        >
                            Finalizar Pedido
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

export default CartModal;