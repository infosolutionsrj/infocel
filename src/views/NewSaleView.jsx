// src/views/NewSaleView.jsx - VERSÃO FINAL CORRIGIDA (NaN e Undefined)

import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import styles from './NewSaleView.module.css';
import { db, functions } from '../firebaseConfig';
import { httpsCallable } from 'firebase/functions';
import { collection, getDocs, getDoc, query, where, doc, runTransaction, updateDoc, arrayUnion, increment, documentId, orderBy, limit } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import InputField from '../components/InputField';
import SelectField from '../components/SelectField';
import PDVMenuModal from '../components/PDVMenuModal';
import SalesHistoryModal from '../components/SalesHistoryModal';

// Ícones
const ShoppingCartIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg> );
const EllipsisVerticalIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="24" height="24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" /></svg>);
const TrashIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="20" height="20" className="text-gray-400 hover:text-red-500"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.124-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.077-2.09.921-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>);

const completeCatalogOrderFn = httpsCallable(functions, 'completeCatalogOrder');

const NewSaleView = ({ user, shift, setActiveShift, onCloseShift, onSaleSuccess, onReprint, initialData }) => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;
    const navigate = useNavigate();
    
    const [cartItems, setCartItems] = useState([]);
    const [payments, setPayments] = useState([]);
    const [searchType, setSearchType] = useState('produto');
    const [searchTerm, setSearchTerm] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedCustomer, setSelectedCustomer] = useState(null);
    const [customerSearchTerm, setCustomerSearchTerm] = useState('');
    const [customerSearchResults, setCustomerSearchResults] = useState([]);
    const [currentPayment, setCurrentPayment] = useState({ method: '', amount: '' });
    const [paymentMethods, setPaymentMethods] = useState([]);
    const [isMenuOpen, setMenuOpen] = useState(false);
    const [discount, setDiscount] = useState({ type: 'fixed', value: 0 });
    const [isSalesHistoryOpen, setIsSalesHistoryOpen] = useState(false);
    const [salesHistory, setSalesHistory] = useState([]);
    const [isHistoryLoading, setIsHistoryLoading] = useState(false);
    const [inventory, setInventory] = useState([]);

    useEffect(() => {
        if (initialData?.cart && initialData?.customer) {
            setCartItems(initialData.cart);
            setSelectedCustomer(initialData.customer);
            setCustomerSearchTerm(initialData.customer.name);
        }
    }, [initialData]);

    useEffect(() => {
        if (!storeId) return;
        const fetchPaymentMethods = async () => {
            try {
                const q = query(collection(db, 'lojas', storeId, 'paymentMethods'), orderBy('name'));
                const querySnapshot = await getDocs(q);
                const methods = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setPaymentMethods(methods);
                if (methods.length > 0) {
                    setCurrentPayment(p => ({ ...p, method: methods[0].name }));
                }
            } catch (error) { toast.error("Erro ao carregar formas de pagamento."); }
        };

        const fetchInventory = async () => {
            try {
                const q = query(
                    collection(db, 'lojas', storeId, 'inventory'), 
                    where("tipo", "in", ["Peça", "Item"]), 
                    orderBy('nome')
                );
                const snapshot = await getDocs(q);
                const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setInventory(items);
            } catch (error) {
                console.error("Erro ao carregar inventário para o PDV:", error);
            }
        };

        fetchPaymentMethods();
        fetchInventory();
    }, [storeId]);
    
    useEffect(() => {
        if (!storeId) {
            setSearchResults([]);
            return;
        }

        if (searchType === 'produto') {
            if (searchTerm.length < 1) {
                setSearchResults([]);
                return;
            }
            const searchLower = searchTerm.toLowerCase();
            const filtered = inventory.filter(item => 
                item.nome?.toLowerCase().includes(searchLower) || 
                item.codigo?.toLowerCase().includes(searchLower)
            ).slice(0, 10);
            setSearchResults(filtered);
        } else {
            // Logic for OS remains with debounce and Firestore search
            if (searchTerm.length < 2) {
                setSearchResults([]);
                return;
            }
            const debounceSearch = setTimeout(async () => {
                try {
                    let results = [];
                    const termCapitalized = searchTerm.charAt(0).toUpperCase() + searchTerm.slice(1);
                    const osRef = collection(db, "lojas", storeId, "ordensDeServico");
                    
                    const qByNumber = query(osRef, where("osNumber", "==", searchTerm.toUpperCase()), where("status", "==", "Pronto para Retirada"));
                    const qByName = query(osRef, 
                        where("clientName", ">=", termCapitalized), 
                        where("clientName", "<=", termCapitalized + '\uf8ff'), 
                        where("status", "==", "Pronto para Retirada")
                    );
                    
                    const [numberSnapshot, nameSnapshot] = await Promise.all([getDocs(qByNumber), getDocs(qByName)]);

                    const osMap = new Map();
                    numberSnapshot.docs.forEach(doc => osMap.set(doc.id, { id: doc.id, ...doc.data() }));
                    nameSnapshot.docs.forEach(doc => osMap.set(doc.id, { id: doc.id, ...doc.data() }));
                    
                    results = Array.from(osMap.values());
                    setSearchResults(results);
                } catch (error) { 
                    console.error("Erro na busca de OS: ", error);
                    toast.error("Erro ao buscar OS.");
                }
            }, 300);

            return () => clearTimeout(debounceSearch);
        }
    }, [searchTerm, searchType, storeId, inventory]);

    useEffect(() => {
        if (customerSearchTerm.length < 2 || !storeId) {
            setCustomerSearchResults([]);
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
             try {
                const term = customerSearchTerm.charAt(0).toUpperCase() + customerSearchTerm.slice(1);
                const q = query(collection(db, 'lojas', storeId, 'clientes'), orderBy('name'), where('name', '>=', term), where('name', '<=', term + '\uf8ff'), limit(10));
                const snapshot = await getDocs(q);
                setCustomerSearchResults(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            } catch (error) { console.error(error); }
        }, 300);
        return () => clearTimeout(delayDebounceFn);
    }, [customerSearchTerm, storeId]);

    const handleListSales = async () => {
        if (!shift || !shift.vendas || shift.vendas.length === 0) {
            toast.error("Nenhuma venda neste turno ainda.");
            return;
        }
        setIsHistoryLoading(true);
        setMenuOpen(false);
        setIsSalesHistoryOpen(true);
        try {
            const salesRef = collection(db, 'lojas', storeId, 'sales');
            const q = query(salesRef, where(documentId(), 'in', shift.vendas));
            const querySnapshot = await getDocs(q);
            const salesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setSalesHistory(salesData);
        } catch (error) {
            console.error("Erro ao buscar vendas do turno:", error);
            toast.error("Não foi possível carregar o histórico de vendas.");
        } finally {
            setIsHistoryLoading(false);
        }
    };

    const handleAddItemToCart = (item) => {
        let newItem;
        if (item.osNumber) {
            // --- CORREÇÃO: Resolve o NaN buscando o valor em totals.totalLiquido se total não existir ---
            const rawPrice = item.total || item.totals?.totalLiquido || 0;

            // Para OS, o custo é o total menos uma margem de lucro (exemplo, pode ser ajustado)
            const osProfitMargin = 0.4; // 40%
            const osCost = rawPrice * (1 - osProfitMargin);

            newItem = { 
                id: item.id, 
                name: `Serviço O.S. #${item.osNumber}`, 
                price: rawPrice, 
                cost: osCost, 
                quantity: 1, 
                isOS: true, 
                clientId: item.clientId || null // Garante null para evitar undefined
            };
            
            setSelectedCustomer({ 
                name: item.clientName, 
                phone: item.clientPhone || '', 
                id: item.clientId || null 
            });
            setCustomerSearchTerm(item.clientName);
        } else {
            newItem = { 
                id: item.id, 
                name: item.nome, 
                price: Number(item.precoVenda) || 0, 
                cost: Number(item.precoCusto) || 0, 
                quantity: 1, 
                type: item.tipo 
            };
        }
        setCartItems(prev => {
            const existing = prev.find(i => i.id === newItem.id);
            if (existing) { return prev.map(i => i.id === newItem.id ? { ...i, quantity: i.quantity + 1 } : i); }
            return [...prev, newItem];
        });
        setSearchTerm('');
        setSearchResults([]);
    };
    
    const handleRemoveItem = (itemId) => {
        const itemToRemove = cartItems.find(item => item.id === itemId);
        setCartItems(cartItems.filter(item => item.id !== itemId));
        if (itemToRemove && itemToRemove.isOS) { 
            setSelectedCustomer(null); 
            setCustomerSearchTerm('');
        }
    };

    const handleSelectCustomer = (customer) => {
        setSelectedCustomer(customer);
        setCustomerSearchTerm(customer.name);
        setCustomerSearchResults([]);
    };

    const handleAddPayment = () => {
        const amount = parseFloat(currentPayment.amount);
        if (amount > 0) {
            setPayments([...payments, { ...currentPayment, amount }]);
            setCurrentPayment({ method: paymentMethods[0]?.name || 'Dinheiro', amount: '' });
        }
    };

    const resetSale = () => {
        setCartItems([]); 
        setPayments([]); 
        setSelectedCustomer(null);
        setCustomerSearchTerm('');
        setSearchTerm('');
        setDiscount({ type: 'fixed', value: 0 });
        navigate('.', { replace: true, state: {} });
    };

    const handleApplyDiscount = (newDiscount) => {
        if (!user.permiteDesconto) { 
            toast.error("Você não tem permissão para aplicar descontos."); 
            return; 
        }
        const limit = newDiscount.type === 'fixed' ? user.valorDesconto : user.porcentagemDesconto;
        if (newDiscount.value > limit) { 
            toast.error(`Desconto máximo permitido é ${limit}${newDiscount.type === 'percentage' ? '%' : ' R$'}.`); 
            return; 
        }
        setDiscount(newDiscount);
        setMenuOpen(false);
    };

    const handleIncreaseQuantity = (itemId) => {
        setCartItems(currentItems => currentItems.map(item => item.id === itemId ? { ...item, quantity: item.quantity + 1 } : item));
    };

    const handleDecreaseQuantity = (itemId) => {
        setCartItems(currentItems => currentItems.map(item => item.id === itemId && item.quantity > 1 ? { ...item, quantity: item.quantity - 1 } : item));
    };

    const handleRemovePayment = (indexToRemove) => {
        setPayments(currentPayments => currentPayments.filter((_, index) => index !== indexToRemove));
    };
    
    const subtotal = useMemo(() => cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0), [cartItems]);
    const discountAmount = useMemo(() => discount.type === 'fixed' ? discount.value : subtotal * (discount.value / 100), [discount, subtotal]);
    const total = useMemo(() => subtotal - discountAmount, [subtotal, discountAmount]);
    const paid = useMemo(() => payments.reduce((acc, p) => acc + p.amount, 0), [payments]);
    const balance = useMemo(() => total - paid, [total, paid]);

    const handleFinalizeSale = async () => {
        if (!user || !user.id) { 
            toast.error("Erro: Vendedor não identificado."); 
            return; 
        }
        if (cartItems.length === 0 || balance > 0.01) { 
            toast.error("Verifique o carrinho e os pagamentos."); 
            return; 
        }
    
        const toastId = toast.loading("Finalizando venda...");
        try {
            const saleRef = await runTransaction(db, async (transaction) => {
                const storeRef = doc(db, 'lojas', storeId);
                const shiftRef = doc(db, 'lojas', storeId, 'funcionarios', user.id, 'caixas', shift.id);

                const storeDoc = await transaction.get(storeRef);
                const shiftDoc = await transaction.get(shiftRef);
                if (!storeDoc.exists() || !shiftDoc.exists()) throw new Error("Documento da loja ou do caixa não encontrado!");

                const inventoryRefs = cartItems
                    .filter(item => item.type === 'Peça' || item.type === 'Item')
                    .map(item => ({ ref: doc(db, 'lojas', storeId, 'inventory', item.id), quantity: item.quantity }));
                
                for(const itemRef of inventoryRefs) {
                    const invDoc = await transaction.get(itemRef.ref);
                    if (!invDoc.exists()) throw new Error(`Item ${itemRef.ref.id} não encontrado no inventário!`);
                    const newStock = invDoc.data().estoqueAtual - itemRef.quantity;
                    if (newStock < 0) throw new Error(`Estoque insuficiente para ${invDoc.data().nome}!`);
                    transaction.update(itemRef.ref, { estoqueAtual: newStock });
                }

                const newSaleRef = doc(collection(db, 'lojas', storeId, 'sales'));
                const newCupomNumber = String((storeDoc.data().saleCounter || 0) + 1).padStart(4, '0');
                
                // --- LIMPEZA DE DADOS (CORREÇÃO DO UNDEFINED) ---
                const cleanItems = cartItems.map(item => ({
                    id: item.id,
                    name: item.name,
                    price: item.price || 0,
                    cost: item.cost || 0,
                    quantity: item.quantity || 1,
                    type: item.type || null,
                    isOS: item.isOS || false,
                    clientId: item.clientId || null // Garante null se não houver cliente
                }));

                const cleanCustomer = selectedCustomer ? { 
                    id: selectedCustomer.id || null, 
                    name: selectedCustomer.name 
                } : { name: 'Cliente Avulso' };
                
                const saleData = {
                    items: cleanItems, 
                    subtotal, 
                    discount: discountAmount, 
                    total, 
                    paid, 
                    change: Math.max(0, -balance), 
                    paymentMethods: payments, 
                    seller: { id: user.id, name: user.name },
                    customer: cleanCustomer,
                    createdAt: new Date(), 
                    shiftId: shift.id, 
                    cupomNumber: newCupomNumber,
                };
                
                transaction.set(newSaleRef, saleData);

                transaction.update(storeRef, { saleCounter: increment(1) });
    
                cartItems.forEach(item => {
                    if (item.isOS) {
                        const osRef = doc(db, 'lojas', storeId, 'ordensDeServico', item.id);
                        transaction.update(osRef, { status: 'Finalizado' });
                    }
                });

                const currentShiftData = shiftDoc.data();
                transaction.update(shiftRef, {
                    vendas: arrayUnion(newSaleRef.id),
                    totalVendas: (currentShiftData.totalVendas || 0) + total,
                });
                
                return newSaleRef;
            });
    
            setActiveShift(prev => ({
                ...prev, 
                totalVendas: (prev.totalVendas || 0) + total, 
                vendas: [...(prev.vendas || []), saleRef.id]
            }));
    
            const finalSaleDoc = await getDoc(saleRef);
            onSaleSuccess({ ...finalSaleDoc.data(), id: saleRef.id }); 
            
            toast.success("Venda finalizada com sucesso!", { id: toastId });

            if (initialData?.sourceOrder?.id) {
                try {
                    await completeCatalogOrderFn({ orderId: initialData.sourceOrder.id });
                    toast.success('Pedido do catálogo marcado como finalizado.');
                } catch (error) {
                    console.error("Erro ao finalizar pedido do catálogo:", error);
                    toast.error('Falha ao atualizar o status do pedido original.');
                }
            }
            
            resetSale();
        } catch (error) {
            console.error("Erro ao finalizar a venda: ", error);
            toast.error(`Ocorreu um erro: ${error.message}`, { id: toastId });
        }
    };
    
    if (!user) {
        return <p>A carregar dados do vendedor...</p>;
    }
    
    return (
        <div>
            <div className={styles.grid}>
                <div className={styles.mainColumn}>
                    <div className={styles.card}>
                        <div className={styles.cashierBox}>
                            <div><p style={{ margin: 0, color: '#6b7280' }}>Caixa operado por:</p><p style={{ margin: 0, fontWeight: 'bold', fontSize: '1.125rem' }}>{user.name}</p></div>
                            <button onClick={() => setMenuOpen(true)}><EllipsisVerticalIcon /></button>
                        </div>
                    </div>
                    <div className={styles.card}>
                         <div className={styles.searchTypeSelector}>
                            <button onClick={() => { setSearchType('produto'); setSearchTerm(''); }} className={`${styles.searchTypeButton} ${searchType === 'produto' ? styles.searchTypeButtonActive : ''}`}>Buscar Produto</button>
                            <button onClick={() => { setSearchType('os'); setSearchTerm(''); }} className={`${styles.searchTypeButton} ${searchType === 'os' ? styles.searchTypeButtonActive : ''}`}>Buscar O.S.</button>
                        </div>
                        
                        {searchType === 'produto' ? (
                            <div className={styles.inputGrid}>
                                <div className={styles.searchContainer}>
                                    <InputField label="Buscar Produto" placeholder="Digite para buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                                    {searchResults.length > 0 && (
                                        <div className={styles.searchResultContainer}>
                                            {searchResults.map(item => (<div key={item.id} className={styles.searchResultItem} onClick={() => handleAddItemToCart(item)}>{item.nome} - {(item.precoVenda || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}</div>))}
                                        </div>
                                    )}
                                </div>
                                <div className={styles.searchContainer}>
                                    <InputField label="Cliente (Opcional)" placeholder="Buscar cliente..." value={customerSearchTerm} onChange={(e) => setCustomerSearchTerm(e.target.value)} onFocus={() => { if(selectedCustomer) { setCustomerSearchTerm(''); setSelectedCustomer(null); }}} />
                                    {customerSearchResults.length > 0 && (
                                        <div className={styles.searchResultContainer}>
                                            {customerSearchResults.map(client => (<div key={client.id} className={styles.searchResultItem} onClick={() => handleSelectCustomer(client)}>{client.name}</div>))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className={styles.fullWidth}>
                                <div className={styles.searchContainer}>
                                    <InputField label="Buscar O.S. por Nº ou Cliente" placeholder="Digite para buscar..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                                    {searchResults.length > 0 && (
                                        <div className={styles.searchResultContainer}>
                                            {searchResults.map(item => (<div key={item.id} className={styles.searchResultItem} onClick={() => handleAddItemToCart(item)}>{`#${item.osNumber} - ${item.clientName} - ${(item.total || item.totals?.totalLiquido || 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'})}`}</div>))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                    <div className={`${styles.card} ${styles.cartCard}`}>
                        <h3>Itens da Venda</h3>
                        {cartItems.length === 0 ? (<div className={styles.cartEmpty}><ShoppingCartIcon /><h4>Seu carrinho está vazio</h4><p>Adicione produtos ou uma O.S. para começar.</p></div>) : (cartItems.map(item => (
                            <div key={item.id} className={styles.cartItem}>
                                <div>
                                    <p style={{ margin: 0, fontWeight: 'bold' }}>{item.name}</p>
                                    <div className={styles.quantityControl}>
                                        <button onClick={() => handleDecreaseQuantity(item.id)} disabled={item.isOS || item.quantity <= 1}>-</button>
                                        <span>{item.quantity}</span>
                                        <button onClick={() => handleIncreaseQuantity(item.id)} disabled={item.isOS}>+</button>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <p style={{ margin: 0, fontWeight: 'bold' }}>
                                        {(item.price * item.quantity).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                                    </p>
                                    <button onClick={() => handleRemoveItem(item.id)} className={styles.removeButton}><TrashIcon /></button>
                                </div>
                            </div>
                        )))}
                    </div>
                </div>
                <div className={styles.sidebarColumn}>
                        <div className={styles.card}>
                        <h3>Pagamento</h3>
                        <div className={styles.inputGrid}>
                            <SelectField label="Forma" value={currentPayment.method} onChange={e => setCurrentPayment(p => ({...p, method: e.target.value}))}>
                                {paymentMethods.map(method => (
                                    <option key={method.id} value={method.name}>{method.name}</option>
                                ))}
                            </SelectField>
                            <InputField label="Valor (R$)" type="number" value={currentPayment.amount} onChange={e => setCurrentPayment(p => ({...p, amount: e.target.value}))} />
                        </div>
                        <button onClick={handleAddPayment} style={{width: '100%', padding: '0.5rem', marginTop: '1rem', background: '#eef2ff', color: '#4338ca', border: 'none', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer'}}>+ Adicionar Pagamento</button>
                        {payments.length > 0 && (
                            <div style={{marginTop: '1rem'}}>
                                {payments.map((p, i) => (
                                    <div key={i} className={styles.summaryLine}>
                                        <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                            <button onClick={() => handleRemovePayment(i)} className={styles.removeButton} title="Remover Pagamento"><TrashIcon /></button>
                                            {p.method}
                                        </span>
                                        <span>{p.amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className={`${styles.card} ${styles.summaryCard}`}>
                        <h3>Resumo</h3>
                        <div className={styles.summaryLine}><span>Subtotal</span> <span>{subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        {discount.value > 0 && (<div className={styles.summaryLine} style={{color: 'red'}}><span>Desconto</span> <span>- {discountAmount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>)}
                        <div className={`${styles.summaryLine} ${styles.totalLine}`}><span>Total</span> <span>{total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        <div className={`${styles.summaryLine} ${styles.balancePositive}`}><span>Pago</span><span>{paid.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        <div className={`${styles.summaryLine} ${styles.totalLine} ${balance > 0.01 ? styles.balanceNegative : styles.balancePositive}`}><span>{balance > 0.01 ? 'Restante' : 'Troco'}</span><span>{Math.abs(balance).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span></div>
                        <button className={styles.finalizeButton} disabled={balance > 0.01 || cartItems.length === 0} onClick={handleFinalizeSale}>Finalizar Venda</button>
                    </div>
                </div>
            </div>
            <PDVMenuModal 
                isOpen={isMenuOpen} 
                onClose={() => setMenuOpen(false)} 
                seller={user}
                onApplyDiscount={handleApplyDiscount}
                onListSales={handleListSales}
                onCloseShift={() => { onCloseShift(); setMenuOpen(false); }}
            />
            <SalesHistoryModal
                isOpen={isSalesHistoryOpen}
                onClose={() => setIsSalesHistoryOpen(false)}
                seller={user}
                sales={salesHistory}
                isLoading={isHistoryLoading}
                onReprint={onReprint}
            />
        </div>
    );
};

export default NewSaleView;