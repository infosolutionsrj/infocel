// src/views/ProductFormView.jsx

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, functions } from '../firebaseConfig';
import { doc, getDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import styles from './InventoryFormView.module.css'; // Reutilizando estilos
import InputField from '../components/InputField'; // Supondo que você tem esses componentes
import SelectField from '../components/SelectField';

// Nossas Cloud Functions
const createProductFn = httpsCallable(functions, 'createProduct');
const updateProductFn = httpsCallable(functions, 'updateProduct');

const ProductFormView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;
    const navigate = useNavigate();
    const { productId } = useParams();
    const isEditing = Boolean(productId);

    const defaultState = {
        name: '',
        description: '',
        price: '',
        category: 'Geral',
        visibility: 'pos_only',
        imageUrl: null,
    };
    const [productData, setProductData] = useState(defaultState);

    useEffect(() => {
        const fetchProduct = async () => {
            if (isEditing && storeId) {
                const productRef = doc(db, 'lojas', storeId, 'products', productId);
                const docSnap = await getDoc(productRef);
                if (docSnap.exists()) {
                    setProductData({ ...defaultState, ...docSnap.data() });
                } else {
                    toast.error("Produto não encontrado.");
                    navigate('/catalogo');
                }
            } else {
                setProductData(defaultState);
            }
        };
        fetchProduct();
    }, [productId, storeId, isEditing, navigate]);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setProductData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!storeId) { toast.error("ID da loja não encontrado."); return; }
        if (!productData.name || !productData.price) {
            toast.error('Nome e Preço são obrigatórios.');
            return;
        }

        const toastId = toast.loading(isEditing ? 'Atualizando produto...' : 'Criando produto...');
        try {
            if (isEditing) {
                await updateProductFn({ productId, data: productData });
                toast.success('Produto atualizado!', { id: toastId });
            } else {
                await createProductFn(productData);
                toast.success('Novo produto criado!', { id: toastId });
            }
            navigate('/catalogo', { state: { refresh: true } }); // Envia sinal para recarregar lista
        } catch (error) {
            console.error("Erro ao salvar produto:", error);
            toast.error(error.message || "Ocorreu um erro.", { id: toastId });
        }
    };

    if (!currentStore) return <p>Carregando...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1 className={styles.title}>{isEditing ? 'Editar Produto' : 'Novo Produto no Catálogo'}</h1>
            </header>
            <form className={styles.form} onSubmit={handleSubmit}>
                {/* Adapte os campos conforme necessário */}
                <InputField label="Nome do Produto*" name="name" value={productData.name} onChange={handleInputChange} />
                <InputField label="Descrição" name="description" value={productData.description} onChange={handleInputChange} />
                <InputField label="Preço de Venda (R$)*" name="price" type="number" value={productData.price} onChange={handleInputChange} />
                <InputField label="Categoria" name="category" value={productData.category} onChange={handleInputChange} />
                <SelectField label="Visibilidade" name="visibility" value={productData.visibility} onChange={handleInputChange}>
                    <option value="pos_only">Apenas no PDV</option>
                    <option value="pos_and_catalog">PDV e Catálogo Online</option>
                </SelectField>
                {/* Adicionar campo de upload de imagem aqui futuramente */}
                <footer className={styles.footer}>
                    <button type="button" onClick={() => navigate('/catalogo')} className={`${styles.button} ${styles.cancelButton}`}>Cancelar</button>
                    <button type="submit" className={`${styles.button} ${styles.saveButton}`}>Salvar Produto</button>
                </footer>
            </form>
        </div>
    );
};

export default ProductFormView;