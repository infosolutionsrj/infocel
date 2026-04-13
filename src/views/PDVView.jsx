// src/views/PDVView.jsx - VERSÃO COMPLETA E CORRIGIDA

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebaseConfig';
import { collection, query, where, orderBy, limit, getDocs, doc, setDoc, updateDoc, getDoc } from 'firebase/firestore';
import { useNavigate, useLocation } from 'react-router-dom'; 
import toast from 'react-hot-toast';

import NewSaleView from './NewSaleView';
import OpenCashierModal from '../components/OpenCashierModal';
import ShiftDetailsModal from '../components/ShiftDetailsModal';
import PrintableReceipt from '../components/PrintableReceipt';
import ConfirmationModal from '../components/ConfirmationModal';

const PDVView = () => { 
    const { currentUser, currentStore } = useAuth(); 
    const navigate = useNavigate();
    const location = useLocation(); 
    
    const [currentEmployee, setCurrentEmployee] = useState(null); 
    
    const [activeShift, setActiveShift] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isClosing, setIsClosing] = useState(false);
    const [saleToReprint, setSaleToReprint] = useState(null);
    const [saleToConfirmPrint, setSaleToConfirmPrint] = useState(null);

    // O useEffect para impressão continua o mesmo
    useEffect(() => {
        if (saleToReprint) {
            const timer = setTimeout(() => {
                window.print();
                setSaleToReprint(null);
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [saleToReprint]);

    const fetchInitialData = useCallback(async () => {
        if (!currentUser || !currentStore) {
            setIsLoading(false);
            return;
        }

        try {
            // 1. Busca primeiro os dados do funcionário no Firestore
            const employeeRef = doc(db, 'lojas', currentStore.id, 'funcionarios', currentUser.uid);
            const employeeSnap = await getDoc(employeeRef);

            if (!employeeSnap.exists()) {
                toast.error("Acesso negado. Seu usuário não é um funcionário desta loja.");
                navigate('/dashboard'); // Redireciona se não for funcionário
                return;
            }
            
            // Guarda os dados do funcionário no novo estado
            const employeeData = { id: employeeSnap.id, ...employeeSnap.data() };
            setCurrentEmployee(employeeData);

            // 2. Com o funcionário validado, procura por um caixa ativo
            const shiftsRef = collection(employeeRef, 'caixas'); // Usando a referência do funcionário
            const q = query(shiftsRef, where("fechadoEm", "==", null), orderBy("abertoEm", "desc"), limit(1));
            
            const querySnapshot = await getDocs(q);

            if (!querySnapshot.empty) {
                const shiftDoc = querySnapshot.docs[0];
                setActiveShift({ id: shiftDoc.id, ...shiftDoc.data() });
            }
        } catch (error) {
            console.error("Erro ao buscar dados iniciais do PDV:", error);
            toast.error("Falha ao carregar os dados do caixa.");
        } finally {
            setIsLoading(false);
        }
    }, [currentStore, currentUser, navigate]);
    
    useEffect(() => {
        fetchInitialData();
    }, [fetchInitialData]);


    const handleOpenShift = async (initialValue) => {
    if (!currentEmployee) {
        toast.error("Não foi possível abrir o caixa. Os dados do funcionário não foram carregados.");
        return;
    }

    const newShift = {
        abertoEm: new Date(),
        fechadoEm: null,
        valorInicial: initialValue,
        totalVendas: 0,
        vendas: [],
        operadorId: currentEmployee.id,
        operadorNome: currentEmployee.name,
        storeId: currentStore.id,
    };

        try {
            const toastId = toast.loading("A abrir o caixa...");
            const employeeRef = doc(db, 'lojas', currentStore.id, 'funcionarios', currentEmployee.id);
            const newShiftRef = doc(collection(employeeRef, 'caixas'));
            
            await setDoc(newShiftRef, newShift);
            setActiveShift({ id: newShiftRef.id, ...newShift });
            toast.success("Caixa aberto com sucesso!", { id: toastId });
        } catch (error) {
            console.error("Erro ao abrir novo turno:", error);
            toast.error("Falha ao abrir o caixa.");
        }
    };

    const confirmCloseShift = async (finalValue) => {
         try {
            const toastId = toast.loading("A fechar o caixa...");
            const shiftRef = doc(db, 'lojas', currentStore.id, 'funcionarios', currentEmployee.id, 'caixas', activeShift.id);
            await updateDoc(shiftRef, {
                fechadoEm: new Date(),
                valorFinal: finalValue,
            });
            setActiveShift(null);
            setIsClosing(false);
            toast.success("Caixa fechado com sucesso!", { id: toastId });
            navigate('/dashboard'); 
         } catch (error) {
            console.error("Erro ao fechar o turno:", error);
            toast.error("Falha ao fechar o caixa.");
         }
    };
    
    const handleCloseShift = () => {
        if (!activeShift) return;
        setIsClosing(true);
    };
    
    const handleConfirmPrint = () => {
        if (saleToConfirmPrint) {
            setSaleToReprint(saleToConfirmPrint);
            setSaleToConfirmPrint(null);
        }
    };

    if (isLoading) {
        return (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
                <p>Verificando o estado do caixa...</p>
            </div>
        );
    }

    if (activeShift) {
        return (
            <>
                <NewSaleView
                    user={currentEmployee} 
                    shift={activeShift}
                    setActiveShift={setActiveShift}
                    onCloseShift={handleCloseShift}
                    onSaleSuccess={(sale) => setSaleToConfirmPrint(sale)}
                    onReprint={(sale) => setSaleToReprint(sale)}
                    initialData={location.state} 
                />
                <ShiftDetailsModal
                    isOpen={isClosing}
                    onClose={() => setIsClosing(false)}
                    shift={activeShift}
                    onConfirmClose={confirmCloseShift}
                />
                
                {/* ▼▼▼ ALTERAÇÃO PRINCIPAL AQUI ▼▼▼
                  Trocamos 'storeName={currentStore?.name}' por 'storeInfo={currentStore}'
                  Agora ele passa o objeto inteiro da loja para o componente de impressão.
                */}
                {saleToReprint && <PrintableReceipt sale={saleToReprint} storeInfo={currentStore} />}
                {/* ▲▲▲ FIM DA ALTERAÇÃO ▲▲▲ */}


                <ConfirmationModal
                    isOpen={!!saleToConfirmPrint}
                    onClose={() => setSaleToConfirmPrint(null)}
                    onConfirm={handleConfirmPrint}
                    title="Venda Finalizada com Sucesso!"
                    confirmText="Imprimir Cupom"
                    cancelText="Apenas Finalizar"
                >
                    <p>Deseja imprimir o cupom da venda?</p>
                </ConfirmationModal>
            </>
        );
    } else {
        return (
            <OpenCashierModal
                isOpen={true}
                onOpen={handleOpenShift}
                onClose={() => navigate('/dashboard')}
                isOpeningAllowed={!!currentEmployee} 
            />
        );
    }
};

export default PDVView;