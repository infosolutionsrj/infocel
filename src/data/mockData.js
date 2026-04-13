// src/data/mockData.js

export const mockClients = [ { id: 1, name: 'João da Silva', phone: '11987654321' }, { id: 2, name: 'Maria Oliveira', phone: '21912345678' }, { id: 3, name: 'Pedro Souza', phone: '31999998888' }, { id: 4, name: 'Joana Pereira', phone: '41988887777' }, ];
export const mockTechnicians = [
    { id: 1, name: 'Carlos', canGiveDiscount: true },
    { id: 2, name: 'Ana', canGiveDiscount: false },
    { id: 3, name: 'Roberto', canGiveDiscount: false },
];
export const mockInventoryData = [
    { id: 1, codigo: 'ITM-001', nome: 'Mão de Obra Geral', codigoBarras: '', precoCompra: 0, precoVenda: 150.00, tipo: 'Mão de Obra', unidade: 'Unidade', estoqueAtual: 999, estoqueMinimo: 0 },
    { id: 2, codigo: 'ITM-002', nome: 'Tela - iPhone 13', codigoBarras: '7890001', precoCompra: 550.00, precoVenda: 800.00, tipo: 'Peça', unidade: 'Unidade', estoqueAtual: 5, estoqueMinimo: 3 },
    { id: 3, codigo: 'ITM-003', nome: 'Bateria - Samsung S21', codigoBarras: '7890002', precoCompra: 200.00, precoVenda: 350.00, tipo: 'Peça', unidade: 'Unidade', estoqueAtual: 2, estoqueMinimo: 3 },
    { id: 4, codigo: 'ITM-004', nome: 'Limpeza de Conector', codigoBarras: '', precoCompra: 0, precoVenda: 80.00, tipo: 'Mão de Obra', unidade: 'Unidade', estoqueAtual: 999, estoqueMinimo: 0 },
    { id: 5, codigo: 'ITM-005', nome: 'Película de Vidro 3D', codigoBarras: '7890003', precoCompra: 20.00, precoVenda: 50.00, tipo: 'Item', unidade: 'Unidade', estoqueAtual: 25, estoqueMinimo: 10 },
];

export const mockOSList = [
  { id: 'OS-123456', client: { name: 'João da Silva', phone: '(11) 98765-4321' }, device: 'iPhone 13', status: 'Aguardando Aprovação', value: 800.00, fullData: { /* dados completos da OS aqui */ } },
  { id: 'OS-123457', client: { name: 'Maria Oliveira', phone: '(21) 91234-5678' }, device: 'Samsung S21', status: 'Em Andamento', value: 430.00, fullData: { /* ... */ } },
  { id: 'OS-123458', client: { name: 'Pedro Souza', phone: '(31) 99999-8888' }, device: 'Motorola G100', status: 'Pronto para Retirada', value: 150.00, fullData: { /* ... */ } },
  { id: 'OS-123459', client: { name: 'Joana Pereira', phone: '(41) 98888-7777' }, device: 'Xiaomi Note 11', status: 'Finalizado', value: 250.00, fullData: { /* ... */ } },
];
export const mockSalesHistory = [
    { id: 'V-001', time: '09:15', customer: 'João da Silva', total: 850.00, paymentMethod: 'Cartão de Crédito', fullSaleData: { /* dados completos da venda aqui */ } },
    { id: 2, time: '10:30', customer: 'Maria Oliveira', total: 50.00, paymentMethod: 'PIX', fullSaleData: { /* ... */ } },
    { id: 3, time: '11:45', customer: 'Cliente Avulso', total: 150.00, paymentMethod: 'Dinheiro', fullSaleData: { /* ... */ } },
    { id: 4, time: '14:00', customer: 'Pedro Souza', total: 430.00, paymentMethod: 'Cartão de Débito', fullSaleData: { /* ... */ } },
    { id: 5, time: '15:20', customer: 'Joana Pereira', total: 100.00, paymentMethod: 'Dinheiro', fullSaleData: { /* ... */ } },
];

export const getStatusClass = (status) => {
    switch (status) {
        case 'Aguardando Aprovação': return 'bg-yellow-100 text-yellow-800';
        case 'Em Andamento': return 'bg-blue-100 text-blue-800';
        case 'Pronto para Retirada': return 'bg-green-100 text-green-800';
        case 'Finalizado': return 'bg-gray-200 text-gray-800';
        default: return 'bg-gray-100 text-gray-800';
    }
};