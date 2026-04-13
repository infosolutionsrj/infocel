// src/views/InventoryMovementReportView.jsx
import React, { useState, useEffect } from 'react';
import { db } from '../firebaseConfig';
import { collection, query, where, getDocs } from 'firebase/firestore';
import styles from './SalesReportView.module.css';

const InventoryMovementReportView = ({ storeId }) => {
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [movementData, setMovementData] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    // Novo estado para controlar o acionamento da impressão
    const [isPrinting, setIsPrinting] = useState(false);

    const handleGenerateReport = async () => {
        if (!startDate || !endDate) {
            alert('Por favor, selecione a data de início e a data de fim.');
            return;
        }
        setIsLoading(true);
        try {
            const start = new Date(startDate);
            start.setHours(0, 0, 0, 0);
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);

            const movements = {};

            const salesRef = collection(db, 'lojas', storeId, 'sales');
            const salesQuery = query(salesRef, where("createdAt", ">=", start), where("createdAt", "<=", end));
            const salesSnapshot = await getDocs(salesQuery);

            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                sale.items.forEach(item => {
                    if (item.isOS) {
                        return;
                    }
                    if (!movements[item.name]) {
                        movements[item.name] = { sold: 0, used: 0 };
                    }
                    movements[item.name].sold += item.quantity;
                });
            });

            const osRef = collection(db, 'lojas', storeId, 'ordensDeServico');
            const osQuery = query(osRef, 
                where("status", "==", "Finalizado"),
                where("finalizadoEm", ">=", start),
                where("finalizadoEm", "<=", end)
            );
            const osSnapshot = await getDocs(osQuery);

            osSnapshot.forEach(doc => {
                const os = doc.data();
                os.budgetItems.forEach(item => {
                    if (item.type === 'Peça' || item.type === 'Peca') {
                        if (!movements[item.description]) {
                            movements[item.description] = { sold: 0, used: 0 };
                        }
                        movements[item.description].used += 1;
                    }
                });
            });

            const reportData = Object.entries(movements).map(([name, data]) => ({
                name,
                sold: data.sold,
                used: data.used,
                total: data.sold + data.used,
            })).sort((a, b) => b.total - a.total);

            setMovementData(reportData);

        } catch (error) {
            console.error("Erro ao gerar relatório de movimentação:", error);
            alert("Ocorreu um erro ao gerar o relatório.");
        } finally {
            setIsLoading(false);
        }
    };

    // useEffect que aciona a impressão de forma segura
    useEffect(() => {
        if (isPrinting) {
            window.print();
            setIsPrinting(false);
        }
    }, [isPrinting]);

    return (
        <>
            {/* Adicionamos a classe 'no-print' para que esta parte suma ao imprimir */}
            <div className={`${styles.reportPage} no-print`}>
                <header className={styles.header}>
                    <h1>Relatório de Movimentação de Estoque</h1>
                    <div className={styles.filters}>
                        <label>De:</label>
                        <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} />
                        <label>Até:</label>
                        <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} />
                        <button onClick={handleGenerateReport} disabled={isLoading}>
                            {isLoading ? 'Gerando...' : 'Gerar Relatório'}
                        </button>
                        {/* BOTÃO DE IMPRIMIR ADICIONADO */}
                        <button className={styles.printButton} onClick={() => setIsPrinting(true)}>Imprimir</button>
                    </div>
                </header>

                <div className={styles.tableContainer}>
                    <table className={styles.table}>
                        <thead>
                            <tr>
                                <th>Produto / Peça</th>
                                <th>Qtd. Vendida (PDV)</th>
                                <th>Qtd. Usada (OS)</th>
                                <th>Total de Saídas</th>
                            </tr>
                        </thead>
                        <tbody>
                            {movementData.map(item => (
                                <tr key={item.name}>
                                    <td>{item.name}</td>
                                    <td>{item.sold}</td>
                                    <td>{item.used}</td>
                                    <td><strong>{item.total}</strong></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Este é o container que será impresso. Ele é invisível na tela normal. */}
            <div className="printable-container">
                <h2>Relatório de Movimentação de Estoque</h2>
                <p><strong>Período:</strong> {startDate} a {endDate}</p>
                <table className="table">
                    <thead>
                        <tr>
                            <th>Produto / Peça</th>
                            <th>Qtd. Vendida (PDV)</th>
                            <th>Qtd. Usada (OS)</th>
                            <th>Total de Saídas</th>
                        </tr>
                    </thead>
                    <tbody>
                        {movementData.map(item => (
                            <tr key={item.name}>
                                <td>{item.name}</td>
                                <td>{item.sold}</td>
                                <td>{item.used}</td>
                                <td><strong>{item.total}</strong></td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </>
    );
};

export default InventoryMovementReportView;