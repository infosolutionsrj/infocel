import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { db, storage } from '../firebaseConfig';
import { collection, doc, getDoc, getDocs, query, where, updateDoc, runTransaction, increment, Timestamp, addDoc, orderBy, startAt, endAt, limit } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { useAuth } from '../contexts/AuthContext';
import toast from 'react-hot-toast';
import InputField from '../components/InputField';
import TextareaField from '../components/TextareaField';
import SelectField from '../components/SelectField';
import CheckboxField from '../components/CheckboxField';
import styles from './NewOSFormView.module.css';
import historyStyles from './OSHistory.module.css';

const TrashIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" width="20" height="20"> <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.124-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.077-2.09.921-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /> </svg> );
const CameraIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5} style={{ margin: '0 auto' }}> <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.776 48.776 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" /> <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" /> </svg> );
const EyeIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"> <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /> <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /> </svg> );
const XCircleIcon = () => ( <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="white"> <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /> </svg> );

const formLayoutStyle = {
  form: { backgroundColor: 'white', padding: '2rem', borderRadius: '1rem', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' },
  title: { fontSize: '2.25rem', fontWeight: 'bold', color: '#1f2937' },
  backButton: { color: '#3b82f6', fontWeight: '600', textDecoration: 'none', cursor: 'pointer', background: 'none', border: 'none', fontSize: '1rem' },
  section: { marginTop: '2.5rem' },
  sectionTitle: { fontSize: '1.125rem', fontWeight: '600', borderBottom: '1px solid #e5e7eb', paddingBottom: '0.5rem', marginBottom: '1.5rem' },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' },
  grid4Cols: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1.5rem' },
  footer: { marginTop: '2.5rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem' },
  button: { padding: '0.75rem 1.5rem', fontWeight: '600', borderRadius: '0.5rem', border: 'none', cursor: 'pointer' },
  cancelButton: { backgroundColor: '#e5e7eb', color: '#1f2937' },
  saveButton: { backgroundColor: '#3b82f6', color: 'white' }
};

const NewOSFormView = () => {
    const navigate = useNavigate();
    const { osId } = useParams();
    const { currentUser, currentStore } = useAuth();
    const storeId = currentUser?.storeId; // USA O storeId DO UTILIZADOR LOGADO PARA GARANTIR PERMISSÃO
    const isEditing = Boolean(osId);

    const defaultState = {
        osNumber: `OS-${Date.now().toString().slice(-6)}`,
        clientName: '',
        clientPhone: '',
        clientCpf: '',
        clientEmail: '',
        clientId: null,
        deviceBrand: '',
        deviceModel: '',
        deviceSerial: '',
        accessories: '',
        checklist: { telaTrincada: false, carcacaArranhada: false, naoLiga: false, molhou: false, wifiOk: false, cameraOk: false, microfoneOk: false, audioOk: false, Liga: false },
        reportedIssue: '',
        initialReport: '',
        finalReport: '',
        internalNotes: '',
        assignedTechnician: '',
        status: 'Orçamento',
        estimatedCompletionDate: '',
        clientAgreement: false,
        imageUrls: []
    };

    const [osData, setOsData] = useState(defaultState);
    const [clientSearchTerm, setClientSearchTerm] = useState('');
    const [clientSearchResults, setClientSearchResults] = useState([]);
    const [isClientSearchActive, setIsClientSearchActive] = useState(false);
    const [budgetItems, setBudgetItems] = useState([{ description: '', quantity: 1, unitPrice: '', discount: 0, type: 'Serviço' }]);
    const [errors, setErrors] = useState({});
    const [technicians, setTechnicians] = useState([]);
    const [inventorySearchResults, setInventorySearchResults] = useState([]);
    const [activeInventorySearchIndex, setActiveInventorySearchIndex] = useState(null);
    const [imageFilesToUpload, setImageFilesToUpload] = useState([]);
    const [uploadProgress, setUploadProgress] = useState({});
    const [imageToView, setImageToView] = useState(null);
    const [initialDataForCompare, setInitialDataForCompare] = useState(null);
    const [history, setHistory] = useState([]);

    useEffect(() => {
        if (clientSearchTerm.length < 2 || !storeId) {
            setClientSearchResults([]);
            return;
        }
        const delayDebounceFn = setTimeout(async () => {
            try {
                const term = clientSearchTerm.charAt(0).toUpperCase() + clientSearchTerm.slice(1);
                const q = query(collection(db, 'lojas', storeId, 'clientes'), orderBy('name'), startAt(term), endAt(term + '\uf8ff'), limit(5));
                const snapshot = await getDocs(q);
                setClientSearchResults(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            } catch (error) { console.error("Erro ao buscar clientes:", error); }
        }, 300);
        return () => clearTimeout(delayDebounceFn);
    }, [clientSearchTerm, storeId]);

    useEffect(() => {
        const fetchInitialData = async () => {
            if (!storeId) return;
            try {
                const techRef = collection(db, "lojas", storeId, "funcionarios");
                const q = query(techRef, where("roleId", "in", ["tecnico", "admin"]));
                const querySnapshot = await getDocs(q);
                const techList = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                setTechnicians(techList);
            } catch (error) { console.error("Erro ao buscar técnicos:", error); }

            if (isEditing) {
                try {
                    const osDocRef = doc(db, 'lojas', storeId, 'ordensDeServico', osId);
                    const docSnap = await getDoc(osDocRef);
                    if (docSnap.exists()) {
                        const fetchedData = docSnap.data();
                        setOsData(fetchedData);
                        setClientSearchTerm(fetchedData.clientName);
                        setBudgetItems(fetchedData.budgetItems || [{ description: '', quantity: 1, unitPrice: '', discount: 0, type: 'Serviço' }]);
                        setInitialDataForCompare(fetchedData);
                        const historyRef = collection(db, 'lojas', storeId, 'ordensDeServico', osId, 'history');
                        const historyQuery = query(historyRef, orderBy('timestamp', 'desc'));
                        const historySnapshot = await getDocs(historyQuery);
                        setHistory(historySnapshot.docs.map(doc => ({id: doc.id, ...doc.data()})));
                    } else {
                        toast.error("Ordem de Serviço não encontrada!");
                        navigate('/os');
                    }
                } catch (error) {
                    console.error("Erro ao buscar OS ou seu histórico:", error);
                    toast.error("Falha ao carregar dados da Ordem de Serviço.");
                }
            } else {
                setOsData(defaultState);
                setClientSearchTerm('');
                setBudgetItems([{ description: '', quantity: 1, unitPrice: '', discount: 0, type: 'Serviço' }]);
                setInitialDataForCompare(null);
            }
        };
        fetchInitialData();
    }, [storeId, osId, navigate, isEditing]);

    const handleSelectClient = (client) => {
        setOsData(prev => ({ 
            ...prev, 
            clientName: client.name || '', 
            clientPhone: client.phone || '', 
            clientCpf: client.cpf || '',
            clientEmail: client.email || '',
            clientId: client.id 
        }));
        setClientSearchTerm(client.name);
        setClientSearchResults([]);
        setIsClientSearchActive(false);
    };

    const handleInventorySearch = async (searchTerm) => {
        if (!storeId || !searchTerm || searchTerm.length < 2) { setInventorySearchResults([]); return; }
        try {
            const inventoryRef = collection(db, "lojas", storeId, "inventory");
            const q = query(inventoryRef, where("nome", ">=", searchTerm), where("nome", "<=", searchTerm + '\uf8ff'));
            const querySnapshot = await getDocs(q);
            setInventorySearchResults(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        } catch (error) { console.error("Erro ao buscar inventory:", error); }
    };

    const handleSelectInventoryItem = (index, item) => {
        const newItems = [...budgetItems];
        newItems[index] = {
            ...newItems[index],
            inventoryId: item.id,
            description: item.nome,
            unitPrice: item.precoVenda || item.preco || '',
            type: item.tipo || 'Peça',
        };
        setBudgetItems(newItems);
        setInventorySearchResults([]);
        setActiveInventorySearchIndex(null);
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        if (name && name.startsWith('checklist-')) {
            const checkName = name.split('-')[1];
            setOsData(prev => ({ ...prev, checklist: { ...prev.checklist, [checkName]: checked } }));
            return;
        }
        if (name) {
            setOsData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
        }
    };

    const handleClientSearchChange = (e) => {
        setClientSearchTerm(e.target.value);
        setOsData(prev => ({ ...prev, clientName: e.target.value, clientId: null }));
        setIsClientSearchActive(true);
    };

    const handleBudgetItemChange = (index, event) => {
        const { name, value } = event.target;
        const newItems = [...budgetItems];
        newItems[index][name] = value;
        setBudgetItems(newItems);
        if (name === 'description') {
            handleInventorySearch(value);
            setActiveInventorySearchIndex(index);
        }
    };

    const addBudgetItem = () => setBudgetItems([...budgetItems, { description: '', quantity: 1, unitPrice: '', discount: 0, type: 'Serviço' }]);
    const removeBudgetItem = (index) => setBudgetItems(budgetItems.filter((_, i) => i !== index));

    const handleImageChange = (e) => {
        if (e.target.files && e.target.files.length > 0) {
            setImageFilesToUpload(prev => [...prev, ...Array.from(e.target.files)]);
        }
    };

    const handleRemoveNewImage = (index) => {
        setImageFilesToUpload(prev => prev.filter((_, i) => i !== index));
    };

    const handleDeleteExistingImage = async (imageUrlToDelete) => {
        if (!window.confirm("Tem certeza que deseja excluir esta imagem?")) return;
        try {
            const imageRef = ref(storage, imageUrlToDelete);
            await deleteObject(imageRef);
            const updatedUrls = (osData.imageUrls || []).filter(url => url !== imageUrlToDelete);
            setOsData(prev => ({ ...prev, imageUrls: updatedUrls }));
            if (osId) {
                const osRef = doc(db, 'lojas', storeId, 'ordensDeServico', osId);
                await updateDoc(osRef, { imageUrls: updatedUrls });
            }
            toast.success("Imagem excluída com sucesso!");
        } catch (error) {
            console.error("Erro ao excluir imagem:", error);
            toast.error("Falha ao excluir imagem.");
        }
    };

    const totals = budgetItems.reduce((acc, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const price = parseFloat(item.unitPrice) || 0;
        const disc = parseFloat(item.discount) || 0;
        
        const bruto = qty * price;
        const liquido = bruto - disc;

        acc.totalBruto += bruto;
        acc.totalDesconto += disc;
        acc.totalLiquido += liquido;
        
        if(item.type === 'Produto' || item.type === 'Peça') {
            acc.totalProdutos += liquido;
        } else {
            acc.totalServicos += liquido;
        }

        return acc;
    }, { totalBruto: 0, totalDesconto: 0, totalLiquido: 0, totalProdutos: 0, totalServicos: 0 });

    const validateForm = () => {
        const newErrors = {};
        if (!osData.clientName) newErrors.clientName = "O nome do cliente é obrigatório.";
        if (!osData.clientPhone) newErrors.clientPhone = "O telefone do cliente é obrigatório.";
        if (!osData.deviceBrand) newErrors.deviceBrand = "A marca é obrigatória.";
        if (!osData.deviceModel) newErrors.deviceModel = "O modelo é obrigatório.";
        if (!osData.reportedIssue) newErrors.reportedIssue = "O defeito reclamado é obrigatório.";
        if (!osData.clientAgreement) newErrors.clientAgreement = "É preciso concordar com os termos.";
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateForm()) { toast.error("Por favor, preencha todos os campos obrigatórios."); return; }
        
        if (!storeId) { 
            toast.error("ERRO CRÍTICO: ID da Loja não encontrado! Verifique o AuthContext."); 
            return; 
        }

        const toastId = toast.loading("Salvando Ordem de Serviço...");
        const uploadedImageUrls = [...(osData.imageUrls || [])];
        try {
            const uploadPromises = imageFilesToUpload.map(file => {
                const imageRef = ref(storage, `os-images/${storeId}/${osData.osNumber}/${file.name}`);
                const uploadTask = uploadBytesResumable(imageRef, file);
                return new Promise((resolve, reject) => {
                    uploadTask.on('state_changed',
                        (snapshot) => setUploadProgress(prev => ({ ...prev, [file.name]: (snapshot.bytesTransferred / snapshot.totalBytes) * 100 })),
                        (error) => reject(error),
                        async () => {
                            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                            uploadedImageUrls.push(downloadURL);
                            resolve();
                        }
                    );
                });
            });
            await Promise.all(uploadPromises);

            const normalizePhoneNumber = (phone) => {
                if (!phone) return '';
                let cleanNumber = phone.toString().replace(/\D/g, '');
                if ((cleanNumber.length === 10 || cleanNumber.length === 11) && !cleanNumber.startsWith('55')) {
                    cleanNumber = '55' + cleanNumber;
                }
                return cleanNumber;
            };

            let finalOsData = {
                ...osData,
                budgetItems,
                totals: totals,
                imageUrls: uploadedImageUrls,
                clientPhone: normalizePhoneNumber(osData.clientPhone),
            };

            if (!isEditing) {
                finalOsData.createdAt = Timestamp.now();
            }

            const isBeingCompleted = isEditing &&
                (finalOsData.status === 'Pronto para Retirada' || finalOsData.status === 'Finalizado') &&
                (initialDataForCompare?.status !== 'Pronto para Retirada' && initialDataForCompare?.status !== 'Finalizado');

            if (isBeingCompleted) {
                finalOsData.finalizadoEm = Timestamp.now();
            } else if (!isEditing) {
                delete finalOsData.finalizadoEm;
            }

            await runTransaction(db, async (transaction) => {
                const osRef = isEditing
                    ? doc(db, 'lojas', storeId, 'ordensDeServico', osId)
                    : doc(collection(db, 'lojas', storeId, 'ordensDeServico'));

                if (isBeingCompleted) {
                    const partsToDeduct = finalOsData.budgetItems.filter(item => item.type === 'Peça' && item.inventoryId);
                    for (const part of partsToDeduct) {
                        const inventoryItemRef = doc(db, 'lojas', storeId, 'inventory', part.inventoryId);
                        transaction.update(inventoryItemRef, { estoqueAtual: increment(-1) });
                    }
                }
                
                const historyRef = collection(osRef, 'history');
                if (isEditing) {
                    if (finalOsData.status !== initialDataForCompare.status) {
                        const historyEntry = {
                            timestamp: Timestamp.now(),
                            user: currentUser.name || currentUser.email,
                            action: `Status alterado de "${initialDataForCompare.status}" para "${finalOsData.status}".`
                        };
                        const newHistoryDocRef = doc(historyRef);
                        transaction.set(newHistoryDocRef, historyEntry);
                    }
                } else {
                    const historyEntry = {
                        timestamp: Timestamp.now(),
                        user: currentUser.name || currentUser.email,
                        action: "Ordem de Serviço criada."
                    };
                    const newHistoryDocRef = doc(historyRef);
                    transaction.set(newHistoryDocRef, historyEntry);
                }
                transaction.set(osRef, finalOsData, { merge: true });
            });

            toast.success(isEditing ? "O.S. atualizada!" : "Nova O.S. salva!", { id: toastId });
            navigate('/os');
        } catch (error) {
            console.error("Erro ao salvar O.S.:", error);
            if (error.code === 'permission-denied') {
                toast.error('Erro de Permissão. Verifique se o ID da loja no seu token de login corresponde ao da loja atual.', { id: toastId, duration: 6000 });
            } else {
                toast.error(`Erro ao salvar: ${error.message}`, { id: toastId });
            }
        }
    };

    if (!currentStore) return <p>A carregar dados da loja...</p>;
    
    return (
        <div>
            <header style={formLayoutStyle.header}>
                <div>
                    <h1 style={formLayoutStyle.title}>{isEditing ? 'Editar OS' : 'Nova Ordem de Serviço'}</h1>
                    <p style={{ color: '#6b7280', fontFamily: 'monospace' }}>{osData.osNumber}</p>
                </div>
                <button onClick={() => navigate('/os')} style={formLayoutStyle.backButton}>&larr; Voltar</button>
            </header>

            <form style={formLayoutStyle.form} onSubmit={handleSubmit}>
                <section>
                    <h2 style={formLayoutStyle.sectionTitle}>1. Dados do Cliente</h2>
                    <div style={formLayoutStyle.grid}>
                        <div className={styles.searchContainer}>
                            <InputField label="Nome do Cliente*" name="clientName" value={clientSearchTerm || osData.clientName} onChange={handleClientSearchChange} onFocus={() => setIsClientSearchActive(true)} onBlur={() => setTimeout(() => setIsClientSearchActive(false), 200)} autoComplete="off" />
                            {errors.clientName && <p style={{ color: 'red', fontSize: '0.8rem' }}>{errors.clientName}</p>}
                            {isClientSearchActive && clientSearchResults.length > 0 && (
                                <ul className={styles.searchResults}>
                                    {clientSearchResults.map(client => (<li key={client.id} onMouseDown={() => handleSelectClient(client)}>{client.name} - {client.phone}</li>))}
                                </ul>
                            )}
                        </div>
                        <InputField label="Telefone / WhatsApp*" name="clientPhone" value={osData.clientPhone} onChange={handleInputChange} />
                        <InputField label="CPF/CNPJ" name="clientCpf" value={osData.clientCpf} onChange={handleInputChange} />
                        <InputField label="E-mail" name="clientEmail" value={osData.clientEmail} onChange={handleInputChange} />
                    </div>
                </section>

                <section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>2. Dados do Equipamento</h2>
                    <div style={formLayoutStyle.grid}>
                        <div>
                            <InputField label="Marca*" name="deviceBrand" value={osData.deviceBrand} onChange={handleInputChange} />
                            {errors.deviceBrand && <p style={{ color: 'red', fontSize: '0.8rem' }}>{errors.deviceBrand}</p>}
                        </div>
                        <div>
                            <InputField label="Modelo*" name="deviceModel" value={osData.deviceModel} onChange={handleInputChange} />
                            {errors.deviceModel && <p style={{ color: 'red', fontSize: '0.8rem' }}>{errors.deviceModel}</p>}
                        </div>
                    </div>
                    <div style={{ ...formLayoutStyle.grid, marginTop: '1.5rem' }}>
                        <InputField label="IMEI / Nº de Série" name="deviceSerial" value={osData.deviceSerial} onChange={handleInputChange} />
                        <InputField label="Acessórios Deixados" name="accessories" value={osData.accessories} onChange={handleInputChange} />
                    </div>
                </section>

                <section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>3. Checklist de Verificação Inicial</h2>
                    <div style={formLayoutStyle.grid4Cols}>
                        <CheckboxField label="Tela Trincada" name="checklist-telaTrincada" checked={!!osData.checklist.telaTrincada} onChange={handleInputChange} />
                        <CheckboxField label="Carcaça Arranhada" name="checklist-carcacaArranhada" checked={!!osData.checklist.carcacaArranhada} onChange={handleInputChange} />
                        <CheckboxField label="Não Liga" name="checklist-naoLiga" checked={!!osData.checklist.naoLiga} onChange={handleInputChange} />
                        <CheckboxField label="Liga" name="checklist-Liga" checked={!!osData.checklist.Liga} onChange={handleInputChange} />
                        <CheckboxField label="Contato com Líquido" name="checklist-molhou" checked={!!osData.checklist.molhou} onChange={handleInputChange} />
                        <CheckboxField label="Wi-Fi OK" name="checklist-wifiOk" checked={!!osData.checklist.wifiOk} onChange={handleInputChange} />
                        <CheckboxField label="Câmera OK" name="checklist-cameraOk" checked={!!osData.checklist.cameraOk} onChange={handleInputChange} />
                        <CheckboxField label="Microfone OK" name="checklist-microfoneOk" checked={!!osData.checklist.microfoneOk} onChange={handleInputChange} />
                        <CheckboxField label="Áudio OK" name="checklist-audioOk" checked={!!osData.checklist.audioOk} onChange={handleInputChange} />
                    </div>
                </section>

                <section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>4. Descrição do Serviço</h2>
                    <TextareaField label="Defeito Reclamado pelo Cliente*" name="reportedIssue" value={osData.reportedIssue} onChange={handleInputChange} />
                    <TextareaField label="Laudo Técnico Inicial" name="initialReport" value={osData.initialReport} onChange={handleInputChange} />
                    <TextareaField label="Laudo/Solução Final" name="finalReport" value={osData.finalReport} onChange={handleInputChange} />
                    <TextareaField label="Observações Internas" name="internalNotes" value={osData.internalNotes} onChange={handleInputChange} />
                </section>

<section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>5. Orçamento e Prazos</h2>
                    
                    {/* Container principal para as linhas do orçamento */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>

                        {/* LINHA 1: CABEÇALHO APENAS COM OS NOMES (LABELS) */}

{/* LINHA 2 (E SEGUINTES): INPUTS (Agora usa classe CSS) */}
        {budgetItems.map((item, index) => (
            <div key={index} className={styles.budgetItemRow}>
                
                <div className={styles.descriptionWrapper}>
                    {/* Passamos a label para ser usada no mobile */}
                    <InputField 
                        label="Descrição" 
                        placeholder="Buscar serviço ou peça" 
                        name="description" 
                        value={item.description} 
                        onChange={(e) => handleBudgetItemChange(index, e)} 
                        onFocus={() => setActiveInventorySearchIndex(index)} 
                        onBlur={() => setTimeout(() => setActiveInventorySearchIndex(null), 200)} 
                        autoComplete="off" 
                    />
                    {activeInventorySearchIndex === index && inventorySearchResults.length > 0 && (
                        <ul className={styles.searchResults}>
                            {inventorySearchResults.map(invItem => (<li key={invItem.id} onMouseDown={() => handleSelectInventoryItem(index, invItem)}>{invItem.nome}</li>))}
                        </ul>
                    )}
                </div>
                
                <SelectField 
                    label="Tipo" // <-- ADICIONADA
                    name="type" 
                    value={item.type} 
                    onChange={(e) => handleBudgetItemChange(index, e)}
                >
                    <option>Serviço</option>
                    <option>Peça</option>
                </SelectField>

                <InputField 
                    label="Qtd." // <-- ADICIONADA
                    type="number" 
                    name="quantity" 
                    value={item.quantity} 
                    onChange={(e) => handleBudgetItemChange(index, e)} 
                />

                <InputField 
                    label="R$ Unit." // <-- ADICIONADA
                    type="number" 
                    name="unitPrice" 
                    value={item.unitPrice} 
                    onChange={(e) => handleBudgetItemChange(index, e)} 
                />

                <InputField 
                    label="R$ Desc." // <-- ADICIONADA
                    type="number" 
                    name="discount" 
                    value={item.discount} 
                    onChange={(e) => handleBudgetItemChange(index, e)} 
                />

                <button 
                    type="button" 
                    onClick={() => removeBudgetItem(index)} 
                    disabled={budgetItems.length === 1} 
                    className={styles.removeButton}
                >
                    <TrashIcon />
                </button>
            </div>
        ))}
    </div>

                    <div className={styles.budgetFooter}>
                        <button type="button" onClick={addBudgetItem} className={styles.addBudgetItemButton}>+ Adicionar Item</button>
                        <span className={styles.totalText}>Total: {totals.totalLiquido.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                    </div>

                    <div style={{ ...formLayoutStyle.grid, marginTop: '1.5rem' }}>
                        <SelectField label="Técnico Responsável" name="assignedTechnician" value={osData.assignedTechnician} onChange={handleInputChange}>
                            <option value="">Selecione um técnico</option>
                            {technicians.map(tech => <option key={tech.id} value={tech.name}>{tech.name}</option>)}
                        </SelectField>
                        <SelectField label="Status*" name="status" value={osData.status} onChange={handleInputChange}>
                            <option>Aguardando Aprovação</option>
                            <option>Aprovado</option>
                            <option>Em Andamento</option>
                            <option>Pronto para Retirada</option>
                            <option>Cancelado</option>
                        </SelectField>
                        <InputField label="Previsão de Entrega" type="date" name="estimatedCompletionDate" value={osData.estimatedCompletionDate} onChange={handleInputChange} />
                    </div>
                </section>

                <section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>6. Fotos do Equipamento</h2>
                    <div className={styles.imagePreviewContainer}>
                        {(osData.imageUrls || []).map((url, index) => (
                            <div key={index} className={styles.imagePreviewWrapper}>
                                <img src={url} alt={`Foto ${index + 1}`} />
                                <div className={styles.imageOverlay}>
                                    <button type="button" onClick={() => setImageToView(url)}><EyeIcon /></button>
                                    <button type="button" onClick={() => handleDeleteExistingImage(url)}><XCircleIcon /></button>
                                </div>
                            </div>
                        ))}
                        {imageFilesToUpload.map((file, index) => (
                            <div key={index} className={styles.imagePreviewWrapper}>
                                <img src={URL.createObjectURL(file)} alt={`Nova foto ${index + 1}`} />
                                <div className={styles.imageOverlay}><button type="button" onClick={() => handleRemoveNewImage(index)}><XCircleIcon /></button></div>
                                {uploadProgress[file.name] > 0 && <div className={styles.progressBar} style={{ width: `${uploadProgress[file.name]}%` }}></div>}
                            </div>
                        ))}
                    </div>
                    <div className={styles.photoUpload} onClick={() => document.getElementById('fileInput').click()}>
                        <CameraIcon /><p>Clique para anexar fotos</p>
                        <input id="fileInput" type="file" multiple onChange={handleImageChange} style={{ display: 'none' }} />
                    </div>
                </section>

                <section style={formLayoutStyle.section}>
                    <h2 style={formLayoutStyle.sectionTitle}>7. Termos e Condições</h2>
                    <div className={styles.terms}><p>1. A garantia do serviço é de 90 dias, cobrindo apenas o defeito reparado. 2. A loja não se responsabiliza por outros defeitos. Faça backup. 3. Equipamentos não retirados em 90 dias serão considerados abandonados.</p></div>
                    <div style={{ marginTop: '1rem' }}>
                        <CheckboxField label="Li e estou de acordo com os termos de serviço.*" name="clientAgreement" checked={!!osData.clientAgreement} onChange={handleInputChange} />
                        {errors.clientAgreement && <p style={{ color: 'red', fontSize: '0.8rem' }}>{errors.clientAgreement}</p>}
                    </div>
                </section>

                {isEditing && history.length > 0 && (
                    <section style={formLayoutStyle.section}>
                        <h2 style={formLayoutStyle.sectionTitle}>Linha do Tempo da OS</h2>
                        <div className={historyStyles.timeline}>
                            {history.map(entry => (
                                <div key={entry.id} className={historyStyles.timelineItem}>
                                    <div className={historyStyles.timelineDot}></div>
                                    <div className={historyStyles.timelineContent}>
                                        <p className={historyStyles.timelineAction}>{entry.action}</p>
                                        <span className={historyStyles.timelineMeta}>
                                            por {entry.user} em {entry.timestamp.toDate().toLocaleString('pt-BR')}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                <footer style={formLayoutStyle.footer}>
                    <button type="button" onClick={() => navigate('/os')} style={{ ...formLayoutStyle.button, ...formLayoutStyle.cancelButton }}>Cancelar</button>
                    <button type="submit" style={{ ...formLayoutStyle.button, ...formLayoutStyle.saveButton }}>Salvar OS</button>
                </footer>
            </form>

            {imageToView && (
                <div className={styles.modalOverlay} onClick={() => setImageToView(null)}>
                    <img src={imageToView} alt="Visualização ampliada" className={styles.modalImage} />
                </div>
            )}
        </div>
    );
};

export default NewOSFormView;