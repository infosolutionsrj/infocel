// src/views/PurchaseListView.jsx - VERSÃO COM AJUSTE PARA RESPONSIVIDADE

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs, doc, deleteDoc, query, orderBy } from 'firebase/firestore'; // Adicionado orderBy
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './PurchaseListView.module.css';
import { useAuth } from '../contexts/AuthContext.jsx';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu'; // Ícones padronizados

const PurchaseListView = () => {
  const { currentStore } = useAuth();
  const storeId = currentStore?.id;

  const [purchaseList, setPurchaseList] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  const fetchPurchases = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const purchasesRef = collection(db, 'lojas', storeId, 'purchases');
      // Adicionado ordenação para mostrar as compras mais recentes primeiro
      const q = query(purchasesRef, orderBy('createdAt', 'desc')); 
      const querySnapshot = await getDocs(q);
      const purchaseData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPurchaseList(purchaseData);
    } catch (error) {
      console.error("Erro ao buscar compras: ", error);
      toast.error("Não foi possível carregar as compras.");
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    fetchPurchases();
  }, [fetchPurchases]);

  const handleEdit = useCallback((purchaseId) => navigate(`/compras/editar/${purchaseId}`), [navigate]);

  const handleDelete = useCallback(async (purchase) => {
    if (window.confirm(`Tem certeza que deseja excluir a compra "${purchase.numero || purchase.id}"?`)) {
      const toastId = toast.loading('Excluindo compra...');
      try {
        await deleteDoc(doc(db, 'lojas', storeId, 'purchases', purchase.id));
        toast.success('Compra excluída com sucesso!', { id: toastId });
        fetchPurchases();
      } catch (error) {
        console.error("Erro ao excluir compra: ", error);
        toast.error('Não foi possível excluir a compra.', { id: toastId });
      }
    }
  }, [storeId, fetchPurchases]);
  
  const formatDate = (timestamp) => {
    if (!timestamp || !timestamp.toDate) return 'N/A';
    return timestamp.toDate().toLocaleDateString('pt-BR');
  };

  if (!storeId) return <p>A carregar dados da loja...</p>;
  if (loading) return <p>Carregando histórico de compras...</p>;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Histórico de Compras</h1>
        <button onClick={() => navigate('/compras/nova')} className={styles.addButton}>
          <LuPlus size={18} />
          <span>Nova Compra</span>
        </button>
      </header>

      {/* ALTERAÇÃO: Trocamos a classe 'content' por 'tableContainer' */}
      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Número da Nota</th>
              <th>Data</th>
              <th>Fornecedor</th>
              <th>Total</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {purchaseList.length > 0 ? (
              purchaseList.map(purchase => (
                <tr key={purchase.id}>
                  <td>{purchase.numeroNota || 'N/A'}</td>
                  <td>{formatDate(purchase.purchaseDate)}</td>
                  <td>{purchase.supplierName || 'N/A'}</td>
                  <td>{(purchase.totalCost || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td>
                    <div className={styles.actions}>
                        {/* A edição ainda não foi implementada, então o botão fica desativado por enquanto */}
                        <button className={`${styles.actionButton} ${styles.editButton}`} title="Editar" disabled>
                            <LuPencil size={16} />
                        </button>
                        <button onClick={() => handleDelete(purchase)} className={`${styles.actionButton} ${styles.deleteButton}`} title="Excluir">
                            <LuTrash2 size={16} />
                        </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className={styles.noResults}>Nenhuma compra encontrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default PurchaseListView;