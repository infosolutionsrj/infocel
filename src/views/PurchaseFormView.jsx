// src/views/PurchaseFormView.jsx - VERSÃO COM BUSCA DE ITEM E LAYOUT CORRIGIDO

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../firebaseConfig';
import { collection, getDocs, doc, writeBatch, serverTimestamp, query, orderBy } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { LuTrash2 } from 'react-icons/lu';
import styles from './PurchaseFormView.module.css';
import DatePicker, { registerLocale } from 'react-datepicker';
import { ptBR } from 'date-fns/locale/pt-BR';

// CORREÇÃO 1: Importando o useAuth para obter o storeId corretamente
import { useAuth } from '../contexts/AuthContext';

registerLocale('pt-BR', ptBR);

const PurchaseFormView = () => {
    // CORREÇÃO 1 (continuação): Usando o useAuth
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;
    
    const navigate = useNavigate();
    
    const [suppliers, setSuppliers] = useState([]);
    const [inventoryItems, setInventoryItems] = useState([]);
    const [selectedSupplier, setSelectedSupplier] = useState('');
    const [purchaseDate, setPurchaseDate] = useState(new Date()); 
    const [purchaseItems, setPurchaseItems] = useState([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (!storeId) return;

        const fetchInitialData = async () => {
            try {
                const suppliersQuery = query(collection(db, "lojas", storeId, "fornecedores"), orderBy("name"));
                const inventoryQuery = query(collection(db, 'lojas', storeId, 'inventory'), orderBy("nome"));
                
                const [suppliersSnapshot, inventorySnapshot] = await Promise.all([
                    getDocs(suppliersQuery),
                    getDocs(inventoryQuery)
                ]);
                
                setSuppliers(suppliersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                setInventoryItems(inventorySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));

            } catch (error) {
                toast.error("Erro ao carregar fornecedores ou itens de estoque.");
                console.error(error);
            }
        };
        
        fetchInitialData();
    }, [storeId]);
    
    const handleAddItem = () => setPurchaseItems([...purchaseItems, { 
        itemId: '', 
        itemName: '',
        quantity: 1, 
        costPrice: '', // Alterado para string vazia para o placeholder funcionar
        searchTerm: '', // Campo para a busca
        searchResults: [] // Campo para os resultados da busca
    }]);

    const handleRemoveItem = (index) => setPurchaseItems(purchaseItems.filter((_, i) => i !== index));
    
    const handleItemChange = (index, field, value) => {
        const newItems = [...purchaseItems];
        newItems[index][field] = value;
        setPurchaseItems(newItems);
    };

    // ALTERAÇÃO 2: Lógica para a busca de itens
    const handleSearchChange = (index, term) => {
        const newItems = [...purchaseItems];
        newItems[index].searchTerm = term;

        if (term.length > 1) {
            const results = inventoryItems.filter(item => 
                item.nome.toLowerCase().includes(term.toLowerCase())
            );
            newItems[index].searchResults = results;
        } else {
            newItems[index].searchResults = [];
        }
        setPurchaseItems(newItems);
    };
    
    const handleSelectSearchedItem = (itemIndex, selectedItem) => {
        const newItems = [...purchaseItems];
        newItems[itemIndex].itemId = selectedItem.id;
        newItems[itemIndex].itemName = selectedItem.nome;
        newItems[itemIndex].searchTerm = selectedItem.nome; // Preenche o input com o nome
        newItems[itemIndex].searchResults = []; // Limpa os resultados
        setPurchaseItems(newItems);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!selectedSupplier || purchaseItems.length === 0) { toast.error("Selecione um fornecedor e adicione pelo menos um item."); return; }
        if (purchaseItems.some(item => !item.itemId || item.quantity <= 0 || item.costPrice === '' || item.costPrice < 0)) { toast.error("Verifique se todos os itens foram selecionados e se as quantidades e preços são válidos."); return; }
        setIsSubmitting(true);
        const toastId = toast.loading("Registrando compra...");
        try {
            const batch = writeBatch(db);
            const purchaseRef = doc(collection(db, 'lojas', storeId, 'purchases'));
            const supplierDetails = suppliers.find(s => s.id === selectedSupplier);
            batch.set(purchaseRef, { supplierId: selectedSupplier, supplierName: supplierDetails?.name || 'N/A', purchaseDate: purchaseDate, items: purchaseItems.map(({ searchResults, searchTerm, ...item }) => item), totalCost: purchaseItems.reduce((acc, item) => acc + (Number(item.quantity) * Number(item.costPrice)), 0), createdAt: serverTimestamp(), });
            const currentInventoryState = await getDocs(collection(db, 'lojas', storeId, 'inventory'));
            const inventoryMap = new Map(currentInventoryState.docs.map(doc => [doc.id, doc.data()]));
            for (const item of purchaseItems) {
                const inventoryDocRef = doc(db, 'lojas', storeId, 'inventory', item.itemId);
                const originalItem = inventoryMap.get(item.itemId);
                if (!originalItem) throw new Error(`Item com ID ${item.itemId} não encontrado no estoque.`);
                const newStock = (originalItem.estoqueAtual || 0) + Number(item.quantity);
                batch.update(inventoryDocRef, { estoqueAtual: newStock, precoCusto: Number(item.costPrice) });
            }
            await batch.commit();
            toast.success("Compra registrada e estoque atualizado!", { id: toastId });
            navigate('/compras');
        } catch (error) {
            console.error("Erro ao registrar compra: ", error);
            toast.error(`Falha: ${error.message}`, { id: toastId });
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className={styles.container}>
            <h1 className={styles.title}>Registrar Nova Compra</h1>
            <div className={styles.form}>
                <form onSubmit={handleSubmit}>
                    <div className={styles.row}>
                        <div className={styles.formGroup}>
                            <label htmlFor="supplier">Fornecedor</label>
                            <select id="supplier" value={selectedSupplier} onChange={(e) => setSelectedSupplier(e.target.value)} required>
                                <option value="">Selecione um fornecedor</option>
                                {suppliers.map(supplier => ( <option key={supplier.id} value={supplier.id}>{supplier.name}</option> ))}
                            </select>
                        </div>
                        <div className={styles.formGroup}>
                            <label htmlFor="purchaseDate">Data da Compra</label>
                            <DatePicker locale="pt-BR" selected={purchaseDate} onChange={(date) => setPurchaseDate(date)} dateFormat="dd/MM/yyyy" className={styles.datePickerInput} />
                        </div>
                    </div>
                    
                    <h2 className={styles.subtitle}>Itens da Compra</h2>
                    {purchaseItems.map((item, index) => ( 
                        <div key={index} className={styles.itemRow}>
                            {/* ALTERAÇÃO 2 (continuação): Trocamos o <select> por um <input> de busca */}
                            <div className={styles.searchContainer}>
                                <input
                                    type="text"
                                    placeholder="Busque um item do estoque..."
                                    value={item.searchTerm}
                                    onChange={(e) => handleSearchChange(index, e.target.value)}
                                    className={styles.searchInput}
                                />
                                {item.searchResults.length > 0 && (
                                    <div className={styles.searchResults}>
                                        {item.searchResults.map(result => (
                                            <div key={result.id} onClick={() => handleSelectSearchedItem(index, result)}>
                                                {result.nome}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                            <input type="number" placeholder="Qtde" min="1" value={item.quantity} onChange={(e) => handleItemChange(index, 'quantity', e.target.value)} required className={styles.quantityInput} />
                            
                            {/* ALTERAÇÃO 4: Adicionado placeholder */}
                            <input type="number" placeholder="Custo (R$)" step="0.01" min="0" value={item.costPrice} onChange={(e) => handleItemChange(index, 'costPrice', e.target.value)} required className={styles.priceInput} />
                            
                            <button type="button" onClick={() => handleRemoveItem(index)} className={styles.removeButton} title="Remover Item"> <LuTrash2 size={18} /> </button> 
                        </div> 
                    ))}
                    <button type="button" onClick={handleAddItem} className={styles.addItemButton}>+ Adicionar Item</button>
                    
                    <div className={styles.buttonContainer}>
                        <button type="button" onClick={() => navigate('/compras')} className={`${styles.button} ${styles.cancelButton}`}> Cancelar </button>
                        <button type="submit" disabled={isSubmitting} className={`${styles.button} ${styles.submitButton}`}> {isSubmitting ? 'Salvando...' : 'Salvar Compra'} </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default PurchaseFormView;