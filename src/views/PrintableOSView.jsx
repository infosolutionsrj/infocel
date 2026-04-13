// src/views/PrintableOSView.jsx - VERSÃO CORRIGIDA

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebaseConfig';
import { useAuth } from '../contexts/AuthContext';
import styles from './PrintableOSView.module.css';

// --- FUNÇÃO HELPER PARA MÁSCARA DE TELEFONE ---
const formatPhone = (phone) => {
    if (!phone) return 'Não informado';
    
    // 1. Limpa tudo exceto dígitos
    let clean = phone.toString().replace(/\D/g, '');
    
    // 2. Remove o "55" se for um número de 13 dígitos (55 + 11)
    if (clean.startsWith('55') && clean.length === 13) {
        clean = clean.substring(2);
    }

    // 3. Aplica máscara (XX) XXXXX-XXXX para 11 dígitos
    if (clean.length === 11) {
        return `(${clean.substring(0, 2)}) ${clean.substring(2, 7)}-${clean.substring(7)}`;
    }
    
    // 4. Aplica máscara (XX) XXXX-XXXX para 10 dígitos
    if (clean.length === 10) {
        return `(${clean.substring(0, 2)}) ${clean.substring(2, 6)}-${clean.substring(6)}`;
    }

    // Retorna o número limpo ou original se não se encaixar nas máscaras
    return phone; 
};

