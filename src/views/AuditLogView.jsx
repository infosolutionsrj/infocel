// src/views/AuditLogView.jsx

import React, { useState, useEffect } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebaseConfig';
import toast from 'react-hot-toast';
import styles from './AuditLogView.module.css';
import { LuHistory } from 'react-icons/lu';

const getAuditLogsCallable = httpsCallable(functions, 'getAuditLogs');

const AuditLogView = () => {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLogs = async () => {
            try {
                const result = await getAuditLogsCallable();
                setLogs(result.data);
            } catch (error) {
                toast.error("Erro ao carregar os logs de atividade.");
            } finally {
                setLoading(false);
            }
        };
        fetchLogs();
    }, []);

    const formatDate = (date) => {
        if (!date?._seconds) return 'N/D';
        return new Date(date._seconds * 1000).toLocaleString('pt-BR');
    };

    return (
        <div className={styles.container}>
            <header className={styles.header}>
                <LuHistory size={28} />
                <h1>Logs de Atividade</h1>
            </header>
            <table className={styles.logTable}>
                <thead>
                    <tr>
                        <th>Ação</th>
                        <th>Executada Por</th>
                        <th>Alvo</th>
                        <th>Data e Hora</th>
                    </tr>
                </thead>
                <tbody>
                    {loading ? (
                        <tr><td colSpan="4">A carregar logs...</td></tr>
                    ) : logs.map(log => (
                        <tr key={log.id}>
                            <td><span className={styles.actionCell}>{log.action}</span></td>
                            <td>{log.performedBy.email}</td>
                            <td>{JSON.stringify(log.target)}</td>
                            <td>{formatDate(log.timestamp)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {logs.length === 0 && !loading && <p>Nenhum registo de atividade encontrado.</p>}
        </div>
    );
};

export default AuditLogView;