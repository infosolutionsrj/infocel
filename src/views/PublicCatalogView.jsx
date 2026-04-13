// src/views/PublicCatalogView.jsx - VERSÃO COM BOTÃO DE PEDIDOS FUNCIONAL

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom'; // useNavigate foi importado
import { auth, db } from '../firebaseConfig';
import { signOut } from 'firebase/auth';
import { collection, query, where, getDocs, orderBy, limit, addDoc, serverTimestamp } from 'firebase/firestore';
import toast, { Toaster } from 'react-hot-toast';
import styles from './PublicCatalogView.module.css';
import CartModal from '../components/CartModal';
import CustomerAuthModal from '../components/CustomerAuthModal';
import CustomerProfileModal from '../components/CustomerProfileModal';
import { useAuth } from '../contexts/AuthContext';

// --- Ícones para a Barra de Navegação ---
const DiscountIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.33a18.095 18.095 0 005.223-5.223c.542-.827.369-1.908-.33-2.607L11.16 3.66A2.25 2.25 0 009.568 3z" /><path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" /></svg>;
const CartIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c.51 0 .962-.343 1.087-.835l1.823-6.841M2.25 3L2.25 4.5M3.75 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0zM16.5 20.25a1.5 1.5 0 113 0 1.5 1.5 0 01-3 0z" /></svg>;
const OrdersIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h7.5M8.25 12h7.5m-7.5 5.25h7.5M3.75 6.75h.007v.008H3.75V6.75zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zM3.75 12h.007v.008H3.75V12zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 5.25h.007v.008H3.75v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /></svg>;
const ProfileIcon = () => <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg>;

const checkStoreStatus = (operatingHours) => {
    if (!operatingHours) return { isOpen: false, text: "Horários indisponíveis" };
    const diasDaSemana = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const agora = new Date(new Date().toLocaleString("en-US", {timeZone: "America/Sao_Paulo"}));
    const diaAtual = diasDaSemana[agora.getDay()];
    const horarioAtual = agora.getHours() + agora.getMinutes() / 60;
    const horarioDoDia = operatingHours[diaAtual];
    if (!horarioDoDia || !horarioDoDia.isOpen) return { isOpen: false, text: "Fechado agora" };
    try {
        const [horaInicio, minutoInicio] = horarioDoDia.opens.split(':');
        const [horaFim, minutoFim] = horarioDoDia.closes.split(':');
        const inicio = parseInt(horaInicio) + parseInt(minutoInicio) / 60;
        const fim = parseInt(horaFim) + parseInt(minutoFim) / 60;
        if (horarioAtual >= inicio && horarioAtual < fim) return { isOpen: true, text: "Aberto agora" };
        else return { isOpen: false, text: "Fechado agora" };
    } catch (e) {
        console.error("Erro ao processar horário de funcionamento:", e);
        return { isOpen: false, text: "Fechado agora" };
    }
};

