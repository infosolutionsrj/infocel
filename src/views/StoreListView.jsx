// src/views/StoreListView.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './ClientListView.module.css'; // Reutilizando estilos
import { LuPlus } from 'react-icons/lu';

const StoreListView = () => {
    const navigate = useNavigate();
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchStores = async () => {
            try {
                const querySnapshot = await getDocs(collection(db, 'lojas'));
                const storesData = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setStores(storesData);
            } catch (error) {
                console.error("Erro ao buscar lojas:", error);
                toast.error("Não foi possível carregar a lista de lojas.");
            } finally {
                setLoading(false);
            }
        };
        fetchStores();
    }, []);

    if (loading) {
        return <p>A carregar lojas...</p>;
    }

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Lojas</h1>
                <button className={styles.addButton} onClick={() => alert('Formulário de nova loja a ser implementado!')}>
                    <LuPlus size={18} />
                    <span>Nova Loja</span>
                </button>
            </header>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome da Loja</th>
                            <th>Revendedor</th>
                            <th>Status</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {stores.map(store => (
                            <tr key={store.id}>
                                <td>{store.name}</td>
                                <td>{store.resellerId ? `Revendedor: ${store.resellerId.substring(0, 5)}...` : 'Loja Direta (Super Admin)'}</td>
                                <td>
                                    <span className={styles.statusActive}>Ativa</span>
                                </td>
                                <td>
                                    {/* Botões de ação futuros aqui */}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {stores.length === 0 && <p className={styles.noClients}>Nenhuma loja cadastrada.</p>}
            </div>
        </div>
    );
};

export default StoreListView;