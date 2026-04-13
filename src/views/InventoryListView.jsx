// src/views/InventoryListView.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { collection, getDocs, doc, deleteDoc, query, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './InventoryListView.module.css';
import { useAuth } from '../contexts/AuthContext.jsx';
import { LuPlus, LuPencil, LuTrash2, LuSearch } from 'react-icons/lu'; // Adicionei o LuSearch

const InventoryListView = () => {
  const { currentStore } = useAuth();
  const storeId = currentStore?.id;
  
  const [inventoryList, setInventoryList] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // NOVO: Estado para armazenar o texto da busca
  const [searchTerm, setSearchTerm] = useState('');

  const navigate = useNavigate();
  const location = useLocation();

  const fetchInventory = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const inventoryRef = collection(db, 'lojas', storeId, 'inventory');
      const q = query(inventoryRef, orderBy("nome"));
      const querySnapshot = await getDocs(q);
      const inventoryData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setInventoryList(inventoryData);
    } catch (error) {
      console.error("Erro ao buscar inventário: ", error);
      toast.error("Não foi possível carregar o inventário.");
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory, location.state]);

  const handleEdit = useCallback((itemId) => navigate(`/inventario/editar/${itemId}`), [navigate]);

  const handleDelete = useCallback(async (item) => {
    if (!storeId) { toast.error("ID da Loja não encontrado."); return; }
    if (window.confirm(`Tem certeza que deseja excluir o item "${item.nome}"?`)) {
      const toastId = toast.loading('Excluindo item...');
      try {
        await deleteDoc(doc(db, 'lojas', storeId, 'inventory', item.id));
        toast.success('Item excluído com sucesso!', { id: toastId });
        fetchInventory();
      } catch (error) {
        console.error("Erro ao excluir item: ", error);
        toast.error('Não foi possível excluir o item.', { id: toastId });
      }
    }
  }, [storeId, fetchInventory]);

  // NOVO: Lógica de filtragem
  // Criamos uma nova lista baseada na busca. Se a busca estiver vazia, mostra tudo.
  const filteredList = inventoryList.filter((item) => {
    const searchLower = searchTerm.toLowerCase();
    const nomeMatch = item.nome?.toLowerCase().includes(searchLower);
    const codigoMatch = item.codigo?.toLowerCase().includes(searchLower);
    
    // Retorna verdadeiro se encontrar no nome OU no código
    return nomeMatch || codigoMatch;
  });

  if (!storeId) {
    return <p>A carregar dados da loja...</p>;
  }

  if (loading) {
    return <p>Carregando inventário...</p>;
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Estoque</h1>
        <button onClick={() => navigate('/inventario/novo')} className={styles.addButton}>
          <LuPlus size={18} />
          <span>Novo Item</span>
        </button>
      </header>

      {/* NOVO: Campo de Busca */}
      <div className={styles.searchContainer}>
        <div className={styles.inputWrapper}>
          <LuSearch className={styles.searchIcon} size={20} />
          <input 
            type="text" 
            placeholder="Buscar por nome ou código..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={styles.searchInput}
          />
        </div>
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Nome</th>
              <th>Preço de Venda</th>
              <th>Estoque Atual</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {/* ALTERAÇÃO: Usamos filteredList em vez de inventoryList */}
            {filteredList.length > 0 ? (
              filteredList.map(item => {
                const isLowStock = item.estoqueAtual <= item.estoqueMinimo &&
                                   item.estoqueMinimo > 0 &&
                                   item.tipo !== 'Mão de Obra';

                return (
                  <tr key={item.id} className={isLowStock ? styles.lowStockWarning : ''}>
                    <td>{item.codigo || 'N/A'}</td>
                    <td>{item.nome}</td>
                    <td>{(item.precoVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                    <td>{item.estoqueAtual}</td>
                    <td>
                      <div className={styles.actions}>
                        <button 
                          title="Editar"
                          className={`${styles.actionButton} ${styles.editButton}`} 
                          onClick={() => handleEdit(item.id)}
                        >
                          <LuPencil size={16} color="white" />
                        </button>
                        <button 
                          title="Excluir"
                          className={`${styles.actionButton} ${styles.deleteButton}`} 
                          onClick={() => handleDelete(item)}
                        >
                          <LuTrash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="5">
                  {searchTerm ? "Nenhum item encontrado para essa busca." : "Nenhum item encontrado no estoque."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default InventoryListView;