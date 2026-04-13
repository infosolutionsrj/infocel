// src/views/InventoryFormView.jsx (VERSÃO CORRIGIDA COM ESTOQUE MÍNIMO)

import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, storage } from '../firebaseConfig';
import { doc, setDoc, addDoc, collection, getDoc, getDocs } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import toast from 'react-hot-toast';

import styles from './InventoryFormView.module.css';
import { useAuth } from '../contexts/AuthContext';

import InputField from '../components/InputField';
import SelectField from '../components/SelectField';
import ToggleSwitch from '../components/ToggleSwitch';
import ImageUploader from '../components/ImageUploader';

const InventoryFormView = () => {
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;
    const navigate = useNavigate();
    const { itemId } = useParams();
    const isEditing = Boolean(itemId);

    const defaultState = {
        nome: '',
        codigo: '',
        tipo: 'Peça',
        precoVenda: '',
        precoCusto: '',
        estoqueAtual: 0,
        estoqueMinimo: 0, // ▼▼▼ 1. CAMPO 'estoqueMinimo' ADICIONADO DE VOLTA AO ESTADO ▼▼▼
        visibility: 'pos_only',
        imageUrl: '',
        category: '',
    };
    const [itemData, setItemData] = useState(defaultState);
    const [imageFile, setImageFile] = useState(null);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [imagePreview, setImagePreview] = useState('');
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        const fetchCategories = async () => {
            if (!storeId) return;
            try {
                const catRef = collection(db, 'lojas', storeId, 'productCategories');
                const catSnap = await getDocs(catRef);
                const categoriesData = catSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setCategories(categoriesData);
            } catch (error) {
                toast.error("Erro ao carregar as categorias.");
            }
        };
        fetchCategories();
    }, [storeId]);


    useEffect(() => {
        const fetchItem = async () => {
            if (isEditing && storeId) {
                const itemRef = doc(db, 'lojas', storeId, 'inventory', itemId);
                const docSnap = await getDoc(itemRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    setItemData({ ...defaultState, ...data });
                    if (data.imageUrl) {
                        setImagePreview(data.imageUrl);
                    }
                } else {
                    toast.error("Item não encontrado.");
                    navigate('/inventario');
                }
            } else {
                setItemData(defaultState);
                setImagePreview('');
            }
        };
        fetchItem();
    }, [itemId, storeId, isEditing, navigate]);


    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setItemData(prev => ({ ...prev, [name]: value }));
    };

    const handleImageChange = (file) => {
        if (file) {
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };
    
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!storeId) {
            toast.error("ID da loja não encontrado.");
            return;
        }
        const toastId = toast.loading('Salvando item...');
        if (imageFile) {
            const storageRef = ref(storage, `stores/${storeId}/inventory_images/${Date.now()}_${imageFile.name}`);
            const uploadTask = uploadBytesResumable(storageRef, imageFile);
            uploadTask.on('state_changed', 
                (snapshot) => {
                    const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                    setUploadProgress(progress);
                }, 
                (error) => {
                    console.error("Erro no upload: ", error);
                    toast.error('Falha ao enviar a imagem.', { id: toastId });
                }, 
                async () => {
                    const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                    saveItemToFirestore(downloadURL, toastId);
                }
            );
        } else {
            saveItemToFirestore(itemData.imageUrl, toastId);
        }
    };

    const saveItemToFirestore = async (imageUrl, toastId) => {
        // Como 'estoqueMinimo' agora faz parte do estado, ele será salvo automaticamente.
        const dataToSave = { ...itemData, imageUrl: imageUrl };
        try {
            if (isEditing) {
                const itemRef = doc(db, 'lojas', storeId, 'inventory', itemId);
                await setDoc(itemRef, dataToSave, { merge: true });
                toast.success('Item atualizado com sucesso!', { id: toastId });
            } else {
                const inventoryRef = collection(db, 'lojas', storeId, 'inventory');
                await addDoc(inventoryRef, { ...dataToSave, createdAt: new Date() });
                toast.success('Novo item salvo com sucesso!', { id: toastId });
            }
            navigate('/inventario', { state: { refresh: true } });
        } catch (error) {
            console.error("Erro ao salvar no Firestore:", error);
            toast.error("Ocorreu um erro ao salvar o item.", { id: toastId });
        }
    };


    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1 className={styles.title}>{isEditing ? 'Editar Item' : 'Novo Item no Estoque'}</h1>
            </header>
            <form className={styles.form} onSubmit={handleSubmit}>
                
                <ImageUploader 
                    label="Foto do Produto"
                    initialImage={imagePreview}
                    onFileSelect={handleImageChange}
                />
                
                {uploadProgress > 0 && uploadProgress < 100 && 
                    <progress value={uploadProgress} max="100" style={{width: '100%', marginBottom: '1rem'}} />
                }

                <div className={styles.grid}>
                    <InputField label="Nome do Item*" name="nome" value={itemData.nome} onChange={handleInputChange} />
                    <InputField label="Código (SKU / Barras)" name="codigo" value={itemData.codigo} onChange={handleInputChange} />
                </div>

                <div className={`${styles.grid} ${styles.marginTop}`}>
                     <SelectField label="Tipo*" name="tipo" value={itemData.tipo} onChange={handleInputChange}>
                        <option value="Peça">Peça</option>
                        <option value="Item">Item</option>
                        <option value="Serviço">Serviço</option>
                    </SelectField>
                     <SelectField label="Categoria" name="category" value={itemData.category} onChange={handleInputChange}>
                        <option value="">Sem Categoria</option>
                        {categories.map(cat => (
                            <option key={cat.id} value={cat.name}>{cat.name}</option>
                        ))}
                    </SelectField>
                </div>

                <div className={`${styles.grid} ${styles.marginTop}`}>
                    <InputField label="Preço de Custo (R$)" name="precoCusto" type="number" value={itemData.precoCusto} onChange={handleInputChange} placeholder="0.00" />
                    <InputField label="Preço de Venda (R$)*" name="precoVenda" type="number" value={itemData.precoVenda} onChange={handleInputChange} placeholder="0.00" />
                </div>

                {/* ▼▼▼ 2. CAMPO 'estoqueMinimo' ADICIONADO AO FORMULÁRIO ▼▼▼ */}
                <div className={`${styles.grid} ${styles.marginTop}`}>
                    <InputField label="Estoque Atual*" name="estoqueAtual" type="number" value={itemData.estoqueAtual} onChange={handleInputChange} />
                    <InputField label="Estoque Mínimo" name="estoqueMinimo" type="number" value={itemData.estoqueMinimo} onChange={handleInputChange} placeholder="0" />
                </div>
                
                <ToggleSwitch
                    label="Exibir no Catálogo Online"
                    name="visibility"
                    checked={itemData.visibility === 'pos_and_catalog'}
                    onChange={handleInputChange}
                />
                
                <footer className={styles.footer}>
                    <button type="button" onClick={() => navigate('/inventario')} className={`${styles.button} ${styles.cancelButton}`}>Cancelar</button>
                    <button type="submit" className={`${styles.button} ${styles.saveButton}`}>Salvar Item</button>
                </footer>
            </form>
        </div>
    );
};

export default InventoryFormView;