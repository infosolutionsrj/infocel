import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { doc, updateDoc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import styles from './LowStockModal.module.css';

const LowStockModal = ({ isOpen, onClose, items, storeId, onRefreshData }) => {
  const [updatedQuantities, setUpdatedQuantities] = useState({});
  const [loadingItems, setLoadingItems] = useState({});

  // Reseta as quantidades editadas sempre que a lista de itens mudar
  useEffect(() => {
    setUpdatedQuantities({});
  }, [items]);

  if (!isOpen) return null;

  const handleQuantityChange = (itemId, value) => {
    setUpdatedQuantities(prev => ({
      ...prev,
      [itemId]: value
    }));
  };

  const handleSave = async (itemId) => {
    const newQuantity = updatedQuantities[itemId];
    if (newQuantity === undefined || newQuantity === '' || isNaN(parseInt(newQuantity))) {
      toast.error('Por favor, insira uma quantidade válida.');
      return;
    }

    setLoadingItems(prev => ({ ...prev, [itemId]: true }));
    const toastId = toast.loading('Salvando alteração...');

    try {
      const itemRef = doc(db, 'lojas', storeId, 'inventory', itemId);
      await updateDoc(itemRef, {
        estoqueAtual: parseInt(newQuantity)
      });
      toast.success('Estoque atualizado com sucesso!', { id: toastId });
      
      // Limpa a quantidade editada para este item
      setUpdatedQuantities(prev => {
        const newState = { ...prev };
        delete newState[itemId];
        return newState;
      });

      // Pede para o Dashboard atualizar os dados
      onRefreshData();

    } catch (error) {
      console.error("Erro ao atualizar estoque: ", error);
      toast.error('Falha ao atualizar o estoque.', { id: toastId });
    } finally {
      setLoadingItems(prev => ({ ...prev, [itemId]: false }));
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <header className={styles.header}>
          <h2>Itens com Estoque Baixo</h2>
          <button onClick={onClose} className={styles.closeButton}>&times;</button>
        </header>
        <div className={styles.content}>
          {items.length > 0 ? (
            <ul className={styles.itemList}>
              {items.map(item => (
                <li key={item.id} className={styles.item}>
                  <span className={styles.itemName}>{item.nome}</span>
                  <div className={styles.actions}>
                    <span className={styles.currentStock}>
                      Atual: {item.estoqueAtual} / Mín: {item.estoqueMinimo}
                    </span>
                    <input
                      type="number"
                      className={styles.quantityInput}
                      placeholder="Nova Qtde."
                      value={updatedQuantities[item.id] || ''}
                      onChange={(e) => handleQuantityChange(item.id, e.target.value)}
                      disabled={loadingItems[item.id]}
                    />
                    <button
                      className={styles.saveButton}
                      onClick={() => handleSave(item.id)}
                      disabled={loadingItems[item.id] || updatedQuantities[item.id] === undefined}
                    >
                      {loadingItems[item.id] ? '...' : 'Salvar'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nenhum item com estoque baixo no momento.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LowStockModal;