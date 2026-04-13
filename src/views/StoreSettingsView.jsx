// src/views/StoreSettingsView.jsx - VERSÃO COM TOGGLE PARA PEDIDOS FINALIZADOS

import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db, storage } from '../firebaseConfig';
import { doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import toast from 'react-hot-toast';

import styles from './FormView.module.css';
import customStyles from './StoreSettingsView.module.css';

const StoreSettingsView = () => {
    const { currentStore, loading: authLoading, refreshStoreData } = useAuth(); 
    
    const [themeColor, setThemeColor] = useState('#3b82f6');
    const [bannerImage, setBannerImage] = useState(null);
    const [bannerPreview, setBannerPreview] = useState('');
    const [operatingHours, setOperatingHours] = useState({});
    const [showCompletedOrders, setShowCompletedOrders] = useState(false);
    const [loading, setLoading] = useState(false);

    const diasDaSemana = {
        monday: 'Segunda-feira', tuesday: 'Terça-feira', wednesday: 'Quarta-feira',
        thursday: 'Quinta-feira', friday: 'Sexta-feira', saturday: 'Sábado', sunday: 'Domingo'
    };
    
    useEffect(() => {
        if (currentStore) {
            setThemeColor(currentStore.themeColor || '#3b82f6');
            setBannerPreview(currentStore.backgroundImageUrl || '');
            setOperatingHours(currentStore.operatingHours || {
                monday: { opens: '09:00', closes: '18:00', isOpen: true },
                tuesday: { opens: '09:00', closes: '18:00', isOpen: true },
                wednesday: { opens: '09:00', closes: '18:00', isOpen: true },
                thursday: { opens: '09:00', closes: '18:00', isOpen: true },
                friday: { opens: '09:00', closes: '18:00', isOpen: true },
                saturday: { opens: '09:00', closes: '12:00', isOpen: true },
                sunday: { opens: '', closes: '', isOpen: false },
            });
            setShowCompletedOrders(currentStore.showCompletedOrders || false);
        }
    }, [currentStore]);

    const handleHoursChange = (day, field, value) => {
        setOperatingHours(prev => {
            const currentDaySettings = (typeof prev[day] === 'object' && prev[day] !== null) 
                ? prev[day] 
                : {};

            return {
                ...prev,
                [day]: {
                    ...currentDaySettings,
                    [field]: value
                }
            };
        });
    };

    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setBannerImage(file);
            setBannerPreview(URL.createObjectURL(file));
        }
    };
    
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        const toastId = toast.loading('Salvando alterações...');

        try {
            const dataToUpdate = {
                themeColor,
                operatingHours,
                showCompletedOrders,
            };

            if (bannerImage) {
                const storageRef = ref(storage, `store_banners/${currentStore.id}/${bannerImage.name}`);
                const uploadTask = uploadBytesResumable(storageRef, bannerImage);
                await uploadTask;
                const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                dataToUpdate.backgroundImageUrl = downloadURL;
            }

            const storeDocRef = doc(db, 'lojas', currentStore.id);
            await updateDoc(storeDocRef, dataToUpdate);
            const publicStoreDocRef = doc(db, 'publicStoreInfo', currentStore.id);
            await updateDoc(publicStoreDocRef, dataToUpdate);

            await refreshStoreData();
            toast.success('Configurações salvas com sucesso!', { id: toastId });
            setBannerImage(null);

        } catch (error) {
            console.error("Erro ao salvar configurações: ", error);
            toast.error('Erro ao salvar as configurações.', { id: toastId });
        } finally {
            setLoading(false);
        }
    };

    if (authLoading) return <div className={styles.container}>Carregando...</div>;
    if (!currentStore) return <div className={styles.container}>Erro: Loja não encontrada.</div>;

    return (
        <div className={styles.container}>
            <header className={styles.formHeader}>
                <h1>Configurações da Loja e Catálogo</h1>
            </header>

            <form onSubmit={handleSubmit} className={styles.form}>
                
                <h2 className={styles.sectionTitle}>Aparência do Catálogo</h2>
                <div className={styles.formField}>
                    <label htmlFor="themeColor">Cor Principal</label>
                    <div className={customStyles.colorPickerWrapper}>
                        <input type="color" id="themeColor" value={themeColor} onChange={(e) => setThemeColor(e.target.value)} />
                        <span>{themeColor}</span>
                    </div>
                </div>
                <div className={styles.formField}>
                    <label htmlFor="bannerImage">Banner do Topo</label>
                    {bannerPreview && <img src={bannerPreview} alt="Prévia do Banner" className={customStyles.bannerPreview} />}
                    <div className={customStyles.fileInputWrapper}>
                        <label htmlFor="bannerImage" className={customStyles.fileInputLabel}>Escolher Arquivo</label>
                        <input type="file" id="bannerImage" accept="image/*" onChange={handleFileChange} className={customStyles.fileInput} />
                        <span className={customStyles.fileName}>{bannerImage?.name || "Nenhum arquivo escolhido"}</span>
                    </div>
                    <small>Recomendação: 1200x400 pixels</small>
                </div>

                <h2 className={styles.sectionTitle}>Horário de Funcionamento</h2>
                {Object.keys(diasDaSemana).map(day => (
                    <div key={day} className={customStyles.dayRow}>
                        <div className={customStyles.dayLabel}>
                           <input type="checkbox" checked={operatingHours[day]?.isOpen || false} onChange={(e) => handleHoursChange(day, 'isOpen', e.target.checked)} />
                            <span>{diasDaSemana[day]}</span>
                        </div>
                        <div className={customStyles.timeInputs}>
                            <input type="time" value={operatingHours[day]?.opens || ''} onChange={(e) => handleHoursChange(day, 'opens', e.target.value)} disabled={!operatingHours[day]?.isOpen} />
                            <span>às</span>
                            <input type="time" value={operatingHours[day]?.closes || ''} onChange={(e) => handleHoursChange(day, 'closes', e.target.value)} disabled={!operatingHours[day]?.isOpen} />
                        </div>
                    </div>
                ))}
                
                <h2 className={styles.sectionTitle}>Funcionalidades</h2>
                <div className={styles.formField} style={{ display: 'flex', alignItems: 'center' }}>
                    <label htmlFor="showCompletedOrders" className={customStyles.toggleLabel}>
                        Exibir pedidos finalizados na lista de pedidos do catálogo?
                    </label>
                    <label className={customStyles.toggleSwitch}>
                        <input
                            type="checkbox"
                            id="showCompletedOrders"
                            checked={showCompletedOrders}
                            onChange={(e) => setShowCompletedOrders(e.target.checked)}
                        />
                        <span className={customStyles.slider}></span>
                    </label>
                </div>
                
                <div className={styles.actions}>
                    <button type="submit" className={styles.submitButton} disabled={loading}>
                        {loading ? 'Salvando...' : 'Salvar Alterações'}
                    </button>
                </div>
            </form>
        </div>
    );
};

export default StoreSettingsView;