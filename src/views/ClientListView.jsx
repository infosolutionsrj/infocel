// src/views/ClientListView.jsx (VERSÃO FINAL DE PRODUÇÃO)
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom'; // ✅ IMPORTAMOS O useLocation
import { collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import { LuPlus, LuPencil, LuTrash2 } from 'react-icons/lu';
import ConfirmationModal from '../components/ConfirmationModal'; 
import styles from './ClientListView.module.css';
import { useAuth } from '../contexts/AuthContext'; // Importe o useAuth

const ClientListView = () => {
    const navigate = useNavigate();
    const location = useLocation(); // ✅ OBTEMOS O OBJETO DE LOCALIZAÇÃO
    const { currentStore } = useAuth(); // Usamos o hook para pegar a loja atual
    const storeId = currentStore?.id; // Pegamos o ID da loja

    const [clients, setClients] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [clientToDelete, setClientToDelete] = useState(null);

    useEffect(() => {
        const fetchClients = async () => {
            if (!storeId) {
                // Se o storeId não estiver pronto, não faz nada
                // O hook useAuth já deve garantir que isso só aconteça brevemente
                setLoading(false);
                return;
            }
            setLoading(true); // Começa a carregar os dados
            try {
                const clientsCollectionRef = collection(db, 'lojas', storeId, 'clientes');
                const querySnapshot = await getDocs(clientsCollectionRef);
                const clientsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setClients(clientsData);
            } catch (error) {
                console.error("Erro ao buscar clientes: ", error);
                toast.error("Não foi possível carregar a lista de clientes.");
            } finally {
                setLoading(false);
            }
        };

        fetchClients();
        // ✅ ADICIONAMOS location.state AO ARRAY DE DEPENDÊNCIAS
        // Isto força o useEffect a rodar novamente quando navegamos de volta com o "sinal"
    }, [storeId, location.state]);

    const openDeleteModal = (client) => {
        setClientToDelete(client);
        setIsModalOpen(true);
    };

    const closeDeleteModal = () => {
        setClientToDelete(null);
        setIsModalOpen(false);
    };

    const handleDeleteConfirm = async () => {
        if (!clientToDelete || !storeId) return;

        const toastId = toast.loading("Excluindo cliente...");
        try {
            const clientDocRef = doc(db, 'lojas', storeId, 'clientes', clientToDelete.id);
            await deleteDoc(clientDocRef);
            
            setClients(prevClients => prevClients.filter(client => client.id !== clientToDelete.id));
            
            toast.success("Cliente excluído com sucesso!", { id: toastId });
        } catch (error) {
            console.error("Erro ao excluir cliente:", error);
            toast.error("Não foi possível excluir o cliente.", { id: toastId });
        } finally {
            closeDeleteModal();
        }
    };

    if (loading) {
        return <p>Carregando clientes...</p>;
    }

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Clientes</h1>
                <Link to="/clientes/novo" className={styles.addButton}>
                    <LuPlus size={18} />
                    <span>Novo Cliente</span>
                </Link>
            </header>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nome Completo</th>
                            <th>Telefone / WhatsApp</th>
                            <th>CPF</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {clients.map(client => (
                            <tr key={client.id}>
                                <td>{client.name}</td>
                                <td>{client.phone}</td>
                                <td>{client.cpf}</td>
                                <td>
                                    <div className={styles.actions}>
                                        <button 
                                            className={`${styles.actionButton} ${styles.editButton}`} 
                                            onClick={() => navigate(`/clientes/editar/${client.id}`)}
                                        >
                                            <LuPencil size={16} color="white" />
                                        </button>
                                        <button 
                                            className={`${styles.actionButton} ${styles.deleteButton}`} 
                                            onClick={() => openDeleteModal(client)}
                                        >
                                            <LuTrash2 size={16} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                 {clients.length === 0 && <p className={styles.noClients}>Nenhum cliente cadastrado.</p>}
            </div>

            {isModalOpen && (
                <ConfirmationModal
                    isOpen={isModalOpen}
                    onClose={closeDeleteModal}
                    onConfirm={handleDeleteConfirm}
                    title="Confirmar Exclusão"
                    message={`Tem certeza que deseja excluir o cliente "${clientToDelete?.name}"? Esta ação não pode ser desfeita.`}
                />
            )}
        </div>
    );
};

export default ClientListView;