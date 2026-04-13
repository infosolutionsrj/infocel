// src/views/SupplierListView.jsx - VERSÃO COM CSS DEDICADO

import React, { useState, useEffect, useCallback } from 'react';
import { db } from '../firebaseConfig';
import { collection, getDocs, doc, setDoc, addDoc, deleteDoc, orderBy, query } from "firebase/firestore";
import toast from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu';

// ALTERAÇÃO: Apontamos para o novo arquivo CSS dedicado
import styles from './SupplierListView.module.css';
import SupplierFormModal from '../components/SupplierFormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import { useAuth } from '../contexts/AuthContext';

const SupplierListView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [suppliers, setSuppliers] = useState([]);
    const [loading, setLoading] = useState(true);
    
    const [isFormModalOpen, setIsFormModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [currentItem, setCurrentItem] = useState(null);

    const fetchSuppliers = useCallback(async () => {
        if (!storeId) { 
            setLoading(false); 
            return; 
        }
        setLoading(true);
        try {
            const suppliersCollectionRef = collection(db, "lojas", storeId, "fornecedores");
            const q = query(suppliersCollectionRef, orderBy("name"));
            const querySnapshot = await getDocs(q);
            const suppliersList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSuppliers(suppliersList);
        } catch (error) {
            console.error("Erro ao buscar fornecedores:", error);
            toast.error("Não foi possível carregar os fornecedores.");
        } finally {
            setLoading(false);
        }
    }, [storeId]);

    useEffect(() => {
        fetchSuppliers();
    }, [fetchSuppliers]);

    const handleOpenFormModal = (supplier = null) => {
        setCurrentItem(supplier);
        setIsFormModalOpen(true);
    };

    const handleOpenDeleteModal = (supplier) => {
        setCurrentItem(supplier);
        setIsDeleteModalOpen(true);
    };

    const handleCloseModals = () => {
        setIsFormModalOpen(false);
        setIsDeleteModalOpen(false);
        setCurrentItem(null);
    };

    const handleSave = async (supplierData) => {
        if (!storeId) {
            toast.error("ID da loja não encontrado. Recarregue a página.");
            return;
        }

        const toastId = toast.loading(currentItem ? "Atualizando..." : "Salvando...");
        try {
            if (currentItem) {
                const supplierDocRef = doc(db, 'lojas', storeId, 'fornecedores', currentItem.id);
                await setDoc(supplierDocRef, supplierData, { merge: true });
            } else {
                const suppliersCollectionRef = collection(db, 'lojas', storeId, 'fornecedores');
                await addDoc(suppliersCollectionRef, { ...supplierData, createdAt: new Date() });
            }
            toast.success("Fornecedor salvo com sucesso!", { id: toastId });
            fetchSuppliers();
        } catch (error) {
            console.error("Erro ao salvar fornecedor:", error);
            toast.error("Falha ao salvar.", { id: toastId });
        } finally {
            handleCloseModals();
        }
    };

    const handleDeleteConfirm = async () => {
        if (!currentItem || !storeId) return;

        const toastId = toast.loading("Excluindo...");
        try {
            const supplierDocRef = doc(db, 'lojas', storeId, 'fornecedores', currentItem.id);
            await deleteDoc(supplierDocRef);
            toast.success("Fornecedor excluído com sucesso!", { id: toastId });
            fetchSuppliers();
        } catch (error) {
            console.error("Erro ao excluir fornecedor:", error);
            toast.error("Falha ao excluir.", { id: toastId });
        } finally {
            handleCloseModals();
        }
    };
    
    if (!currentStore) {
        return <p>Carregando dados da loja...</p>;
    }

    if (loading) return <p>Carregando fornecedores...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Fornecedores</h1>
                <button onClick={() => handleOpenFormModal()} className={styles.addButton}>
                    <LuPlus size={18} />
                    <span> Novo Fornecedor</span>
                </button>
            </header>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome</th>
                            <th>Telefone</th>
                            <th>Email</th>
                            <th style={{textAlign: 'right'}}>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {suppliers.map((supplier) => (
                            <tr key={supplier.id}>
                                <td>{supplier.name}</td>
                                <td>{supplier.phone || '-'}</td>
                                <td>{supplier.email || '-'}</td>
                                <td>
                                    <div className={styles.actions}>
                                        <button title="Editar" className={`${styles.actionButton} ${styles.editButton}`} onClick={() => handleOpenFormModal(supplier)}><LuPencil size={16} /></button>
                                        <button title="Excluir" className={`${styles.actionButton} ${styles.deleteButton}`} onClick={() => handleOpenDeleteModal(supplier)}><LuTrash2 size={16} /></button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {suppliers.length === 0 && <p className={styles.noResults}>Nenhum fornecedor cadastrado.</p>}
            </div>

            <SupplierFormModal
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
                message={`Tem certeza que deseja excluir o fornecedor "${currentItem?.name}"?`}
            />
        </div>
    );
};

export default SupplierListView;