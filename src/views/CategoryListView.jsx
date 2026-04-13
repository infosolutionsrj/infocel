// src/views/CategoryListView.jsx - VERSÃO COMPLETA COM LAYOUT E BOTÕES ATUALIZADOS

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db, storage } from '../firebaseConfig';
import { collection, getDocs, addDoc, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import toast from 'react-hot-toast';
import styles from './CategoryListView.module.css';
import { LuPencil, LuTrash2, LuLoader } from 'react-icons/lu';
import ImageUploader from '../components/ImageUploader';

const CategoryListView = () => {
    const { currentStore } = useAuth();
    const [categories, setCategories] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    
    const [isEditing, setIsEditing] = useState(null);
    const [categoryName, setCategoryName] = useState('');
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchCategories = useCallback(async () => {
        if (!currentStore?.id) return;
        try {
            const categoriesRef = collection(db, 'lojas', currentStore.id, 'productCategories');
            const querySnapshot = await getDocs(categoriesRef);
            const categoriesData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setCategories(categoriesData);
        } catch (error) {
            toast.error("Não foi possível carregar as categorias.");
        } finally {
            setIsLoading(false);
        }
    }, [currentStore?.id]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleFileChange = (file) => {
        if (file) {
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
        }
    };

    const resetForm = () => {
        setIsEditing(null);
        setCategoryName('');
        setImageFile(null);
        setImagePreview('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!categoryName) {
            toast.error("O nome da categoria é obrigatório.");
            return;
        }
        setIsSubmitting(true);
        let imageUrl = isEditing ? imagePreview : '';

        try {
            if (imageFile) {
                if(isEditing && categories.find(c => c.id === isEditing)?.imageUrl) {
                    const oldImageUrl = categories.find(c => c.id === isEditing).imageUrl;
                    const oldImageRef = ref(storage, oldImageUrl);
                    await deleteObject(oldImageRef).catch(err => console.warn("Imagem antiga não encontrada para apagar:", err));
                }
                
                const storageRef = ref(storage, `stores/${currentStore.id}/category_images/${Date.now()}_${imageFile.name}`);
                const snapshot = await uploadBytes(storageRef, imageFile);
                imageUrl = await getDownloadURL(snapshot.ref);
            }

            const data = { name: categoryName, imageUrl };
            
            if (isEditing) {
                const categoryDoc = doc(db, 'lojas', currentStore.id, 'productCategories', isEditing);
                await updateDoc(categoryDoc, data);
                toast.success("Categoria atualizada com sucesso!");
            } else {
                const categoriesRef = collection(db, 'lojas', currentStore.id, 'productCategories');
                await addDoc(categoriesRef, data);
                toast.success("Nova categoria criada com sucesso!");
            }
            
            resetForm();
            fetchCategories();

        } catch (error) {
            console.error(error);
            toast.error("Ocorreu um erro ao salvar a categoria.");
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const handleEdit = (category) => {
        setIsEditing(category.id);
        setCategoryName(category.name);
        setImagePreview(category.imageUrl || '');
        window.scrollTo(0, 0);
    };

    const handleDelete = async (categoryId, imageUrl) => {
        if (window.confirm("Tem certeza que deseja apagar esta categoria?")) {
            try {
                await deleteDoc(doc(db, 'lojas', currentStore.id, 'productCategories', categoryId));
                if (imageUrl) {
                    const imageRef = ref(storage, imageUrl);
                    await deleteObject(imageRef);
                }
                toast.success("Categoria apagada com sucesso!");
                fetchCategories();
            } catch (error) {
                toast.error("Não foi possível apagar a categoria.");
            }
        }
    };

    if (isLoading) return <p>Carregando...</p>;

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Categorias de Produtos</h1>
            </header>

            <form onSubmit={handleSubmit} className={styles.formCard}>
                <h3>{isEditing ? 'Editar Categoria' : 'Nova Categoria'}</h3>
                
                <ImageUploader 
                    label="Imagem da Categoria"
                    initialImage={imagePreview}
                    onFileSelect={handleFileChange}
                />

                <div className={styles.inputGroup}>
                    <label htmlFor="categoryName">Nome da Categoria</label>
                    <input 
                        id="categoryName"
                        type="text" 
                        placeholder="Ex: Capas e Películas" 
                        value={categoryName} 
                        onChange={(e) => setCategoryName(e.target.value)} 
                    />
                </div>
                
                <div className={styles.formActions}>
                    {isEditing && <button type="button" onClick={resetForm} className={styles.cancelButton}>Cancelar Edição</button>}
                    <button type="submit" disabled={isSubmitting} className={styles.saveButton}>
                        {isSubmitting ? <LuLoader className={styles.spinner} /> : 'Salvar Categoria'}
                    </button>
                </div>
            </form>

            <div className={styles.listContainer}>
                {categories.map(cat => (
                    <div key={cat.id} className={styles.categoryItem}>
                        <img src={cat.imageUrl || 'https://via.placeholder.com/50'} alt={cat.name} className={styles.categoryImage} />
                        <span className={styles.categoryName}>{cat.name}</span>
                        
                        <div className={styles.categoryActions}>
                            <button 
                                onClick={() => handleEdit(cat)} 
                                title="Editar"
                                className={`${styles.actionButton} ${styles.editButton}`}
                            >
                                <LuPencil size={16} />
                            </button>
                            <button 
                                onClick={() => handleDelete(cat.id, cat.imageUrl)} 
                                title="Excluir"
                                className={`${styles.actionButton} ${styles.deleteButton}`}
                            >
                                <LuTrash2 size={16} />
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default CategoryListView;