// src/views/PaymentMethodListView.jsx - VERSÃO COM CSS DEDICADO E RESPONSIVO

import React, { useState, useEffect, useCallback } from 'react';
import { db } from '../firebaseConfig';
import { collection, getDocs, doc, setDoc, addDoc, deleteDoc, orderBy, query } from "firebase/firestore";
import toast from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu';

// ALTERAÇÃO: Apontamos para o novo arquivo CSS dedicado
import styles from './PaymentMethodListView.module.css';
import PaymentMethodFormModal from '../components/PaymentMethodFormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import { useAuth } from '../contexts/AuthContext';

const PaymentMethodListView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [paymentMethods, setPaymentMethods] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState(null);

    const fetchPaymentMethods = useCallback(async () => {
        if (!storeId) { 
            setLoading(false); 
            return; 
        }
        setLoading(true);
        try {
            const methodsCollectionRef = collection(db, "lojas", storeId, "paymentMethods");
            const q = query(methodsCollectionRef, orderBy("name"));
            const methodsSnapshot = await getDocs(q);
            const methodsList = methodsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setPaymentMethods(methodsList);
        } catch (error) {
            console.error("Erro ao buscar formas de pagamento:", error);
            toast.error("Não foi possível carregar as formas de pagamento.");
        } finally {
            setLoading(false);
        }
    }, [storeId]);

    useEffect(() => {
        fetchPaymentMethods();
    }, [fetchPaymentMethods]);

    const handleOpenFormModal = (method = null) => {
        setCurrentItem(method);
        setIsFormModalOpen(true);
    };

    const handleOpenDeleteModal = (method) => {
        setCurrentItem(method);
        setIsDeleteModalOpen(true);
    };

    const handleCloseModals = () => {
        setIsFormModalOpen(false);
        setIsDeleteModalOpen(false);
        setCurrentItem(null);
    };

    const handleSave = async (methodData) => {
        if (!storeId) {
            toast.error("ID da loja não encontrado. Recarregue a página.");
            return;
        }

        const toastId = toast.loading(currentItem ? "Atualizando..." : "Salvando...");
        try {
            if (currentItem) {
                const methodDocRef = doc(db, 'lojas', storeId, 'paymentMethods', currentItem.id);
                await setDoc(methodDocRef, { name: methodData.name }, { merge: true });
            } else {
                const methodsCollectionRef = collection(db, 'lojas', storeId, 'paymentMethods');
                await addDoc(methodsCollectionRef, { name: methodData.name });
            }
            toast.success("Salvo com sucesso!", { id: toastId });
            await fetchPaymentMethods();
        } catch (error) {
            console.error("Erro ao salvar:", error);
            toast.error("Falha ao salvar.", { id: toastId });
        } finally {
            handleCloseModals();
        }
    };

    const handleDeleteConfirm = async () => {
        if (!currentItem || !storeId) return;
        const toastId = toast.loading("Excluindo...");
        try {
            const methodDocRef = doc(db, 'lojas', storeId, 'paymentMethods', currentItem.id);
            await deleteDoc(methodDocRef);
            toast.success("Excluído com sucesso!", { id: toastId });
            await fetchPaymentMethods();
        } catch (error) {
            console.error("Erro ao excluir:", error);
            toast.error("Falha ao excluir.", { id: toastId });
        } finally {
            handleCloseModals();
        }
    };
    
    if (!currentStore) {
        return <p>Carregando dados da loja...</p>;
    }
    
    if (loading) return <p>Carregando formas de pagamento...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Formas de Pagamento</h1>
                <button onClick={() => handleOpenFormModal()} className={styles.addButton}>
                    <LuPlus size={18} />
                    <span>Adicionar Nova</span>
                </button>
            </header>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th style={{textAlign: 'right'}}>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {paymentMethods.map((method) => (
                            <tr key={method.id}>
                                <td>{method.name}</td>
                                <td>
                                    <div className={styles.actions}>
                                        <button 
                                            title="Editar" 
                                            className={`${styles.actionButton} ${styles.editButton}`}
                                            onClick={() => handleOpenFormModal(method)}
                                        >
                                            <LuPencil size={16} color="white" />
                                        </button>
                                        <button 
                                            title="Excluir" 
                                            className={`${styles.actionButton} ${styles.deleteButton}`}
                                            onClick={() => handleOpenDeleteModal(method)}
                                        >
                                            <LuTrash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <PaymentMethodFormModal
                isOpen={isFormModalOpen}
                onClose={handleCloseModals}
                onSave={handleSave}
                initialData={currentItem}
            />

            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={handleCloseModals}
                onConfirm={handleDeleteConfirm}
                title="Confirmar Exclusão"
                message={`Tem certeza que deseja excluir a forma de pagamento "${currentItem?.name}"?`}
            />
        </div>
    );
};

export default PaymentMethodListView;