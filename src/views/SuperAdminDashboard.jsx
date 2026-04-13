// src/views/SuperAdminDashboard.jsx - VERSÃO CORRIGIDA E COMPLETA

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { functions } from '../firebaseConfig';
import { httpsCallable } from 'firebase/functions';
import SuperAdminStatCard from '../components/SuperAdminStatCard';
import styles from './SuperAdminDashboard.module.css';
import { LuStore, LuUsers, LuBuilding, LuDollarSign } from 'react-icons/lu';
import { FiAlertTriangle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { 
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    PieChart, Pie, Cell
} from 'recharts';

const getSuperAdminDashboardStatsCallable = httpsCallable(functions, 'getSuperAdminDashboardStats');
const getPaymentAlertsCallable = httpsCallable(functions, 'getPaymentAlerts');
const getDemoStoresStatusCallable = httpsCallable(functions, 'getDemoStoresStatus');

const COLORS = ['#0088FE', '#00C49F'];

const SuperAdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [paymentAlerts, setPaymentAlerts] = useState([]);
  const [demoStores, setDemoStores] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAllData = async () => {
      try {
        setLoading(true);
        const [statsResult, alertsResult, demoStoresResult] = await Promise.all([
            getSuperAdminDashboardStatsCallable(),
            getPaymentAlertsCallable(),
            getDemoStoresStatusCallable()
        ]);
        setStats(statsResult.data);
        
        // ▼▼▼ ALTERAÇÃO 1: CONVERTER AS DATAS DAS LOJAS DEMO ▼▼▼
        const formattedDemoStores = demoStoresResult.data.map(store => {
            return {
                ...store,
                // Converte o objeto { _seconds, _nanoseconds } para um objeto Date padrão
                createdAt: store.createdAt ? new Date(store.createdAt._seconds * 1000) : null,
                blockedAt: store.blockedAt ? new Date(store.blockedAt._seconds * 1000) : null,
            }
        });
        setDemoStores(formattedDemoStores);
        
        const formattedAlerts = alertsResult.data.map(alert => ({ ...alert, dueDate: new Date(alert.dueDate._seconds * 1000) }));
        setPaymentAlerts(formattedAlerts);

      } catch (error) {
        console.error("Erro ao buscar dados do dashboard:", error);
        toast.error("Ocorreu um erro ao carregar os dados do dashboard.");
      } finally {
        setLoading(false);
      }
    };
    fetchAllData();
  }, []);

  const formatCurrency = (value) => {
    if (typeof value !== 'number') return 'R$ 0,00';
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };
  
  const formatDate = (date) => {
      if (!date || !(date instanceof Date) || isNaN(date)) return 'Data inválida';
      return date.toLocaleDateString('pt-BR');
  }

  // ▼▼▼ ALTERAÇÃO 2: AJUSTAR A FUNÇÃO timeAgo PARA USAR OBJETOS Date PADRÃO ▼▼▼
  const timeAgo = (date) => {
    // Agora a função verifica se é uma instância de Date válida
    if (!date || !(date instanceof Date) || isNaN(date)) {
        return 'Data inválida';
    }
    const seconds = Math.floor((new Date() - date) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " anos";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " meses";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " dias";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " horas";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutos";
    return "agora mesmo";
  };

  return (
    <div>
      <h1 className={styles.title}>Dashboard do Super Admin</h1>
      <p className={styles.subtitle}>Visão geral da sua plataforma SaaS.</p>

      <div className={styles.statGrid}>
        <SuperAdminStatCard title="Lojas Totais" value={stats?.totalStoresCount} isLoading={loading} icon={<LuStore />}/>
        <SuperAdminStatCard title="Revendedores Totais" value={stats?.totalResellersCount} isLoading={loading} icon={<LuUsers />}/>
        <SuperAdminStatCard title="Novas Lojas (Últimos 30 dias)" value={stats?.newStoresCount} isLoading={loading} icon={<LuBuilding />}/>
        <SuperAdminStatCard title="Receita Mensal Recorrente (MRR)" value={formatCurrency(stats?.mrr)} isLoading={loading} icon={<LuDollarSign />}/>
      </div>

      <div className={styles.mainContentGrid}>
        
        <div className={styles.demoStoresContainer}>
            <h2 className={styles.chartTitle}>Lojas de Demonstração Ativas</h2>
            {loading ? <p>A carregar...</p> : (
                <ul className={styles.alertList}>
                    {demoStores.length > 0 ? demoStores.map(store => (
                        <li key={store.id} className={styles.alertItem}>
                            <div className={styles.alertDetails}>
                                <Link to={`/superadmin/lojas/editar/${store.id}`} className={styles.alertLink}>
                                    {store.name}
                                </Link>
                                {/* ▼▼▼ ALTERAÇÃO 3: LÓGICA PARA EXIBIR DATA DE BLOQUEIO OU CRIAÇÃO ▼▼▼ */}
                                <span>
                                    {store.isLimitReached 
                                        ? `Limite atingido em: ${formatDate(store.blockedAt)}`
                                        : `Criada há ${timeAgo(store.createdAt)}`
                                    }
                                </span>
                            </div>
                            <span className={store.isLimitReached ? styles.alertStatusOverdue : styles.alertStatusDue}>
                                {store.isLimitReached ? 'Limite Atingido' : 'Em Teste'}
                            </span>
                        </li>
                    )) : <p className={styles.noAlerts}>Nenhuma loja de demonstração ativa.</p>}
                </ul>
            )}
        </div>

        <div className={styles.chartsGrid}>
          {/* ... O restante do seu JSX permanece o mesmo ... */}
          <div className={styles.chartContainer}>
            <h2 className={styles.chartTitle}>Crescimento de Lojas (Últimos 6 meses)</h2>
            {loading ? <p>A carregar...</p> : (
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={stats?.growthData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="Novas Lojas" stroke="#8884d8" activeDot={{ r: 8 }} />
              </LineChart>
            </ResponsiveContainer>
            )}
          </div>
          <div className={styles.chartContainer}>
            <h2 className={styles.chartTitle}>Distribuição de Lojas</h2>
            {loading ? <p>A carregar...</p> : (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie 
                  data={stats?.distributionData} 
                  cx="50%" cy="50%" 
                  labelLine={false} 
                  outerRadius={110} 
                  fill="#8884d8" 
                  dataKey="value" 
                  nameKey="name" 
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {stats?.distributionData?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className={styles.alertsContainer}>
            <h2 className={styles.chartTitle}>Alertas de Pagamento</h2>
            {loading ? <p>A carregar alertas...</p> : (
                <ul className={styles.alertList}>
                    {paymentAlerts.length > 0 ? paymentAlerts.map(alert => (
                        <li key={alert.id} className={styles.alertItem}>
                            <FiAlertTriangle className={alert.status === 'Atrasado' ? styles.alertIconOverdue : styles.alertIconDue} />
                            <div className={styles.alertDetails}>
                                <Link 
                                  to={alert.type === 'loja' 
                                    ? `/superadmin/lojas/editar/${alert.id}` 
                                    : `/superadmin/revendedores/editar/${alert.id}`} 
                                  className={styles.alertLink}
                                >
                                    {alert.name}
                                </Link>
                                <span>Vence em: {formatDate(alert.dueDate)}</span>
                            </div>
                            <span className={alert.status === 'Atrasado' ? styles.alertStatusOverdue : styles.alertStatusDue}>
                                {alert.status}
                            </span>
                        </li>
                    )) : <p className={styles.noAlerts}>Nenhum pagamento pendente.</p>}
                </ul>
            )}
        </div>
      </div>
    </div>
  );
};

export default SuperAdminDashboard;