const PublicCatalogView = () => {
    const { storeSlug } = useParams();
    const navigate = useNavigate(); // Hook de navegação inicializado
    const [storeInfo, setStoreInfo] = useState(null);
    const [items, setItems] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState('Todos');
    const [cartItems, setCartItems] = useState([]);
    const [isCartOpen, setIsCartOpen] = useState(false);
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    
    const { currentUser } = useAuth();
    const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

    useEffect(() => {
        const fetchCatalogData = async () => {
            if (!storeSlug) {
                setError("Loja não especificada.");
                setLoading(false);
                return;
            }
            try {
                const storesRef = collection(db, 'publicStoreInfo');
                const storeQuery = query(storesRef, where("subdomainSlug", "==", storeSlug), limit(1));
                const storeSnapshot = await getDocs(storeQuery);
                if (storeSnapshot.empty) throw new Error("Loja não encontrada.");

                const storeDoc = storeSnapshot.docs[0];
                const storeData = { id: storeDoc.id, ...storeDoc.data() };
                setStoreInfo(storeData);

                const categoriesRef = collection(db, 'lojas', storeData.id, 'productCategories');
                const categoriesQuery = query(categoriesRef, orderBy("name"));
                const categoriesSnapshot = await getDocs(categoriesQuery);
                const categoriesData = categoriesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setCategories(categoriesData);

                const itemsRef = collection(db, 'lojas', storeData.id, 'inventory');
                const itemsQuery = query(itemsRef, where("visibility", "==", "pos_and_catalog"), orderBy("nome"));
                const itemsSnapshot = await getDocs(itemsQuery);
                const itemsData = itemsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setItems(itemsData);

            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchCatalogData();
    }, [storeSlug]);

    const filteredItems = useMemo(() => {
        if (selectedCategory === 'Todos') return items;
        return items.filter(item => item.category === selectedCategory);
    }, [items, selectedCategory]);

    const addToCart = (itemToAdd) => {
        if (!currentUser) {
            setIsAuthModalOpen(true);
            return;
        }
        setCartItems(prevItems => {
            const existingItem = prevItems.find(item => item.id === itemToAdd.id);
            if (existingItem) {
                return prevItems.map(item =>
                    item.id === itemToAdd.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            } else {
                return [...prevItems, { ...itemToAdd, quantity: 1 }];
            }
        });
        toast.success(`${itemToAdd.nome} adicionado ao carrinho!`);
    };
    
    const updateCartQuantity = (itemId, newQuantity) => {
        if (newQuantity <= 0) removeFromCart(itemId);
        else setCartItems(prevItems => prevItems.map(item => item.id === itemId ? { ...item, quantity: newQuantity } : item));
    };

    const removeFromCart = (itemId) => {
        setCartItems(prevItems => prevItems.filter(item => item.id !== itemId));
    };

    const handleFinalizeOrder = async () => {
        const customerName = currentUser.name || currentUser.displayName;
        const customerContact = currentUser.phone || currentUser.phoneNumber;
        const customerId = currentUser.uid;

        const toastId = toast.loading('Processando seu pedido...');
        try {
            const itemsSummary = cartItems.map(item => `${item.quantity}x ${item.nome}`).join('\n');
            const total = cartItems.reduce((acc, item) => acc + item.precoVenda * item.quantity, 0);

            await addDoc(collection(db, 'lojas', storeInfo.id, 'catalogOrders'), {
                customerName,
                customerContact,
                customerId,
                items: cartItems.map(({ id, nome, quantity, precoVenda }) => ({ itemId: id, itemName: nome, quantity, price: precoVenda })),
                total,
                status: 'pending',
                createdAt: serverTimestamp(),
            });

            const message = `Olá, ${storeInfo.name}! Gostaria de fazer o seguinte pedido:\n\n${itemsSummary}\n\n*Total: ${total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}*\n\nMeu nome é ${customerName}.`;
            const whatsappUrl = `https://wa.me/55${storeInfo.storePhone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
            
            toast.success('Pedido recebido! Finalize no WhatsApp.', { id: toastId });
            window.open(whatsappUrl, '_blank');
            setCartItems([]);
            setIsCartOpen(false);
        } catch (err) {
            toast.error('Não foi possível processar o pedido.', { id: toastId });
            console.error("Erro ao criar pedido:", err);
        }
    };
    
    if (loading) return <div>Carregando...</div>;
    if (error) return <div>Erro: {error}</div>;
    if (!storeInfo) return <div>Loja não encontrada.</div>;

    const displayCategories = [ { id: 'all', name: 'Todos', imageUrl: storeInfo.logoUrl }, ...categories ];
    const storeStatus = checkStoreStatus(storeInfo.operatingHours);
    const totalCartItems = cartItems.reduce((total, item) => total + item.quantity, 0);

    return (
        <div className={styles.pageContainer}>
            <Toaster position="bottom-center" />

            <header 
                className={styles.header}
                style={{ backgroundImage: `url(${storeInfo.backgroundImageUrl || 'https://via.placeholder.com/1200x400'})` }}
            >
                <div className={styles.headerOverlay}></div>
                <div className={styles.headerContent}>
                    <img src={storeInfo.logoUrl || '/logo.png'} alt={`Logo de ${storeInfo.name}`} className={styles.storeLogo} />
                    <div className={styles.storeInfo}>
                        <h1>{storeInfo.name}</h1>
                        <p>📍 {storeInfo.logradouro}, {storeInfo.numero} - {storeInfo.bairro}</p>
                        {storeInfo.storePhone && <p>📞 {storeInfo.storePhone}</p>}
                        <p>
                            <span className={`${styles.statusTag} ${storeStatus.isOpen ? styles.statusOpen : styles.statusClosed}`}>
                                {storeStatus.text}
                            </span>
                        </p>
                    </div>
                </div>
            </header>
            
            <nav className={styles.categoryNav}>
                {displayCategories.map(cat => (
                    <button key={cat.id} className={styles.categoryItem} onClick={() => setSelectedCategory(cat.name)}>
                        <img src={cat.imageUrl || storeInfo.logoUrl || 'https://via.placeholder.com/60'} alt={cat.name} className={styles.categoryImage} style={{ backgroundColor: storeInfo.themeColor || '#ffffff' }}/>
                        <span>{cat.name}</span>
                    </button>
                ))}
            </nav>

            <main className={styles.mainContent}>
                <div className={styles.productsGrid}>
                    {filteredItems.map(item => (
                        <div key={item.id} className={styles.productCard}>
                            <div className={styles.productInfo}>
                                <h3>{item.nome}</h3>
                                <p>{(item.precoVenda || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
                                <button onClick={() => addToCart(item)} className={styles.orderButton} style={{ backgroundColor: storeInfo.themeColor || '#25D366' }}>
                                    Adicionar ao Carrinho
                                </button>
                            </div>
                            {item.imageUrl ? <img src={item.imageUrl} alt={item.nome} className={styles.productImage} /> : <div className={styles.placeholderImage}><span>Sem Imagem</span></div>}
                        </div>
                    ))}
                </div>
            </main>

            <footer className={styles.bottomNav} style={{ backgroundColor: storeInfo.themeColor || '#f59e0b' }}>
                <button className={styles.navButton} onClick={() => alert('Funcionalidade de Descontos a ser implementada!')}>
                    <DiscountIcon />
                    <span>Descontos</span>
                </button>
                <button className={styles.navButton} onClick={() => currentUser ? setIsCartOpen(true) : setIsAuthModalOpen(true)}>
                    <CartIcon />
                    <span>Carrinho</span>
                    {totalCartItems > 0 && (<div className={styles.cartBadge}>{totalCartItems}</div>)}
                </button>
                {/* ▼▼▼ BOTÃO DE PEDIDOS ATUALIZADO ▼▼▼ */}
                <button 
                    className={styles.navButton} 
                    onClick={() => currentUser ? navigate('/pedidos') : setIsAuthModalOpen(true)}
                >
                    <OrdersIcon />
                    <span>Pedidos</span>
                </button>
                {currentUser ? (
                    <button className={styles.navButton} onClick={() => setIsProfileModalOpen(true)}>
                        <ProfileIcon />
                        <span>Perfil</span>
                    </button>
                ) : (
                    <button className={styles.navButton} onClick={() => setIsAuthModalOpen(true)}>
                        <ProfileIcon />
                        <span>Entrar</span>
                    </button>
                )}
            </footer>

            <CartModal 
                isOpen={isCartOpen}
                onClose={() => setIsCartOpen(false)}
                cartItems={cartItems}
                onUpdateQuantity={updateCartQuantity}
                onRemoveItem={removeFromCart}
                onFinalizeOrder={handleFinalizeOrder}
                themeColor={storeInfo.themeColor || '#25D366'}
            />
            
            <CustomerAuthModal 
                isOpen={isAuthModalOpen}
                onClose={() => setIsAuthModalOpen(false)}
                storeId={storeInfo?.id}
            />

            <CustomerProfileModal
                isOpen={isProfileModalOpen}
                onClose={() => setIsProfileModalOpen(false)}
                customerData={currentUser}
                themeColor={storeInfo?.themeColor}
            />
        </div>
    );
};

export default PublicCatalogView;