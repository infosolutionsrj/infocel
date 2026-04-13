import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import toast from 'react-hot-toast';
import { LuPlus, LuPencil, LuPrinter } from 'react-icons/lu';
import styles from './OSListView.module.css';
import { useAuth } from '../contexts/AuthContext'; // <-- CORREÇÃO: Importa o useAuth

const OSListView = () => { // <-- CORREÇÃO: Remove o { storeId } daqui
    const navigate = useNavigate();
    const { currentStore } = useAuth(); // <-- CORREÇÃO: Pega os dados da loja do contexto
    const storeId = currentStore?.id;   // <-- CORREÇÃO: Extrai o ID da loja

    const [serviceOrders, setServiceOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchServiceOrders = async () => {
            console.log("--- A EXECUTAR A NOVA CONSULTA COM O FILTRO 'IN' ---");
            if (!storeId) {
                setLoading(false);
                return;
            }
            try {
                const osCollectionRef = collection(db, 'lojas', storeId, 'ordensDeServico');
                
                const openStatuses = [
                    "Orçamento",
                    "Aguardando Laudo",
                    "Aguardando Aprovação",
                    "Aprovado",
                    "Em Andamento",
                    "Pronto para Retirada"
                ];

                const q = query(
                    osCollectionRef, 
                    where("status", "in", openStatuses),
                    orderBy("createdAt", "desc")
                );

                const querySnapshot = await getDocs(q);
                const osData = querySnapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                setServiceOrders(osData);

            } catch (error) {
                console.error("Erro ao buscar Ordens de Serviço: ", error);
                toast.error("Não foi possível carregar as Ordens de Serviço. Verifique a consola para um link de criação de índice.");
            } finally {
                setLoading(false);
            }
        };

        fetchServiceOrders();
    }, [storeId]);

    const formatDate = (timestamp) => {
        if (!timestamp || !timestamp.toDate) return 'N/A';
        return timestamp.toDate().toLocaleDateString('pt-BR');
    };

    if (loading) {
        return <p>Carregando Ordens de Serviço...</p>;
    }

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Ordens de Serviço</h1>
                <button onClick={() => navigate('/os/novo')} className={styles.addButton}>
                    <LuPlus size={18} />
                    <span>Nova Ordem de Serviço</span>
                </button>
            </header>

            <div className={styles.tableContainer}>
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th>Nº OS</th>
                            <th>Cliente</th>
                            <th>Equipamento</th>
                            <th>Status</th>
                            <th>Data de Entrada</th>
                            <th>Ações</th>
                        </tr>
                    </thead>
                    <tbody>
                        {serviceOrders.length > 0 ? (
                            serviceOrders.map(os => (
                                <tr key={os.id}>
                                    <td>{os.osNumber || 'N/A'}</td>
                                    <td>{os.clientName || 'N/A'}</td> 
                                    <td>{`${os.deviceBrand || ''} ${os.deviceModel || ''}`}</td>
                                    <td><span className={`${styles.status} ${styles[(os.status || '').replace(/\s+/g, '')]}`}>{os.status}</span></td>
                                    <td>{formatDate(os.createdAt)}</td>
                                    <td>
                                        <div className={styles.actions}>
                                            <button 
                                                title="Editar OS"
                                                className={`${styles.actionButton} ${styles.editButton}`}
                                                onClick={() => navigate(`/os/editar/${os.id}`)}
                                            >
                                                <LuPencil size={16} />
                                            </button>
                                            <button 
                                                title="Imprimir OS"
                                                className={`${styles.actionButton} ${styles.printButton}`}
                                                onClick={() => navigate(`/os/imprimir/${os.id}`)}
                                            >
                                                <LuPrinter size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan="6" className={styles.noResults}>Nenhuma Ordem de Serviço em aberto encontrada.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default OSListView;