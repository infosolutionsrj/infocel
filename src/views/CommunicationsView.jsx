// src/views/CommunicationsView.jsx - VERSÃO CORRIGIDA COM JODIT-REACT

import React, { useState, useEffect, useRef } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db, functions } from '../firebaseConfig';
import { httpsCallable } from 'firebase/functions';
import toast from 'react-hot-toast';

import Select from 'react-select';
import JoditEditor from 'jodit-react'; // 1. Importa a nova biblioteca
import styles from './CommunicationsView.module.css';
import { LuSend } from 'react-icons/lu';

// Funções do backend
const sendToStoresCallable = httpsCallable(functions, 'sendCommunicationToStores');
const sendToResellersCallable = httpsCallable(functions, 'sendCommunicationToResellers');

const CommunicationsView = () => {
    const [activeTab, setActiveTab] = useState('stores');
    const [subject, setSubject] = useState('');
    const [body, setBody] = useState('');
    const [recipients, setRecipients] = useState([]);
    const [recipientOptions, setRecipientOptions] = useState([]);
    const [loading, setLoading] = useState(false);
    const editor = useRef(null); // 2. Adiciona a ref para o editor

    useEffect(() => {
        const fetchRecipients = async () => {
            setLoading(true);
            setRecipientOptions([]);
            setRecipients([]);
            let collectionName = activeTab === 'stores' ? 'lojas' : 'resellers';
            
            try {
                const snapshot = await getDocs(collection(db, collectionName));
                const options = snapshot.docs.map(doc => ({
                    value: doc.id,
                    label: `${doc.data().name} (${doc.data().email})`
                }));
                setRecipientOptions(options);
            } catch (error) {
                toast.error(`Não foi possível carregar a lista de ${activeTab}.`);
                console.error("Erro ao buscar destinatários:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchRecipients();
    }, [activeTab]);

    const handleSend = async () => {
        if (!subject || !body || recipients.length === 0) {
            toast.error("Preencha o assunto, a mensagem e selecione pelo menos um destinatário.");
            return;
        }
        
        const isSendToAll = recipients.some(r => r.value === 'ALL');
        const recipientIds = isSendToAll ? 'ALL' : recipients.map(r => r.value);
        
        const callable = activeTab === 'stores' ? sendToStoresCallable : sendToResellersCallable;
        const toastId = toast.loading("A enviar mensagem...");

        try {
            const result = await callable({ subject, body, recipientIds });
            toast.success(result.data.message, { id: toastId });
            setSubject('');
            setBody('');
            setRecipients([]);
        } catch (error) {
            toast.error(error.message, { id: toastId });
        }
    };

    const allOption = { value: 'ALL', label: `Enviar para Todos (${recipientOptions.length})` };

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <h1>Centro de Comunicações</h1>
            </header>
            
            <div className={styles.tabs}>
                <button 
                    className={activeTab === 'stores' ? styles.activeTab : ''}
                    onClick={() => setActiveTab('stores')}
                >
                    Lojas Diretas
                </button>
                <button 
                    className={activeTab === 'resellers' ? styles.activeTab : ''}
                    onClick={() => setActiveTab('resellers')}
                >
                    Revendedores
                </button>
            </div>

            <div className={styles.form}>
                <div className={styles.formGroup}>
                    <label>Destinatários</label>
                    <Select
                        isMulti
                        options={[allOption, ...recipientOptions]}
                        value={recipients}
                        onChange={(selected) => {
                            if (selected.some(s => s.value === 'ALL')) {
                                setRecipients([allOption]);
                            } else {
                                setRecipients(selected);
                            }
                        }}
                        isLoading={loading}
                        placeholder={`Selecione as ${activeTab === 'stores' ? 'lojas' : 'revendedores'}...`}
                        closeMenuOnSelect={false}
                    />
                </div>
                <div className={styles.formGroup}>
                    <label>Assunto</label>
                    <input 
                        type="text" 
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Assunto do email"
                    />
                </div>
                <div className={styles.formGroup}>
                    <label>Mensagem</label>
                    {/* 3. O componente ReactQuill foi substituído pelo JoditEditor */}
                    <JoditEditor
                        ref={editor}
                        value={body}
                        onChange={newContent => setBody(newContent)}
                    />
                </div>
                
                <div className={styles.actions}>
                    <button onClick={handleSend} className={styles.sendButton}>
                        <LuSend size={16} />
                        Enviar Mensagem
                    </button>
                </div>
            </div>
        </div>
    );
};

export default CommunicationsView;