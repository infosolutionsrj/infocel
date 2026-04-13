// src/components/ResellerDetailsModal.jsx

import React, { useState, useEffect } from 'react';
import { doc, getDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import styles from './ResellerDetailsModal.module.css';
import { LuX, LuStore, LuUser, LuMail, LuPhone, LuFileText } from 'react-icons/lu';

const ResellerDetailsModal = ({ resellerId, onClose }) => {
    const [reseller, setReseller] = useState(null);
    const [stores, setStores] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!resellerId) return;

        const fetchDetails = async () => {
            setLoading(true);
            try {
                // 1. Buscar os dados do revendedor
                const resellerDocRef = doc(db, 'resellers', resellerId);
                const resellerDoc = await getDoc(resellerDocRef);
                if (resellerDoc.exists()) {
                    setReseller({ id: resellerDoc.id, ...resellerDoc.data() });
                }

                // 2. Buscar as lojas associadas a este revendedor
                const storesRef = collection(db, 'lojas');
                const q = query(storesRef, where('resellerId', '==', resellerId));
                const querySnapshot = await getDocs(q);
                const storesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setStores(storesData);

            } catch (error) {
                console.error("Erro ao buscar detalhes do revendedor:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchDetails();
    }, [resellerId]);

    // Previne que o clique dentro do modal feche o modal
    const handleContentClick = (e) => e.stopPropagation();

    if (loading) {
        return (
            <div className={styles.overlay} onClick={onClose}>
                <div className={styles.modalContent} onClick={handleContentClick}>
                    <p>A carregar detalhes...</p>
                </div>
            </div>
        );
    }

    if (!reseller) {
         return (
            <div className={styles.overlay} onClick={onClose}>
                <div className={styles.modalContent} onClick={handleContentClick}>
                    <p>Revendedor não encontrado.</p>
                    <button onClick={onClose} className={styles.closeButton}><LuX /></button>
                </div>
            </div>
        );
    }

    return (
        <div className={styles.overlay} onClick={onClose}>
            <div className={styles.modalContent} onClick={handleContentClick}>
                <button onClick={onClose} className={styles.closeButton}><LuX /></button>
                
                <h2 className={styles.title}>Detalhes do Revendedor</h2>
                
                <div className={styles.detailsGrid}>
                    <p><LuUser /> <strong>Nome:</strong> {reseller.name}</p>
                    <p><LuMail /> <strong>Email:</strong> {reseller.email}</p>
                    <p><LuPhone /> <strong>Telefone:</strong> {reseller.phone}</p>
                    <p><LuFileText /> <strong>CPF/CNPJ:</strong> {reseller.cpfCnpj}</p>
                </div>

                <div className={styles.storesSection}>
                    <h3 className={styles.storesTitle}><LuStore /> Lojas do Revendedor ({stores.length} / {reseller.maxStores})</h3>
                    {stores.length > 0 ? (
                        <ul className={styles.storesList}>
                            {stores.map(store => (
                                <li key={store.id}>
                                    <span>{store.name}</span>
                                    <span className={styles.storeStatus}>Ativa</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>Este revendedor ainda não possui lojas cadastradas.</p>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ResellerDetailsModal;