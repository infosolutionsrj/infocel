// src/views/ProductListView.jsx

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db, functions } from '../firebaseConfig'; // Importe 'functions'
import { httpsCallable } from 'firebase/functions'; // Importe 'httpsCallable'
import toast from 'react-hot-toast';
import styles from './InventoryListView.module.css'; // Podemos reutilizar o mesmo estilo!
import { useAuth } from '../contexts/AuthContext.jsx';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu';

// As nossas novas Cloud Functions
const deleteProductFn = httpsCallable(functions, 'deleteProduct');

const ProductListView = () => {
  const { currentStore } = useAuth();
  const storeId = currentStore?.id;
  
  const [productList, setProductList] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const location = useLocation();

  const fetchProducts = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const productsRef = collection(db, 'lojas', storeId, 'products');
      const q = query(productsRef, orderBy("createdAt", "desc"));
      const querySnapshot = await getDocs(q);
      const productData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setProductList(productData);
    } catch (error) {
      console.error("Erro ao buscar produtos do catálogo: ", error);
      toast.error("Não foi possível carregar o catálogo.");
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    // A location.state é uma forma de forçar a atualização quando voltamos do formulário
    fetchProducts();
  }, [fetchProducts, location.state]);

  const handleEdit = (productId) => navigate(`/catalogo/editar/${productId}`);

  const handleDelete = async (product) => {
    if (!storeId) { toast.error("ID da Loja não encontrado."); return; }
    if (window.confirm(`Tem certeza que deseja apagar o produto "${product.name}"?`)) {
      const toastId = toast.loading('Apagando produto...');
      try {
        await deleteProductFn({ productId: product.id });
        toast.success('Produto apagado com sucesso!', { id: toastId });
        fetchProducts(); // Recarrega a lista
      } catch (error) {
        console.error("Erro ao apagar produto: ", error);
        toast.error(error.message || 'Não foi possível apagar o produto.', { id: toastId });
      }
    }
  };

  if (loading) return <p>Carregando catálogo...</p>;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Meu Catálogo</h1>
        <button onClick={() => navigate('/catalogo/novo')} className={styles.addButton}>
          <LuPlus size={18} />
          <span>Novo Produto</span>
        </button>
      </header>

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nome do Produto</th>
              <th>Categoria</th>
              <th>Preço de Venda</th>
              <th>Visibilidade</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {productList.length > 0 ? (
              productList.map(product => (
                <tr key={product.id}>
                  <td>{product.name}</td>
                  <td>{product.category}</td>
                  <td>{(product.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</td>
                  <td>{product.visibility === 'pos_and_catalog' ? 'PDV e Catálogo' : 'Apenas PDV'}</td>
                  <td>
                    <div className={styles.actions}>
                      <button className={`${styles.actionButton} ${styles.editButton}`} onClick={() => handleEdit(product.id)}>
                        <LuPencil size={16} />
                      </button>
                      <button className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => handleDelete(product)}>
                        <LuTrash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5">Nenhum produto encontrado no catálogo.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProductListView;