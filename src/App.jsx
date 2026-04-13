// src/App.jsx - VERSÃO CORRIGIDA E COMPLETA

import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { Toaster } from 'react-hot-toast';
import { useUsageLimit } from './hooks/useUsageLimit.js';
import './AppLayout.css'; 

// Componentes
import Sidebar from './components/Sidebar.jsx';
import SuperAdminSidebar from './components/SuperAdminSidebar.jsx';
import ResellerSidebar from './components/ResellerSidebar.jsx';
import BlockedStoreModal from './components/BlockedStoreModal.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import DemoLimitModal from './components/DemoLimitModal.jsx';
// Views
import LoginView from './views/LoginView.jsx';
import LoginWithTokenView from './views/LoginWithTokenView.jsx';
import DashboardView from './views/DashboardView.jsx';
import SuperAdminDashboard from './views/SuperAdminDashboard.jsx';
import SuperAdminToolView from './views/SuperAdminToolView.jsx';
import ResellerListView from './views/ResellerListView.jsx';
import ResellerFormView from './views/ResellerFormView.jsx';
import SuperAdminStoreListView from './views/SuperAdminStoreListView.jsx';
import StoreFormView from './views/StoreFormView.jsx';
import OSListView from './views/OSListView.jsx';
import NewOSFormView from './views/NewOSFormView.jsx';
import ClientListView from './views/ClientListView.jsx';
import ClientFormView from './views/ClientFormView.jsx';
import ClientDetailView from './views/ClientDetailView.jsx';
import InventoryListView from './views/InventoryListView.jsx';
import InventoryFormView from './views/InventoryFormView.jsx';
import InventoryReportView from './views/InventoryReportView.jsx';
import SalesReportView from './views/SalesReportView.jsx';
import OSReportView from './views/OSReportView.jsx';
import EmployeeListView from './views/EmployeeListView.jsx';
import EmployeeFormView from './views/EmployeeFormView.jsx';
import PaymentMethodListView from './views/PaymentMethodListView.jsx';
import PrintableOSView from './views/PrintableOSView.jsx';
import SupplierListView from './views/SupplierListView.jsx';
import PurchaseListView from './views/PurchaseListView.jsx';
import PurchaseFormView from './views/PurchaseFormView.jsx';
import PermissionsView from './views/PermissionsView.jsx';
import WhatsAppConnectionView from './views/WhatsAppConnectionView.jsx';
import PDVView from './views/PDVView.jsx';
import CashierClosingReportView from './views/CashierClosingReportView.jsx';
import ResellerDashboardView from './views/ResellerDashboardView.jsx';
import ResellerStoreListView from './views/ResellerStoreListView.jsx';
import ResellerStoreFormView from './views/ResellerStoreFormView.jsx';
import CommunicationsView from './views/CommunicationsView.jsx';
import CatalogOrderListView from './views/CatalogOrderListView.jsx';
import CategoryListView from './views/CategoryListView.jsx';
import PublicCatalogView from './views/PublicCatalogView.jsx';
import StoreSettingsView from './views/StoreSettingsView.jsx';
import CatalogOrdersReportView from './views/CatalogOrdersReportView.jsx';
import SuperAdminManagementView from './views/SuperAdminManagementView';
import AuditLogView from './views/AuditLogView';
import MyOrdersView from './views/MyOrdersView';
import DemoStoreSignUpView from './views/DemoStoreSignUpView.jsx'; // 1. IMPORTE A NOVA VIEW

// Layout para usuários autenticados com Sidebar
const AuthenticatedLayout = () => {
  const { currentUser, permissions } = useAuth(); // Importa 'permissions'
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // ▼▼▼ ADICIONE ESTA LINHA PARA DEBUG ▼▼▼
  console.log("VERIFICANDO DADOS NO LAYOUT:", { currentUser, permissions });

  // ▼▼▼ LÓGICA DE SELEÇÃO DE SIDEBAR CORRIGIDA ▼▼▼
  let SelectedSidebar = Sidebar; // Sidebar padrão para 'employee'
  if (currentUser.role === 'superadmin') {
    SelectedSidebar = SuperAdminSidebar;
  } else if (currentUser.role === 'reseller') {
    SelectedSidebar = ResellerSidebar;
  } else if (permissions.type === 'admin') { // Verifica a permissão do admin da loja
    // Assumindo que o admin da loja usa o mesmo Sidebar que o funcionário,
    // mas com mais rotas disponíveis via ProtectedRoute.
    // Se tiver um Sidebar específico para admin (ex: AdminSidebar), coloque aqui.
    SelectedSidebar = Sidebar; 
  }
  
  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
    <div className="app-container">
      <div className={`sidebar-container ${isSidebarOpen ? 'isOpen' : ''}`}>
        <SelectedSidebar toggleSidebar={toggleSidebar} />
      </div>
      <main className="main-content">
        <button className="menu-button" onClick={toggleSidebar}>☰</button>
        <Outlet />
      </main>
    </div>
  );
};

// Componente principal que define a estrutura de rotas
const AppRoutes = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        Inicializando Aplicação...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={!currentUser ? <LoginView /> : <Navigate to="/" replace />} />
      <Route path="/demonstracao" element={<DemoStoreSignUpView />} /> {/* 2. ADICIONE A NOVA ROTA AQUI */}
      <Route path="/login-com-token" element={<LoginWithTokenView />} />
      <Route path="/manage-admins" element={<SuperAdminToolView />} />
      <Route path="/catalogo/:storeSlug" element={<PublicCatalogView />} />

      <Route path="/" element={
          !currentUser ? <Navigate to="/login" /> :
          (currentUser.role === 'customer') ? <Navigate to="/pedidos" /> :
          (currentUser.role === 'superadmin') ? <Navigate to="/superadmin" /> :
          (currentUser.role === 'reseller') ? <Navigate to="/revendedor" /> :
          <Navigate to="/dashboard" />
      }/>

      <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
        <Route path="/pedidos" element={<MyOrdersView />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['superadmin', 'reseller', 'admin', 'employee']} />}>
        <Route element={<AuthenticatedLayout />}>
          <Route path="/superadmin" element={<SuperAdminDashboard />} />
          <Route path="/superadmin/revendedores" element={<ResellerListView />} />
          <Route path="/superadmin/revendedores/novo" element={<ResellerFormView />} />
          <Route path="/superadmin/revendedores/editar/:resellerId" element={<ResellerFormView />} />
          <Route path="/superadmin/lojas" element={<SuperAdminStoreListView />} />
          <Route path="/superadmin/lojas/novo" element={<StoreFormView />} />
          <Route path="/superadmin/lojas/editar/:storeId" element={<StoreFormView />} />
          <Route path="/superadmin/comunicacoes" element={<CommunicationsView />} />
          <Route path="/superadmin/cadastros" element={<SuperAdminManagementView />} />
          <Route path="/superadmin/logs" element={<AuditLogView />} />

          <Route path="/revendedor" element={<ResellerDashboardView />} />
          <Route path="/revendedor/lojas" element={<ResellerStoreListView />} />
          <Route path="/revendedor/lojas/nova" element={<ResellerStoreFormView />} />
          <Route path="/revendedor/lojas/editar/:storeId" element={<ResellerStoreFormView />} />
          
          <Route path="/dashboard" element={<DashboardView />} />
          <Route path="/os" element={<OSListView />} />
          <Route path="/os/novo" element={<NewOSFormView />} />
          <Route path="/os/editar/:osId" element={<NewOSFormView />} />
          <Route path="/os/imprimir/:osId" element={<PrintableOSView />} />
          <Route path="/clientes" element={<ClientListView />} />
          <Route path="/clientes/novo" element={<ClientFormView />} />
          <Route path="/clientes/editar/:clientId" element={<ClientFormView />} />
          <Route path="/clientes/detalhes/:clientId" element={<ClientDetailView />} />
          <Route path="/inventario" element={<InventoryListView />} />
          <Route path="/inventario/novo" element={<InventoryFormView />} />
          <Route path="/inventario/editar/:itemId" element={<InventoryFormView />} />
          <Route path="/catalogo" element={<CatalogOrderListView />} />
          <Route path="/pdv" element={<PDVView />} />
          <Route path="/relatorios/inventario" element={<InventoryReportView />} />
          <Route path="/relatorios/vendas" element={<SalesReportView />} />
          <Route path="/relatorios/os" element={<OSReportView />} />
          <Route path="/relatorios/fechamento-caixa" element={<CashierClosingReportView />} />
          <Route path="/relatorios/pedidos-online" element={<CatalogOrdersReportView />} />
          <Route path="/cadastros/funcionarios" element={<EmployeeListView />} />
          <Route path="/cadastros/funcionarios/novo" element={<EmployeeFormView />} />
          <Route path="/cadastros/funcionarios/editar/:employeeId" element={<EmployeeFormView />} />
          <Route path="/cadastros/formaspagamento" element={<PaymentMethodListView />} />
          <Route path="/cadastros/fornecedores" element={<SupplierListView />} />
          <Route path="/cadastros/categorias" element={<CategoryListView />} />
          <Route path="/compras" element={<PurchaseListView />} />
          <Route path="/compras/nova" element={<PurchaseFormView />} />
          <Route path="/configuracoes/permissoes" element={<PermissionsView />} />
          <Route path="/configuracoes/conexao-whatsapp" element={<WhatsAppConnectionView />} />
          <Route path="/configuracoes/loja" element={<StoreSettingsView />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
};

const AppWithModal = () => {
  const { isStoreBlocked, pendingInvoiceUrl } = useAuth();
  const { isBlocked: isDemoBlocked, blockReason } = useUsageLimit(); // <-- Adicione o hook aqui
  return (
    <BrowserRouter>
      {isStoreBlocked && <BlockedStoreModal invoiceUrl={pendingInvoiceUrl} />}
      <DemoLimitModal isOpen={isDemoBlocked} reason={blockReason} /> {/* <-- Adicione o modal aqui */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { background: '#333', color: '#fff', fontSize: '16px' },
          success: { duration: 3000 },
        }}
      />
      <AppRoutes />
    </BrowserRouter>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppWithModal />
    </AuthProvider>
  );
}

export default App;