// --- FUNÇÃO HELPER PARA MOEDA (JÁ EXISTIA) ---
const formatCurrency = (value) => (value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const PrintableOSView = () => {
    const navigate = useNavigate();
    const { osId } = useParams();
    const { currentStore } = useAuth();
    const storeId = currentStore?.id;

    const [os, setOs] = useState(null);
    const [client, setClient] = useState(null); 
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!storeId || !osId) {
            if(storeId === undefined) return; 
            if(!osId) navigate('/os');
            return;
        };

        const fetchOSData = async () => {
            setLoading(true);
            try {
                // 1. Busca os dados da Ordem de Serviço
                const osDocRef = doc(db, 'lojas', storeId, 'ordensDeServico', osId);
                const docSnap = await getDoc(osDocRef);
                
                if (docSnap.exists()) {
                    const osData = docSnap.data();
                    setOs(osData);

                    // 2. Se a OS tiver um ID de cliente, busca os dados ATUALIZADOS do cliente
                    if (osData.clientId) {
                        try {
                            const clientDocRef = doc(db, 'lojas', storeId, 'clientes', osData.clientId);
                            const clientSnap = await getDoc(clientDocRef);
                            if (clientSnap.exists()) {
                                setClient(clientSnap.data()); 
                            } else {
                                console.warn("Documento do cliente não encontrado.");
                            }
                        } catch (clientError) {
                            console.error("Erro ao buscar dados do cliente:", clientError);
                        }
                    }
                } else {
                    alert("Ordem de Serviço não encontrada.");
                    navigate('/os');
                }
            } catch (error) {
                console.error("Erro ao buscar dados da OS para impressão:", error);
                alert("Falha ao carregar dados da OS.");
            } finally {
                setLoading(false);
            }
        };
        fetchOSData();
    }, [storeId, osId, navigate]);

    const handlePrint = () => {
      window.print();
    };

    const storeInfo = currentStore || {};
    const fullAddress1 = storeInfo.logradouro ? `${storeInfo.logradouro}, ${storeInfo.numero}` : 'Endereço não informado';
    const fullAddress2 = storeInfo.bairro ? `${storeInfo.bairro} - ${storeInfo.cidade} - ${storeInfo.estado}` : 'Bairro/Cidade não informado';
    
    if (loading) return <p>A carregar dados para impressão...</p>;
    if (!os) return null;

    // --- LÓGICA DE FORMATAÇÃO DO ENDEREÇO DO CLIENTE ---
    const clientData = client || {}; 
    const osData = os || {}; 
    
    // 1. Define as partes do endereço
    const part1 = clientData.rua 
        ? `${clientData.rua}, ${clientData.numero || 's/n'}` 
        : null;
        
    const part2 = clientData.bairro
        ? `${clientData.bairro} - ${clientData.cidade || ''} - ${clientData.estado || ''}`
        : null;

    // 2. Combina as partes em uma única string
    let fullClientAddress = 'Endereço não informado';
    if (part1 && part2) {
        fullClientAddress = `${part1} - ${part2}`;
    } else if (part1) {
        fullClientAddress = part1;
    }
    // ----------------------------------------------------

    return (
    <div className={styles.pageContainer}>
            <header className={styles.printHeader}>
                <h1 style={{fontSize: '1.5rem', margin: 0}}>Imprimir Ordem de Serviço</h1>
                <div>
                    <button onClick={() => navigate(-1)} className={styles.button}>Voltar</button>
                    <button onClick={handlePrint} className={`${styles.button} ${styles.printButton}`}>Imprimir / Salvar PDF</button>
                </div>
            </header>
            
            <div className={styles.printableArea}>
                {/* CABEÇALHO */}
                <div className={styles.header}>
                    <div className={styles.headerLeft}>
                        {storeInfo.logoUrl ? <img src={storeInfo.logoUrl} alt="Logo" className={styles.logo}/> : <h2>{storeInfo.name}</h2>}
                        <p><strong>{storeInfo.name}</strong></p>                        
                        {/* ▼▼▼ ALTERAÇÃO FEITA AQUI ▼▼▼ */}
                        <p>CNPJ: {storeInfo.cpfCnpj || 'Não informado'}</p>
                        {/* ▲▲▲ FIM DA ALTERAÇÃO ▲▲▲ */}

                        <p>{fullAddress1}</p>
                        <p>{fullAddress2}</p>
                        <p>Email: {storeInfo.email || 'Não informado'}</p>
                    </div>
                    <div className={styles.headerRight}>
                        <div className={styles.osNumberBox}>
                            <h3>ORDEM DE SERVIÇO Nº{os.osNumber}</h3>
                            <p>(Ordem de serviço sem andamento)</p>
                        </div>
                        <div className={styles.dateBox}>
                            <p><strong>Data / Hora de entrada:</strong> {os.createdAt?.toDate().toLocaleString('pt-BR')}</p>
                            <p><strong>Data / Hora de saída/entrega:</strong> {os.finalizadoEm ? os.finalizadoEm.toDate().toLocaleString('pt-BR') : 'Não finalizada'}</p>
                            <p><strong>Responsável:</strong> {storeInfo.name}</p>
                            <p><strong>Celular:</strong> {storeInfo.storePhone || 'Não informado'}</p>
                        </div>
                    </div>
                </div>

                {/* DADOS DO CLIENTE */}
                <div className={`${styles.section} ${styles.clientSection}`}>
                    <p><strong>CLIENTE:</strong> {clientData.name || osData.clientName}</p>
                    <p><strong>CPF/CNPJ:</strong> {clientData.cpf || osData.clientCpf || 'Não informado'}</p>
                    <p><strong>Telefone:</strong> {formatPhone(clientData.phone || osData.clientPhone)}</p>
                    <p><strong>Email:</strong> {clientData.email || osData.clientEmail || 'Não informado'}</p>
                    <p><strong>Endereço:</strong> {fullClientAddress}</p>
                </div>

                {/* DADOS DO EQUIPAMENTO */}
                <div className={`${styles.section} ${styles.equipmentSection}`}>
                    <div className={styles.sectionTitle}>EQUIPAMENTO(S) DESTA ORDEM DE SERVIÇO</div>
                    <div className={styles.grid}>
                        <p><strong>Equipamento:</strong> {os.deviceModel}</p>
                        <p><strong>Marca:</strong> {os.deviceBrand}</p>
                        <p><strong>Nº Série:</strong> {os.deviceSerial}</p>
                        <p><strong>Status:</strong> {os.status}</p>
                        <p><strong>Técnico responsável:</strong> {os.assignedTechnician || 'Não definido'}</p>
                        <p></p> {/* Espaço em branco para alinhar grid */}
                        <p className={styles.fullWidth}><strong>Problema:</strong> {os.reportedIssue}</p>
                        <p className={styles.fullWidth}><strong>Laudo/Solução:</strong> {os.finalReport || os.initialReport || 'Aguardando laudo'}</p>
                        <p className={styles.fullWidth}><strong>Acessórios:</strong> {os.accessories || 'Nenhum'}</p>
                    </div>
                </div>

                {/* ITENS DO ORÇAMENTO */}
                <div className={styles.section}>
                    <table className={styles.itemTable}>
                        <thead>
                            <tr>
                                <th>Produtos / Serviços</th>
                                <th>Qtd.</th>
                                <th>R$ Unitário</th>
                                <th>R$ Bruto</th>
                                <th>Desconto</th>
                                <th>R$ Líquido</th>
                            </tr>
                        </thead>
                        <tbody>
                            {os.budgetItems && os.budgetItems.map((item, index) => {
                                const bruto = (item.quantity || 0) * (item.unitPrice || 0);
                                const liquido = bruto - (item.discount || 0);
                                return (
                                    <tr key={index}>
                                        <td>{item.description}</td>
                                        <td>{item.quantity}</td>
                                        <td>{formatCurrency(item.unitPrice)}</td>
                                        <td>{formatCurrency(bruto)}</td>
                                        <td>{formatCurrency(item.discount)}</td>
                                        <td>{formatCurrency(liquido)}</td>
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                    <div className={styles.tableFooter}>
                        <span><strong>Total em Produtos:</strong> {formatCurrency(os.totals?.totalProdutos)}</span>
                        <span><strong>Total em Serviços:</strong> {formatCurrency(os.totals?.totalServicos)}</span>
                    </div>
                </div>
                
                {/* TOTAIS E ASSINATURAS */}
                <div className={styles.footer}>
                    <div className={styles.totalsBox}>
                        <p><strong>Totais da Ordem de Serviço:</strong></p>
                        <div className={styles.totalsGrid}>
                           <span>R$ bruto</span><span>{formatCurrency(os.totals?.totalBruto)}</span>
                           <span>R$ desconto</span><span>{formatCurrency(os.totals?.totalDesconto)}</span>
                           <span>R$ total à pago</span><span>{formatCurrency(os.totals?.totalLiquido)}</span>
                           <span className={styles.totalPagar}>R$ total a pagar</span><span className={styles.totalPagar}>{formatCurrency(os.totals?.totalLiquido)}</span>
                        </div>
                    </div>
                    <div className={styles.signatures}>
                        <div className={styles.signatureBox}>
                            <p>Assinatura do cliente</p>
                        </div>
                        <div className={styles.signatureBox}>
                            <p>Assinatura do responsável</p>
                        </div>
                    </div>
                </div>
                
                {/* TERMOS DE GARANTIA */}
                <div className={styles.warranty}>
                    <p><strong>GARANTIA DE 90 DIAS PARA PRODUTOS E SERVIÇOS.</strong></p>
                    <p>A garantia não cobre danos, mau uso.</p>
                    <p>- Ocasiao de queda, arranhados, esmagamento, sobrecarga elétrica, exposição do aparelho a altas temperaturas, umidade ou líquidos; exposição do aparelho a poeira, pó e/ou limalha de metais, ou ainda trincados ou quebrados (mesmo internos), manchados devido pressao, descolados ou com casca flex rompido.</p>
                </div>
            </div>
        </div>
    );
};

export default PrintableOSView;