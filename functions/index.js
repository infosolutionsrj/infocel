/* functions/index.js - Versão Completa e Otimizada */
const admin = require("firebase-admin");
const { logger } = require("firebase-functions");
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineString, defineSecret } = require("firebase-functions/params"); // Importe defineSecret
const axios = require("axios");
admin.initializeApp();
const db = admin.firestore();

// ===================================================================
// FUNÇÃO AUXILIAR DE VERIFICAÇÃO DE PERMISSÃO
// ===================================================================
function isSuperAdmin(auth) {
    if (!auth) return false;
    const claims = auth.token;
    return claims.role === 'superadmin' || claims.superAdmin === true;
}

// ---------- Parâmetros / Segredos (configure no Firebase) ----------
const ASAAS_APIKEY = defineSecret("ASAAS_APIKEY"); // <-- Mude para defineSecret
const ASAAS_WEBHOOKTOKEN = defineSecret("ASAAS_WEBHOOKTOKEN"); // <-- Mude também se for um segredo
const BAILEYS_SERVER_URL = defineString("BAILEYS_SERVER_URL");
const BAILEYS_APIKEY = defineString("BAILEYS_APIKEY");

// ---------- Opções Padrão de Otimização ----------
const defaultRuntimeOptions = { cpu: 0.5, memory: "256MiB" };
const heavyRuntimeOptions = { cpu: 1, memory: "512MiB" };

// =====================================================================
// 1. CONFIGURAÇÃO DE CORS ADICIONADA AQUI
// =====================================================================
// Esta constante define quais URLs podem aceder às suas funções.
// Adicione a URL do seu site de produção quando o tiver.
const corsOptions = {
    cors: true, // Permite TODAS as origens
};

// ---------- Utilitárias ----------
const getAsaasApi = () => {
  if (!ASAAS_APIKEY.value()) {
    logger.error("ASAAS_APIKEY não configurado");
    throw new HttpsError('internal', 'Configuração do Asaas ausente.');
  }
  return axios.create({
    baseURL: "https://www.asaas.com/api/v3",
    headers: { "access_token": ASAAS_APIKEY.value(), "Content-Type": "application/json" },
  });
};

async function deleteCollection(dbRefPath, batchSize = 50) {
  const collectionRef = db.collection(dbRefPath);
  const query = collectionRef.orderBy('__name__').limit(batchSize);
  return new Promise(async (resolve, reject) => {
    try {
      await deleteQueryBatch(query, resolve);
    } catch (err) { reject(err); }
  });
}
async function deleteQueryBatch(query, resolve) {
  const snapshot = await query.get();
  if (snapshot.size === 0) {
    resolve();
    return;
  }
  const batch = db.batch();
  snapshot.docs.forEach(doc => batch.delete(doc.ref));
  await batch.commit();
  process.nextTick(() => deleteQueryBatch(query, resolve));
}
// Esta função seria chamada pelo seu formulário ao ser enviado

const handleCreateStore = async (formData) => {
  // formData é um objeto com os valores do formulário: { name, email, password, ... }
  try {
    const createStoreByReseller = httpsCallable(functions, 'createStoreByReseller');
    const result = await createStoreByReseller(formData);

    if (result.data.success) {
      alert("Loja criada com sucesso!");
      // O ideal aqui é recarregar a lista de lojas para mostrar a nova
    }
  } catch (err) {
    // O backend já envia uma mensagem de erro amigável
    alert(`Erro: ${err.message}`); 
    console.error("Erro ao criar loja:", err);
  }
};

// Em functions/index.js (SUBSTITUA A FUNÇÃO ANTIGA POR ESTA)

exports.processAdminRequest = onDocumentCreated("adminRequests/{docId}", async (event) => {
    const data = event.data.data();
    const email = data.email;

    if (!email) {
        logger.error("Documento em 'adminRequests' sem campo de email.");
        await event.data.ref.delete();
        return;
    }

    try {
        logger.info(`Iniciando promoção para Super Admin para o email: ${email}`);
        const user = await admin.auth().getUserByEmail(email);
        
        // 1. Define o Custom Claim (o que permite o login)
        await admin.auth().setCustomUserClaims(user.uid, { role: 'superadmin' });

        // 2. ▼▼▼ ALTERAÇÃO IMPORTANTE: Cria o documento no Firestore ▼▼▼
        await db.collection('superadmins').doc(user.uid).set({
            email: user.email,
            promotedAt: admin.firestore.FieldValue.serverTimestamp()
        });

        logger.info(`SUCESSO: Claim e documento de Super Admin criados para ${email}.`);
        await event.data.ref.delete();

    } catch (error) {
        logger.error(`Falha ao processar o pedido de Super Admin para ${email}:`, error);
        await event.data.ref.delete();
    }
});

// functions/index.js

exports.getSuperAdminDashboardStats = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
    if (!isSuperAdmin(request.auth)) { 
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem aceder a estas estatísticas.');
    }

    try {
        const [
            allStoresSnapshot,
            allResellersSnapshot
        ] = await Promise.all([
            db.collection('lojas').get(),
            db.collection('resellers').get()
        ]);

        const allStores = allStoresSnapshot.docs.map(doc => doc.data());
        const allResellers = allResellersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        const totalStoresCount = allStores.length;
        const totalResellersCount = allResellers.length;

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        const newStoresCount = allStores.filter(store => {
            return store.createdAt && typeof store.createdAt.toDate === 'function' && store.createdAt.toDate() > thirtyDaysAgo;
        }).length;

        const activeStores = allStores.filter(store => store.status === 'ativo');
        const activeResellers = allResellers.filter(reseller => reseller.status === 'ativo');

        const directStoresMrr = activeStores
            .filter(store => !store.resellerId)
            .reduce((sum, store) => {
                const price = Number(store.monthlyPrice) || 0;
                return sum + price;
            }, 0);
        
        const resellersMrr = activeResellers.reduce((sum, reseller) => {
            const storesForThisReseller = activeStores.filter(store => store.resellerId === reseller.id).length;
            const pricePerStore = Number(reseller.pricePerStore) || 0;
            return sum + (storesForThisReseller * pricePerStore);
        }, 0);

        const mrr = directStoresMrr + resellersMrr;

        const directStoresCount = allStores.filter(store => !store.resellerId).length;
        const resellerStoresCount = totalStoresCount - directStoresCount;
        const distributionData = [
            { name: 'Lojas Diretas', value: directStoresCount },
            { name: 'Lojas de Revendedores', value: resellerStoresCount },
        ];

        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
        sixMonthsAgo.setDate(1);
        
        const recentStores = allStores.filter(store => {
            return store.createdAt && typeof store.createdAt.toDate === 'function' && store.createdAt.toDate() >= sixMonthsAgo;
        });
        
        const monthlyGrowth = {};
        for (let i = 5; i >= 0; i--) {
            const d = new Date();
            d.setMonth(d.getMonth() - i);
            const monthKey = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear().toString().slice(-2)}`;
            monthlyGrowth[monthKey] = 0;
        }
        
        recentStores.forEach(store => {
            const createdAt = store.createdAt.toDate();
            const monthKey = `${String(createdAt.getMonth() + 1).padStart(2, '0')}/${createdAt.getFullYear().toString().slice(-2)}`;
            if (monthlyGrowth.hasOwnProperty(monthKey)) {
                monthlyGrowth[monthKey]++;
            }
        });

        const growthData = Object.keys(monthlyGrowth).map(key => ({
            name: key,
            'Novas Lojas': monthlyGrowth[key]
        }));
        
        return {
            totalStoresCount,
            totalResellersCount,
            newStoresCount,
            mrr,
            distributionData,
            growthData,
        };

    } catch (error) {
        logger.error("Erro CRÍTICO ao gerar estatísticas do dashboard do Super Admin:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao buscar os dados do dashboard. Verifique os logs da função.');
    }
});

// Adicione esta função ao seu ficheiro functions/index.js
exports.promoteMeToSuperAdmin = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // Esta função não tem verificação de segurança, pois é uma ferramenta de uso único.
    // Ela pega o UID do utilizador que a está a chamar.
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Você precisa estar autenticado para executar esta ação.');
    }

    const uid = request.auth.uid;
    const email = request.auth.token.email;

    try {
        // Define o custom claim que o seu AuthContext espera
        await admin.auth().setCustomUserClaims(uid, { role: 'superadmin' });
        logger.info(`Utilizador ${email} (UID: ${uid}) promoveu-se a si mesmo a Super Admin.`);
        return { success: true, message: `Você (${email}) agora é um Super Admin.` };
    } catch (error) {
        logger.error("Erro em promoteMeToSuperAdmin:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao se auto-promover.');
    }
});

// Adicione esta função ao seu ficheiro functions/index.js

exports.setSuperAdminRole = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // ===================================================================
    // SEGURANÇA: APENAS VOCÊ PODE EXECUTAR ISTO
    // 1. Vá para o Firebase Console > Authentication > Users.
    // 2. Copie o seu "User UID" (o seu, não o do superadmin que quer criar).
    // 3. Cole o seu UID abaixo.
    // ===================================================================
    const authorizedCallerUid = "pAZWqSjQLKbXvjPtpxQ4wedisAo2";

    if (request.auth.uid !== authorizedCallerUid) {
        throw new HttpsError('permission-denied', 'Apenas o administrador principal pode executar esta ação.');
    }

    const { email } = request.data;
    if (!email) {
        throw new HttpsError('invalid-argument', 'O email do alvo é obrigatório.');
    }

    try {
        const user = await admin.auth().getUserByEmail(email);
        
        // Define o custom claim que o seu AuthContext espera
        await admin.auth().setCustomUserClaims(user.uid, { role: 'superadmin' });

        // Bónus: Garante que o documento na coleção 'superadmins' existe
        await db.collection('superadmins').doc(user.uid).set({ email: user.email }, { merge: true });

        logger.info(`Claim 'role: superadmin' atribuído a ${email} (UID: ${user.uid}).`);
        return { success: true, message: `Permissão de Super Admin foi atribuída com sucesso a ${email}!` };

    } catch (error) {
        logger.error("Erro ao atribuir claim de super admin:", error);
        if (error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', `Utilizador com o email ${email} não encontrado.`);
        }
        throw new HttpsError('internal', 'Ocorreu um erro ao definir a permissão.');
    }
});

/* ==================================================================
 * FUNÇÃO PARA ADICIONAR NOVOS SUPER ADMINS À COLEÇÃO
 * ==================================================================
 * Apenas o UID do admin principal pode executar esta ação.
 */
exports.addSuperAdmin = onCall({ cpu: 0.5, memory: "256MiB" }, async (request) => {
    // COLE O SEU UID DE ADMIN PRINCIPAL AQUI!
    const ADMIN_UID = "hvRhEoc9ZyZPTAhxrI3pFaEsJbn1";

    // Verificação de segurança
    if (request.auth.uid !== ADMIN_UID) {
        throw new HttpsError('permission-denied', 'Apenas o administrador principal pode adicionar novos super admins.');
    }

    const { email } = request.data;
    if (!email) {
        throw new HttpsError('invalid-argument', 'O email do novo admin é obrigatório.');
    }

    try {
        // Encontra o utilizador pelo email
        const user = await admin.auth().getUserByEmail(email);
        
        // Cria um documento na coleção 'superadmins' com o UID do utilizador
        const adminRef = db.collection('superadmins').doc(user.uid);
        
        await adminRef.set({
            email: user.email,
            addedAt: admin.firestore.FieldValue.serverTimestamp(),
            addedBy: request.auth.uid
        });

        logger.info(`Utilizador ${email} (UID: ${user.uid}) foi adicionado como Super Admin por ${request.auth.uid}.`);
        return { success: true, message: `${email} foi adicionado como Super Admin com sucesso.` };

    } catch (error) {
        logger.error("Erro ao adicionar Super Admin:", error);
        if (error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', `Utilizador com o email ${email} não encontrado.`);
        }
        throw new HttpsError('internal', 'Ocorreu um erro interno ao adicionar o novo Super Admin.');
    }
});

/**
 * ==================================================================
 * FUNÇÃO TEMPORÁRIA PARA ADICIONAR PERMISSÃO DE REVENDEDOR
 * ==================================================================
 * Esta função serve para adicionar o "crachá" (Custom Claim) de revendedor
 * a um utilizador de teste específico.
 */
exports.setTestUserRole = onCall(defaultRuntimeOptions, async (request) => {
    // --- PREENCHA ESTES DOIS CAMPOS ABAIXO ---

    // 1. Coloque aqui o email do seu utilizador de teste que deve ser um revendedor.
    const userEmail = "dihniceboy@hotmail.com"; 

    // 2. Coloque aqui o ID do documento do revendedor que está no Firestore.
    const resellerId = "H2DvNBU1hnbY4LSpTs5KH3YYpCY2"; 
    
    // -----------------------------------------

    try {
        // Passo 1: Encontra o utilizador no Firebase Authentication pelo email.
        const user = await admin.auth().getUserByEmail(userEmail);
        
        // Passo 2: Adiciona a "etiqueta" (Custom Claim) a esse utilizador.
        // A etiqueta é { resellerId: "ID_DO_DOCUMENTO..." }
        await admin.auth().setCustomUserClaims(user.uid, { resellerId: resellerId });

        logger.info(`Permissão de revendedor '${resellerId}' adicionada ao utilizador '${userEmail}' (UID: ${user.uid}) com sucesso.`);
        return { success: true, message: "Permissão de revendedor adicionada com sucesso!" };

    } catch (error) {
        logger.error("Erro ao adicionar permissão de revendedor:", error);
        throw new HttpsError('internal', 'Erro ao definir permissão. Verifique se o email e o ID estão corretos.');
    }
});

// Adicione esta função ao seu arquivo functions/index.js

const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");



// ===================================================================
// FUNÇÕES DE GESTÃO - REVENDEDORES
// ===================================================================
// functions/index.js - VERSÃO CORRIGIDA

exports.createReseller = onCall({
    ...heavyRuntimeOptions,
    ...corsOptions,
    secrets: ["ASAAS_APIKEY"]
}, async (request) => {
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { name, email, password, phone, cpfCnpj, maxStores, pricePerStore, dueDate } = request.data;
    if (!name || !email || !password || !maxStores || !pricePerStore || !dueDate) {
        throw new HttpsError('invalid-argument', 'Dados incompletos.');
    }

    let newUser;
    try {
        const asaasApi = getAsaasApi();
        
        newUser = await admin.auth().createUser({ email, password, displayName: name });

        // ▼▼▼ LINHA CRÍTICA ADICIONADA AQUI ▼▼▼
        // Define que este novo utilizador tem a permissão (claim) de 'reseller'.
        await admin.auth().setCustomUserClaims(newUser.uid, { role: 'reseller' });
        // ▲▲▲ FIM DA ADIÇÃO ▲▲▲
        
        const asaasCustomerPayload = {
            name, email,
            cpfCnpj: cpfCnpj ? cpfCnpj.replace(/\D/g, '') : undefined,
            mobilePhone: phone ? phone.replace(/\D/g, '') : undefined
        };
        const asaasCustomer = await asaasApi.post("/customers", asaasCustomerPayload);
        const asaasCustomerId = asaasCustomer.data.id;

        const batch = db.batch();
        const resellerRef = db.collection('resellers').doc(newUser.uid);
        const resellerData = {
            name, email, phone, cpfCnpj, status: 'ativo', asaasCustomerId,
            maxStores: parseInt(maxStores, 10),
            pricePerStore: parseFloat(pricePerStore),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            paymentStatus: "PENDING",
            dueDate: admin.firestore.Timestamp.fromDate(new Date(dueDate))
        };
        batch.set(resellerRef, resellerData);

        const userRoleRef = db.collection('userRoles').doc(newUser.uid);
        batch.set(userRoleRef, { type: 'reseller' });
        
        await batch.commit();

        await createAuditLog('createReseller', request.auth.uid, { resellerId: newUser.uid, resellerName: name });

        return { success: true, message: 'Revendedor criado com sucesso!' };

    } catch (error) {
        logger.error("Erro createReseller:", error.response?.data || error.message || error);
        if (newUser) {
            await admin.auth().deleteUser(newUser.uid).catch(e => logger.error("Rollback de usuário falhou", e));
        }
        if (error.response && error.response.status === 400) {
            const asaasErrors = error.response.data.errors.map(e => e.description).join(', ');
            throw new HttpsError('invalid-argument', `Erro do sistema de pagamentos: ${asaasErrors}`);
        }
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Este email já está em uso.');
        }
        throw new HttpsError('internal', 'Erro interno ao criar revendedor. Verifique os logs.');
    }
});

// functions/index.js - Versão CORRIGIDA da função updateReseller

exports.updateReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // VERIFICAÇÃO DE SEGURANÇA PADRONIZADA
  if (!isSuperAdmin(request.auth)) {
      throw new HttpsError('permission-denied', 'Ação não permitida. Apenas Super Admins podem executar esta ação.');
  }

  const { resellerId, data } = request.data;
  if (!resellerId || !data) throw new HttpsError('invalid-argument', 'Dados em falta.');
  try {
    const { password, ...updateData } = data;
    if (updateData.dueDate) updateData.dueDate = admin.firestore.Timestamp.fromDate(new Date(updateData.dueDate));
    
    // Atualiza os dados no Firestore
    await db.collection('resellers').doc(resellerId).update(updateData);
    
    // Se uma nova senha foi fornecida, atualiza no Firebase Auth
    if (password) await admin.auth().updateUser(resellerId, { password });
    
    return { success: true, message: 'Revendedor atualizado!' };
  } catch (error) {
    logger.error("Erro updateReseller:", error);
    throw new HttpsError('internal', 'Erro interno ao atualizar revendedor.');
  }
});

// functions/index.js - VERSÃO MAIS SEGURA

exports.deleteReseller = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
  // Verificação de segurança (Super Admin)
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Ação não permitida.');
  }

  const { resellerId } = request.data;
  if (!resellerId) throw new HttpsError('invalid-argument', 'Id do revendedor é obrigatório.');

  try {
    const resellerRef = db.collection('resellers').doc(resellerId);
    
    // ▼▼▼ VERIFICAÇÃO DE SEGURANÇA ADICIONADA AQUI ▼▼▼
    const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId).limit(1);
    const storesSnapshot = await storesQuery.get();

    if (!storesSnapshot.empty) {
      // Se a snapshot não estiver vazia, significa que o revendedor ainda tem lojas.
      throw new HttpsError('failed-precondition', 'Não é possível excluir um revendedor que ainda possui lojas associadas.');
    }
    // ▲▲▲ FIM DA VERIFICAÇÃO ▲▲▲

    const resellerDoc = await resellerRef.get();
    const resellerData = resellerDoc.exists ? resellerDoc.data() : {};

    // Exclui o documento do revendedor no Firestore
    await resellerRef.delete();
    
    // Exclui o utilizador do Firebase Authentication
    // O .catch() previne um erro caso o utilizador já tenha sido apagado.
    await admin.auth().deleteUser(resellerId).catch(() => {});

    // Adiciona o registo de log de auditoria
    await createAuditLog('deleteReseller', request.auth.uid, { 
        resellerId: resellerId,
        resellerName: resellerData.name || 'N/D' 
    });

    return { success: true, message: 'Revendedor excluído com sucesso.' };
    
  } catch (error) {
    logger.error("Erro em deleteReseller:", error);
    // Se o erro for o que criámos, devolve-o diretamente para o frontend.
    if (error instanceof HttpsError) {
        throw error;
    }
    // Para outros erros, devolve uma mensagem genérica.
    throw new HttpsError('internal', 'Erro ao excluir revendedor.');
  }
});

exports.updateResellerStatus = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // VERIFICAÇÃO DE SEGURANÇA PADRONIZADA
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Ação não permitida.');
  }

  const { resellerId, newStatus } = request.data;
  if (!resellerId || !newStatus) throw new HttpsError('invalid-argument', 'Dados inválidos.');
  try {
    await db.collection('resellers').doc(resellerId).update({ status: newStatus });
    return { success: true, message: 'Status atualizado.' };
  } catch (error) {
    logger.error("Erro updateResellerStatus:", error);
    throw new HttpsError('internal', 'Erro interno.');
  }
});

exports.getResellersList = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // ▼▼▼ CORREÇÃO APLICADA AQUI ▼▼▼
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Ação não permitida.');
  }
  try {
    const snap = await db.collection('resellers').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    logger.error("Erro getResellersList:", error);
    throw new HttpsError('internal', 'Erro ao listar revendedores.');
  }
});

// functions/index.js

// functions/index.js

exports.getEnrichedResellersList = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
  // ▼▼▼ A VERIFICAÇÃO CORRETA ESTÁ AQUI ▼▼▼
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Ação não permitida. Apenas Super Admins podem executar esta ação.');
  }

  try {
    const resellersSnap = await db.collection('resellers').get();
    const storesRef = db.collection('lojas');
    const promises = resellersSnap.docs.map(async (doc) => {
      const data = doc.data();
      const countSnap = await storesRef.where('resellerId', '==', doc.id).where('status','==','ativo').count().get();
      const storeCount = countSnap.data().count;
      const mrr = (Number(data.pricePerStore) || 0) * storeCount;
      return { id: doc.id, ...data, storeCount, mrr };
    });
    return await Promise.all(promises);
  } catch (error) {
    logger.error("Erro getEnrichedResellersList:", error);
    throw new HttpsError('internal', 'Erro ao buscar revendedores enriquecidos.');
  }
});

// functions/index.js

exports.getEnrichedDirectStoresList = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
    // ADICIONE ESTA LINHA PARA O NOSSO TESTE
    logger.info("--- EXECUTANDO getEnrichedDirectStoresList v2 (com isSuperAdmin) ---");

    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem aceder a esta funcionalidade.');
    }

    try {
        const storesSnap = await db.collection('lojas').where('resellerId', '==', null).get();
        const enrichedStores = await Promise.all(storesSnap.docs.map(async (doc) => {
            const store = doc.data();
            const osRef = db.collection('lojas').doc(doc.id).collection('ordensDeServico');

            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            const osCountSnap = await osRef.where('createdAt', '>=', thirtyDaysAgo).count().get();
            const lastActivitySnap = await osRef.orderBy('createdAt', 'desc').limit(1).get();

            const lastActivity = !lastActivitySnap.empty ? lastActivitySnap.docs[0].data().createdAt : null;

            return {
                id: doc.id,
                ...store,
                osCountLast30Days: osCountSnap.data().count,
                lastActivityDate: lastActivity
            };
        }));

        return enrichedStores;

    } catch (error) {
        logger.error("Erro DENTRO da função getEnrichedDirectStoresList:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao obter a lista de lojas diretas.');
    }
});

// ===================================================================
// FUNÇÕES DE GESTÃO - LOJAS
// ===================================================================

/* functions/index.js - SUBSTITUA A SUA FUNÇÃO 'createOrUpdateStore' POR ESTA */

exports.createOrUpdateStore = onCall({
    ...defaultRuntimeOptions,
    ...corsOptions,
    secrets: ["ASAAS_APIKEY"]
}, async (request) => {
    logger.info("--- DEBUG: Executando a função CORRETA E ROBUSTA: createOrUpdateStore ---"); // <-- ADICIONE ESTA LINHA
    // A verificação de Super Admin continua a mesma
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { storeId, password, ...data } = request.data;
    if (!data.name || !data.email) {
        throw new HttpsError('invalid-argument', 'Nome e email são obrigatórios.');
    }

    let userRecord = null;
    try {
        if (storeId) {
            // --- LÓGICA DE ATUALIZAÇÃO (EDITAR LOJA) ---
            logger.info(`Iniciando atualização para a loja: ${storeId}`);
            const storeRef = db.collection('lojas').doc(storeId);
            const storeDoc = await storeRef.get();
           if (!storeDoc.exists) {
    throw new HttpsError('not-found', 'A loja que você está a tentar editar não existe.');
}
            // Prepara os dados para atualização, removendo campos que não devem ser editados
            const { email, ...updateData } = data;
            
            // Converte a data de vencimento para o formato do Firestore, se ela existir
            if (updateData.dueDate) {
                updateData.dueDate = admin.firestore.Timestamp.fromDate(new Date(updateData.dueDate));
            }
            
            // Adiciona a data de atualização
            updateData.updatedAt = admin.firestore.FieldValue.serverTimestamp();
            
            // ▼▼▼ LINHAS CRÍTICAS ADICIONADAS AQUI ▼▼▼
            // Garante que o plano e o módulo do catálogo sejam atualizados.
            updateData.plan = data.plan;
            updateData.catalogModule = data.catalogModule;
            updateData.price = data.price; // Garante que o preço também é atualizado
            // ▲▲▲ FIM DA ADIÇÃO ▲▲▲

            await storeRef.update(updateData);

            // Se uma nova senha foi fornecida, atualiza no Firebase Auth
            if (password) {
                const adminUid = storeDoc.data().adminUid;
                if (adminUid) {
                    await admin.auth().updateUser(adminUid, { password });
                }
            }

            logger.info(`Loja ${storeId} atualizada com sucesso.`);
            return { success: true, message: 'Loja atualizada com sucesso!' };

        } else {
            // --- LÓGICA DE CRIAÇÃO (NOVA LOJA) ---
            if (!password) throw new HttpsError('invalid-argument', 'A senha é necessária para criar uma nova conta.');
            if (!data.price) throw new HttpsError('invalid-argument', 'O preço é obrigatório para criar uma nova loja.');

            const asaasApi = getAsaasApi();
            const asaasCustomerPayload = {
                name: data.name,
                email: data.email,
                cpfCnpj: data.cpfCnpj ? data.cpfCnpj.replace(/\D/g, '') : undefined,
                mobilePhone: data.responsiblePhone ? data.responsiblePhone.replace(/\D/g, '') : undefined,
            };
            
            const asaasCustomer = await asaasApi.post("/customers", asaasCustomerPayload);
            const asaasCustomerId = asaasCustomer.data.id;

            userRecord = await admin.auth().createUser({ email: data.email, password, displayName: data.name });
            const newStoreRef = db.collection('lojas').doc();

            await admin.auth().setCustomUserClaims(userRecord.uid, { storeId: newStoreRef.id, role: 'admin' });
            
            const dueDate = new Date(data.dueDate);
            const chargePayload = {
                customer: asaasCustomerId,
                billingType: "PIX",
                value: data.price,
                dueDate: dueDate.toISOString().split('T')[0],
                description: `Mensalidade - ${data.name}`,
            };
            const asaasCharge = await asaasApi.post("/payments", chargePayload);
            const paymentData = asaasCharge.data;
            
            const batch = db.batch();
            const createData = {
                ...data,
                // ▼▼▼ LINHA CORRIGIDA/ADICIONADA AQUI ▼▼▼
                // Garante que o campo correto seja salvo
                monthlyPrice: data.price, 
                asaasCustomerId: asaasCustomerId,
                adminUid: userRecord.uid, 
                status: 'ativo',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                dueDate: admin.firestore.Timestamp.fromDate(dueDate)
            };
            // Remove o campo 'price' duplicado, se existir
            delete createData.price; 
            
            batch.set(newStoreRef, createData);

            const empRef = newStoreRef.collection('funcionarios').doc(userRecord.uid);
            batch.set(empRef, { name: data.responsibleName || data.name, email: data.email, roleId: 'admin', canAccessOS: true, createdAt: admin.firestore.FieldValue.serverTimestamp() });
            
            const paymentRef = newStoreRef.collection('payments').doc();
            batch.set(paymentRef, {
                asaasPaymentId: paymentData.id,
                value: data.price,
                dueDate: admin.firestore.Timestamp.fromDate(dueDate),
                status: 'pending',
                invoiceUrl: paymentData.invoiceUrl,
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            });

            await batch.commit();
            return { success: true, message: 'Loja, fatura e permissões criadas com sucesso.' };
        }
    } catch (error) {
        logger.error("Erro em createOrUpdateStore:", error.response?.data || error.message || error);
        if (userRecord) await admin.auth().deleteUser(userRecord.uid).catch(e => logger.error("Rollback de usuário falhou", e));
        if (error.code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'Email já cadastrado.');
        if (error.response && error.response.status === 400) {
            logger.error("Detalhes do erro do Asaas:", error.response.data);
            throw new HttpsError('invalid-argument', `Erro ao criar no Asaas: ${JSON.stringify(error.response.data.errors)}`);
        }
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao processar a loja.');
    }
});


exports.updateStoreStatus = onCall(defaultRuntimeOptions, async (request) => {
  if (!isSuperAdmin(request.auth)) {
      throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
  }

  const { storeId, newStatus } = request.data;
  if (!storeId || !['ativo','bloqueado'].includes(newStatus)) throw new HttpsError('invalid-argument','Dados inválidos.');
  
  try {
    await db.collection('lojas').doc(storeId).update({ status: newStatus });

    // ▼▼▼ REGISTO DE LOG DE AUDITORIA ▼▼▼
    await createAuditLog('updateStoreStatus', request.auth.uid, {
        storeId: storeId,
        newStatus: newStatus
    });

    return { success: true, message: 'Status atualizado.' };
  } catch (error) {
    logger.error("Erro updateStoreStatus:", error);
    throw new HttpsError('internal','Erro ao atualizar status.');
  }
});


// ===================================================================
// FUNÇÃO DE EXCLUSÃO PARA SUPERADMIN (SUBSTITUA A VERSÃO ANTIGA)
// ===================================================================
exports.deleteStore = onCall(heavyRuntimeOptions, async (request) => {
  // Verificação de segurança para Super Admin
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
  }

  const { storeId } = request.data;
  if (!storeId) throw new HttpsError('invalid-argument','ID da loja obrigatório.');
  
  try {
    const storeRef = db.collection('lojas').doc(storeId);
    const storeDoc = await storeRef.get();
    if (!storeDoc.exists) return { success: true, message: 'Loja não existe.' };
    
    const storeData = storeDoc.data();
    
    // 1. Excluir utilizadores do Firebase Authentication
    const employeesSnap = await storeRef.collection('funcionarios').get();
    const uids = employeesSnap.docs.map(d => d.id);
    if (uids.length) {
      const deleteRes = await admin.auth().deleteUsers(uids);
      logger.info(`[deleteStore] auth delete results: ${deleteRes.successCount} success, ${deleteRes.failureCount} failure`);
    }
    
    // 2. Excluir logo do Storage
    if (storeData.logoUrl) {
      try {
        const bucket = admin.storage().bucket();
        const filePath = new URL(storeData.logoUrl).pathname.split('/o/')[1].split('?')[0];
        await bucket.file(decodeURIComponent(filePath)).delete().catch(e=>logger.warn("Erro ao deletar logo", e));
      } catch (err) { logger.error("Erro deletar logo storage", err); }
    }
    
    // 3. Lista completa de subcoleções para excluir
    const subcollectionsToDelete = [
        'sales', 'paymentMethods', 'inventory', 'fornecedores', 
        'clientes', 'ordensDeServico', 'roles', 'payments', 'funcionarios'
    ];
    
    const deletePromises = subcollectionsToDelete.map(sub => {
        return deleteCollection(`lojas/${storeId}/${sub}`);
    });
    
    await Promise.all(deletePromises);
    logger.info(`Todas as subcoleções da loja ${storeId} foram agendadas para exclusão.`);

    // 4. Finalmente, excluir o documento principal da loja
    await storeRef.delete();

    // ▼▼▼ REGISTO DE LOG DE AUDITORIA ▼▼▼
    await createAuditLog('deleteStore', request.auth.uid, { 
        storeId: storeId, 
        storeName: storeData.name 
    });
    
    return { success: true, message: 'Loja e todos os seus dados foram excluídos com sucesso.' };
    
  } catch (error) {
    logger.error("Erro em deleteStore:", error);
    throw new HttpsError('internal','Erro ao excluir loja.');
  }
});

exports.markPaymentAsPaid = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // VERIFICAÇÃO DE SEGURANÇA PADRONIZADA
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied','Apenas Super Admin.');
  }

  const { storeId, paymentId } = request.data;
  if (!storeId || !paymentId) throw new HttpsError('invalid-argument','Dados obrigatórios.');
  try {
    const paymentRef = db.collection('lojas').doc(storeId).collection('payments').doc(paymentId);
    let nextDueDate;
    await db.runTransaction(async (tx) => {
      const payDoc = await tx.get(paymentRef);
      if (!payDoc.exists) throw new HttpsError('not-found','Pagamento não encontrado.');
      tx.update(paymentRef, { status: 'paid', paymentDate: admin.firestore.FieldValue.serverTimestamp() });
      const currentDue = payDoc.data().dueDate.toDate();
      nextDueDate = new Date(currentDue);
      nextDueDate.setMonth(nextDueDate.getMonth()+1);
      tx.update(db.collection('lojas').doc(storeId), { dueDate: admin.firestore.Timestamp.fromDate(nextDueDate) });
      const nextPaymentRef = db.collection('lojas').doc(storeId).collection('payments').doc();
      tx.set(nextPaymentRef, { dueDate: admin.firestore.Timestamp.fromDate(nextDueDate), status: 'pending', createdAt: admin.firestore.FieldValue.serverTimestamp() });
    });
    return { success: true, message: 'Pagamento quitado.' };
  } catch (error) {
    logger.error("Erro markPaymentAsPaid:", error);
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal','Erro ao processar pagamento.');
  }
});


// ===================================================================
// FUNÇÕES DE DASHBOARD, RELATÓRIOS E LISTAS
// ===================================================================

// functions/index.js

exports.getPaymentAlerts = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Apenas Super Admin.');
  }

  try {
    const alerts = [];
    const today = new Date(); today.setHours(0,0,0,0);
    const sevenDays = new Date(); sevenDays.setDate(today.getDate()+7);
    
    const directSnap = await db.collection('lojas').where('resellerId','==',null).where('status','==','ativo').get();
    for (const s of directSnap.docs) {
      const store = s.data();
      if (store.dueDate && typeof store.dueDate.toDate === 'function') {
        const due = store.dueDate.toDate();
        const paymentsSnap = await db.collection('lojas').doc(s.id).collection('payments').orderBy('dueDate','desc').limit(1).get();
        if (!paymentsSnap.empty) {
          const last = paymentsSnap.docs[0].data();
          if (last.status === 'pending') {
            if (due < today) alerts.push({ id: s.id, name: store.name, dueDate: store.dueDate, status: 'Atrasado', type: 'loja' });
            else if (due <= sevenDays) alerts.push({ id: s.id, name: store.name, dueDate: store.dueDate, status: 'A Vencer', type: 'loja' });
          }
        }
      }
    }
    
    const resellersSnap = await db.collection('resellers').where('status','==','ativo').get();
    resellersSnap.forEach(doc => {
      const r = doc.data();
      if (r.dueDate && typeof r.dueDate.toDate === 'function' && r.paymentStatus !== 'CONFIRMED') {
        const due = r.dueDate.toDate();
        if (due < today) alerts.push({ id: doc.id, name: r.name, dueDate: r.dueDate, status: 'Atrasado', type: 'revendedor' });
        else if (due <= sevenDays) alerts.push({ id: doc.id, name: r.name, dueDate: r.dueDate, status: 'A Vencer', type: 'revendedor' });
      }
    });
    
    alerts.sort((a,b) => a.dueDate.toDate() - b.dueDate.toDate());
    return alerts;
  } catch (error) {
    logger.error("Erro getPaymentAlerts:", error);
    throw new HttpsError('internal','Erro ao buscar alertas.');
  }
});


// ===================================================================
// FUNÇÕES DE GESTÃO - PERMISSÕES E CARGOS
// ===================================================================

exports.getRoles = onCall(defaultRuntimeOptions, async (request) => {
  if (!request.auth || !request.auth.token.storeId) throw new HttpsError('unauthenticated','Usuário não autenticado.');
  const storeId = request.auth.token.storeId;
  const uid = request.auth.uid;
  try {
    const empDoc = await db.collection('lojas').doc(storeId).collection('funcionarios').doc(uid).get();
    if (!empDoc.exists) throw new HttpsError('permission-denied','Você não é funcionário desta loja.');
    const roleId = empDoc.data().roleId;
    if (roleId !== 'admin') {
      const roleDoc = await db.collection('lojas').doc(storeId).collection('roles').doc(roleId).get();
      if (!roleDoc.exists || !roleDoc.data().permissions?.canManageEmployees) {
        throw new HttpsError('permission-denied','Sem permissão.');
      }
    }
    const rolesSnap = await db.collection('lojas').doc(storeId).collection('roles').get();
    return rolesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    logger.error("Erro getRoles:", error);
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal','Erro ao buscar cargos.');
  }
});

exports.createRole = onCall(defaultRuntimeOptions, async (request) => {
  if (!request.auth || !request.auth.token.storeId) throw new HttpsError('unauthenticated','Usuário não autenticado.');
  const { roleName } = request.data;
  if (!roleName) throw new HttpsError('invalid-argument','Nome do cargo obrigatório.');
  const storeId = request.auth.token.storeId;
  const uid = request.auth.uid;
  try {
    const empDoc = await db.collection('lojas').doc(storeId).collection('funcionarios').doc(uid).get();
    if (!empDoc.exists) throw new HttpsError('permission-denied','Você não é funcionário desta loja.');
    const roleId = empDoc.data().roleId;
    if (roleId !== 'admin') {
      const roleDoc = await db.collection('lojas').doc(storeId).collection('roles').doc(roleId).get();
      if (!roleDoc.exists || !roleDoc.data().permissions?.canManageEmployees) {
        throw new HttpsError('permission-denied','Sem permissão.');
      }
    }
    const defaultPermissions = { canAccessPDV:false, canCreateOS:false, canViewReports:false, canManageInventory:false, canManageClients:false, canManageEmployees:false };
    const roleRef = await db.collection('lojas').doc(storeId).collection('roles').add({ name: roleName, permissions: defaultPermissions });
    return { id: roleRef.id, name: roleName, permissions: defaultPermissions };
  } catch (error) {
    logger.error("Erro createRole:", error);
    throw new HttpsError('internal','Erro ao criar cargo.');
  }
});

exports.updateRole = onCall(defaultRuntimeOptions, async (request) => {
  if (!request.auth || !request.auth.token.storeId) throw new HttpsError('unauthenticated','Usuário não autenticado.');
  const { roleId, permissions, name } = request.data;
  if (!roleId || !permissions || !name) throw new HttpsError('invalid-argument','Dados do cargo incompletos.');
  const storeId = request.auth.token.storeId;
  const uid = request.auth.uid;
  try {
    const empDoc = await db.collection('lojas').doc(storeId).collection('funcionarios').doc(uid).get();
    if (!empDoc.exists) throw new HttpsError('permission-denied','Você não é funcionário desta loja.');
    const userRoleId = empDoc.data().roleId;
    if (userRoleId !== 'admin') {
      const roleDoc = await db.collection('lojas').doc(storeId).collection('roles').doc(userRoleId).get();
      if (!roleDoc.exists || !roleDoc.data().permissions?.canManageEmployees) {
        throw new HttpsError('permission-denied','Sem permissão.');
      }
    }
    if (roleId === 'admin') throw new HttpsError('permission-denied','Cargo admin não pode ser modificado.');
    await db.collection('lojas').doc(storeId).collection('roles').doc(roleId).update({ name, permissions });
    return { success: true, message: 'Cargo atualizado.' };
  } catch (error) {
    logger.error("Erro updateRole:", error);
    if (error instanceof HttpsError) throw error;
    throw new HttpsError('internal','Erro ao atualizar cargo.');
  }
});


// ===================================================================
// FUNÇÕES DE GESTÃO - FUNCIONÁRIOS
// ===================================================================

exports.createEmployee = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Usuário não autenticado ou sem loja associada.');
    }
    
    const storeId = request.auth.token.storeId;
    const { email, password, name, roleId, ...employeeProfileData } = request.data;
    if (!email || !password || !name || !roleId) {
        throw new HttpsError('invalid-argument', 'Dados incompletos para criar funcionário.');
    }
    
    let newUserRecord;
    try {
        newUserRecord = await admin.auth().createUser({ email, password, displayName: name });
        
        // ▼▼▼ ESTA É A LINHA ESSENCIAL QUE FOI ADICIONADA ▼▼▼
        // Adiciona o "carimbo" da loja diretamente na autenticação do novo funcionário.
        await admin.auth().setCustomUserClaims(newUserRecord.uid, { storeId: storeId, role: roleId });
        // ▲▲▲ FIM DA CORREÇÃO ▲▲▲
        
        const batch = db.batch();

        const empRef = db.collection('lojas').doc(storeId).collection('funcionarios').doc(newUserRecord.uid);
        batch.set(empRef, { 
            ...employeeProfileData,
            name, 
            email, 
            roleId, 
            createdAt: admin.firestore.FieldValue.serverTimestamp() 
        });

        const userRoleRef = db.collection('userRoles').doc(newUserRecord.uid);
        batch.set(userRoleRef, {
            type: 'employee',
            storeId: storeId,
            role: roleId
        });

        await batch.commit();

        return { success: true, message: 'Funcionário criado com sucesso!', uid: newUserRecord.uid };

    } catch (error) {
        logger.error("Erro createEmployee:", error);
        if (newUserRecord) {
            await admin.auth().deleteUser(newUserRecord.uid).catch(e => logger.error("Rollback de usuário falhou", e));
        }
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Email já existe.');
        }
        throw new HttpsError('internal', 'Erro ao criar funcionário.');
    }
});


// ===================================================================
// FUNÇÕES DE AUTENTICAÇÃO E UTILITÁRIOS
// ===================================================================

// Substitua a sua função generateImpersonationToken por esta
exports.generateImpersonationToken = onCall(defaultRuntimeOptions, async (request) => {
  // VERIFICAÇÃO DE SEGURANÇA CORRIGIDA
if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
}

  const { targetUid } = request.data;
  if (!targetUid) throw new HttpsError('invalid-argument','UID alvo obrigatório.');
  try {
    const customToken = await admin.auth().createCustomToken(targetUid);
    logger.info(`Token gerado para ${targetUid} por ${request.auth.uid}`);
    return { token: customToken };
  } catch (error) {
    logger.error("Erro generateImpersonationToken:", error);
    throw new HttpsError('internal','Erro ao gerar token.');
  }
});


// ===================================================================
// FUNÇÕES DE CONTROLE - WHATSAPP
// ===================================================================

exports.controlWhatsAppSession = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // ▼▼▼ CORREÇÃO APLICADA AQUI ▼▼▼
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied','Somente Super Admin.');
  }

  const { action, storeId } = request.data;
  if (!action || !storeId) {
    throw new HttpsError('invalid-argument','Ação e ID da loja são requeridos.');
  }

  try {
    const serverUrl = BAILEYS_SERVER_URL.value();
    if (!serverUrl) {
      throw new HttpsError('internal','URL do servidor Baileys (BAILEYS_SERVER_URL) não configurada.');
    }

    const apiKey = BAILEYS_APIKEY.value();
    if (!apiKey) {
      throw new HttpsError('internal', 'Chave de API do Baileys (BAILEYS_APIKEY) não configurada.');
    }

    const resp = await axios.post(
      `${serverUrl}/control-session`, 
      { action, storeId }, 
      { headers: { 'x-api-key': apiKey } }
    );

    return { success: true, result: resp.data };

  } catch (error) {
    logger.error("Erro em controlWhatsAppSession:", error.response?.data || error.message || error);
    throw new HttpsError('internal','Erro ao controlar sessão WhatsApp.');
  }
});

exports.getWhatsAppStatuses = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
  // ▼▼▼ CORREÇÃO APLICADA AQUI ▼▼▼
  if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied','Somente Super Admin.');
  }

  try {
    const serverUrl = BAILEYS_SERVER_URL.value();
    if (!serverUrl) {
      throw new HttpsError('internal','URL do servidor Baileys (BAILEYS_SERVER_URL) não configurada.');
    }

    const apiKey = BAILEYS_APIKEY.value();
    if (!apiKey) {
      throw new HttpsError('internal', 'Chave de API do Baileys (BAILEYS_APIKEY) não configurada.');
    }

    const resp = await axios.get(
      `${serverUrl}/sessions-status`, 
      { headers: { 'x-api-key': apiKey } }
    );

    return resp.data;

  } catch (error) {
    logger.error("Erro em getWhatsAppStatuses:", error.response?.data || error.message || error);
    throw new HttpsError('internal','Erro ao buscar status WhatsApp.');
  }
});


// ===================================================================
// GATILHOS (TRIGGERS) DO FIRESTORE E WEBHOOKS
// ===================================================================

exports.onOSCreated = onDocumentCreated({ document: "lojas/{storeId}/ordensDeServico/{osId}", ...defaultRuntimeOptions }, async (event) => {
  const osData = event.data.data();
  const storeId = event.params.storeId;
  const osId = event.params.osId;
  try {
    if (osData.status === "Aguardando Laudo" && osData.clientPhone) {
      if (!BAILEYS_SERVER_URL.value()) {
        logger.warn("BAILEYS_SERVER_URL não configurado; mensagem não enviada.");
        return;
      }
      const message = `Olá ${osData.clientName}, sua OS #${osId} foi aberta. Em breve enviamos o laudo.`;
      await axios.post(`${BAILEYS_SERVER_URL.value()}/send-message`, { number: osData.clientPhone, message, storeId }, { headers: { 'x-api-key': BAILEYS_APIKEY.value() } });
      logger.info(`Mensagem OS criada enviada (${osId})`);
    }
  } catch (error) {
    logger.error("Erro onOSCreated:", error.response?.data || error.message || error);
  }
});

exports.onOSUpdated = onDocumentUpdated({ document: "lojas/{storeId}/ordensDeServico/{osId}", ...defaultRuntimeOptions }, async (event) => {
  const before = event.data.before.data();
  const after = event.data.after.data();
  const storeId = event.params.storeId;
  const osId = event.params.osId;
  try {
    if (before.status !== after.status && after.clientPhone) {
      let message = "";
      const valorTotalFormatado = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(after.valorTotal || 0);
      switch (after.status) {
        case "Aguardando Aprovação":
          message = `Olá ${after.clientName}, o laudo da sua OS #${osId} está pronto. Valor: ${valorTotalFormatado}. Responda APROVADO ou REPROVADO.`;
          break;
        case "Aprovado":
          message = `Olá ${after.clientName}, a OS #${osId} foi APROVADA. Iniciaremos o reparo.`;
          break;
        case "Pronto para Retirada":
          message = `Olá ${after.clientName}, seu aparelho da OS #${osId} está pronto para retirada.`;
          break;
      }
      if (message && BAILEYS_SERVER_URL.value()) {
        await axios.post(`${BAILEYS_SERVER_URL.value()}/send-message`, { number: after.clientPhone, message, storeId }, { headers: { 'x-api-key': BAILEYS_APIKEY.value() } });
        logger.info(`Mensagem OS update enviada (${osId})`);
      }
    }
  } catch (error) {
    logger.error("Erro onOSUpdated:", error.response?.data || error.message || error);
  }
});

// VERSÃO FINAL - Substitua a função do webhook por esta

exports.asaasWebhookHandler = onRequest(defaultRuntimeOptions, async (req, res) => {
  try {
    const expected = ASAAS_WEBHOOKTOKEN.value();
    const received = req.query.token;
    if (!expected || received !== expected) {
      logger.warn("Webhook Asaas com token inválido.");
      res.status(403).send("Acesso negado.");
      return;
    }

    const event = req.body;
    logger.info("Webhook Asaas recebido:", event.event, "para o pagamento:", event.payment?.id);

    if (!event.payment || !event.payment.id) {
        logger.info("Evento recebido não contém um objeto de pagamento com ID. Ignorando.");
        res.status(200).send("Evento ignorado.");
        return;
    }

    const paymentData = event.payment;
    const customerId = paymentData.customer;
    let newStatus = '';

    switch (event.event) {
      case 'PAYMENT_CONFIRMED':
      case 'PAYMENT_RECEIVED':
        newStatus = 'paid';
        break;
      case 'PAYMENT_OVERDUE':
        newStatus = 'overdue';
        break;
      default:
        logger.info(`Evento ${event.event} não altera o status. Ignorando.`);
        res.status(200).send("Evento não relevante.");
        return;
    }

    // --- NOVA LÓGICA DE BUSCA ---
    // 1. Tenta encontrar como um Revendedor
    const resellerQuery = db.collection('resellers').where('asaasCustomerId', '==', customerId).limit(1);
    const resellerSnapshot = await resellerQuery.get();

    if (!resellerSnapshot.empty) {
        const resellerDoc = resellerSnapshot.docs[0];
        await resellerDoc.ref.update({ 
            paymentStatus: newStatus === 'paid' ? 'CONFIRMED' : 'OVERDUE',
            status: newStatus === 'paid' ? 'ativo' : 'inativo'
        });
        logger.info(`Status do revendedor ${resellerDoc.id} atualizado para ${newStatus}.`);
        res.status(200).send("Revendedor atualizado.");
        return;
    }

    // 2. Se não for revendedor, tenta encontrar como uma Loja Direta
    const storeQuery = db.collection('lojas').where('asaasCustomerId', '==', customerId).limit(1);
    const storeSnapshot = await storeQuery.get();

    if (!storeSnapshot.empty) {
        const storeDoc = storeSnapshot.docs[0];
        // Encontra o pagamento específico na subcoleção para atualizar
        const paymentQuery = storeDoc.ref.collection('payments').where('asaasPaymentId', '==', paymentData.id).limit(1);
        const paymentSnapshot = await paymentQuery.get();

        if (!paymentSnapshot.empty) {
            const paymentDoc = paymentSnapshot.docs[0];
            await paymentDoc.ref.update({
                status: newStatus,
                paymentDate: admin.firestore.FieldValue.serverTimestamp() 
            });
            logger.info(`Pagamento ${paymentDoc.id} da loja ${storeDoc.id} atualizado para ${newStatus}.`);
        } else {
            logger.warn(`Loja ${storeDoc.id} encontrada, mas pagamento específico com Asaas ID ${paymentData.id} não foi localizado na subcoleção.`);
        }
        res.status(200).send("Loja atualizada.");
        return;
    }

    logger.warn(`Nenhum revendedor ou loja direta encontrado para o Asaas Customer ID: ${customerId}`);
    res.status(200).send("Cliente não encontrado.");

  } catch (error) {
    logger.error("Erro no asaasWebhookHandler:", error);
    res.status(500).send("Erro interno.");
  }
});

// Adicione esta função junto com as outras no seu functions/index.js

exports.getResellerDashboardData = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. NOVA Verificação de Segurança: Garante que o chamador está na coleção 'resellers'.
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores autenticados podem acessar esta função.');
    }
    const resellerId = request.auth.uid;
    const resellerRef = db.collection('resellers').doc(resellerId);
    const resellerDoc = await resellerRef.get();
    if (!resellerDoc.exists) {
        throw new HttpsError('permission-denied', 'Acesso negado. Apenas revendedores autenticados podem acessar esta função.');
    }
    
    logger.info(`Buscando dados do dashboard para o revendedor: ${resellerId}`);
    try {
        const resellerData = resellerDoc.data();
        const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId).where('status', '==', 'ativo');
        const storeCountSnapshot = await storesQuery.count().get();
        const activeStoresCount = storeCountSnapshot.data().count;
        const mrr = activeStoresCount * (resellerData.pricePerStore || 0);

        return {
            name: resellerData.name,
            email: resellerData.email,
            activeStores: activeStoresCount,
            maxStores: resellerData.maxStores,
            mrr: mrr,
            paymentStatus: resellerData.paymentStatus,
            dueDate: resellerData.dueDate,
        };
    } catch (error) {
        logger.error(`Erro ao buscar dados do dashboard para o revendedor ${resellerId}:`, error);
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao carregar os dados do dashboard.');
    }
});

// functions/index.js - VERSÃO CORRIGIDA E MAIS SEGURA

// functions/index.js - VERSÃO CORRIGIDA

exports.createStoreByReseller = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
    // ▼▼▼ LÓGICA DE SEGURANÇA E VALIDAÇÃO CORRIGIDA ▼▼▼
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores autenticados.');
    }
    // Pega o ID do revendedor que está a fazer a chamada
    const resellerId = request.auth.uid; 
    
    // Busca os dados do revendedor para validar e obter o limite de lojas
    const resellerRef = db.collection('resellers').doc(resellerId);
    const resellerDoc = await resellerRef.get();
    if (!resellerDoc.exists) {
        throw new HttpsError('permission-denied', 'Você não tem permissão de revendedor para criar lojas.');
    }
    // ▲▲▲ FIM DA CORREÇÃO DE SEGURANÇA ▲▲▲

    const { password, dueDate, ...otherData } = request.data;
    if (!otherData.name || !otherData.email || !password || !dueDate) {
        throw new HttpsError('invalid-argument', 'Dados essenciais em falta (nome, email, senha, vencimento).');
    }

    let userRecord = null;
    try {
        const resellerData = resellerDoc.data();
        
        // Verifica o limite de lojas
        const storesCountSnap = await db.collection('lojas').where('resellerId', '==', resellerId).count().get();
        if (storesCountSnap.data().count >= resellerData.maxStores) {
            throw new HttpsError('resource-exhausted', `Limite de ${resellerData.maxStores} lojas atingido. Contacte o suporte.`);
        }

        // Cria o utilizador (admin da nova loja)
        userRecord = await admin.auth().createUser({ email: otherData.email, password, displayName: otherData.name });
        const newStoreRef = db.collection('lojas').doc();

        // Define as permissões (claims) para o novo admin da loja
        await admin.auth().setCustomUserClaims(userRecord.uid, { storeId: newStoreRef.id, role: 'admin' });

        const batch = db.batch();
        const storePayload = {
            ...otherData,
            resellerId, // Associa a loja ao revendedor que a criou
            adminUid: userRecord.uid,
            status: 'ativo',
            dueDate: admin.firestore.Timestamp.fromDate(new Date(dueDate)),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
        };
        batch.set(newStoreRef, storePayload);
        
        const employeeRef = newStoreRef.collection('funcionarios').doc(userRecord.uid);
        batch.set(employeeRef, { 
            name: otherData.responsibleName || otherData.name, 
            email: otherData.email, 
            roleId: 'admin', 
            canAccessOS: true, 
            createdAt: admin.firestore.FieldValue.serverTimestamp() 
        });

        const userRoleRef = db.collection('userRoles').doc(userRecord.uid);
        batch.set(userRoleRef, { type: 'employee', storeId: newStoreRef.id, role: 'admin' });

        await batch.commit();

        await createAuditLog('createStoreByReseller', request.auth.uid, { 
            storeId: newStoreRef.id, 
            storeName: otherData.name 
        });

        return { success: true, message: 'Loja criada com sucesso!' };

    } catch (error) {
        logger.error(`Erro do revendedor ${resellerId} ao criar loja:`, error);
        if (userRecord) {
            await admin.auth().deleteUser(userRecord.uid).catch(e => logger.error("Rollback da criação do utilizador falhou", e));
        }
        if (error instanceof HttpsError) {
            throw error;
        }
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'O email fornecido para o admin da loja já está em uso.');
        }
        throw new HttpsError('internal', 'Ocorreu um erro interno ao criar a loja.');
    }
});

// Adicione este bloco de código completo ao seu functions/index.js

// ===================================================================
// NOVAS FUNÇÕES PARA O PAINEL DO REVENDEDOR
// ===================================================================

// functions/index.js

exports.getEnrichedResellerStores = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
    // ▼▼▼ CORREÇÃO DE SEGURANÇA E LÓGICA APLICADA AQUI ▼▼▼
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores autenticados.');
    }
    const resellerId = request.auth.uid; // Pega o ID do revendedor que está a chamar a função
    const resellerDoc = await db.collection('resellers').doc(resellerId).get();
    if (!resellerDoc.exists) {
        throw new HttpsError('permission-denied', 'Utilizador não é um revendedor válido.');
    }

    try {
        const storesSnap = await db.collection('lojas').where('resellerId', '==', resellerId).get();
        if (storesSnap.empty) return [];

        const enrichedPromises = storesSnap.docs.map(async (doc) => {
            const store = doc.data();
            const osRef = db.collection('lojas').doc(doc.id).collection('ordensDeServico');
            
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
            
            const osCountSnap = await osRef.where('createdAt', '>=', thirtyDaysAgo).count().get();
            const lastActivitySnap = await osRef.orderBy('createdAt', 'desc').limit(1).get();
            
            const lastActivity = !lastActivitySnap.empty ? lastActivitySnap.docs[0].data().createdAt : null;
            
            return { 
                id: doc.id, 
                ...store, 
                osCountLast30Days: osCountSnap.data().count, 
                lastActivityDate: lastActivity 
            };
        });
        return await Promise.all(enrichedPromises);
    } catch (error) {
        logger.error(`Erro ao buscar lojas para o revendedor ${resellerId}:`, error);
        throw new HttpsError('internal', 'Erro ao obter lista de lojas.');
    }
});

// functions/index.js - VERSÃO ALTERNATIVA COM ORDENAÇÃO NO CÓDIGO

exports.getStorePaymentsBySuperAdmin = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // A verificação de segurança permanece a mesma
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { storeId } = request.data;
    if (!storeId) {
        throw new HttpsError('invalid-argument', 'O ID da loja é obrigatório.');
    }

    try {
        const storeRef = db.collection('lojas').doc(storeId);

        // ▼▼▼ ALTERAÇÃO 1: A cláusula .orderBy(...) foi REMOVIDA daqui ▼▼▼
        const paymentsSnap = await storeRef.collection('payments').get();

        if (paymentsSnap.empty) {
            return [];
        }

        const payments = paymentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

        // ▼▼▼ ALTERAÇÃO 2: A ordenação agora é feita aqui, no código ▼▼▼
        // Isto ordena a lista em memória, da data mais recente para a mais antiga.
        payments.sort((a, b) => {
            const dateA = a.dueDate.toDate();
            const dateB = b.dueDate.toDate();
            return dateB - dateA;
        });

        return payments;

    } catch (error) {
        logger.error(`Erro do Super Admin ao buscar pagamentos da loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Erro ao carregar o histórico de pagamentos.');
    }
});

// functions/index.js

/**
 * Busca a lista de todos os Super Admins registados na coleção 'superadmins'.
 * Acesso permitido apenas para outros Super Admins.
 */
exports.listSuperAdmins = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // Verificação de segurança padrão para Super Admin
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem aceder a esta lista.');
    }

    try {
        const snapshot = await db.collection('superadmins').get();
        if (snapshot.empty) {
            return [];
        }
        // Retorna uma lista com os dados de cada admin (email, data de promoção, etc.)
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        logger.error("Erro ao listar Super Admins:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao buscar a lista de administradores.');
    }
});

exports.promoteUserToSuperAdmin = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    const primaryAdminUid = "hvRhEoc9ZyZPTAhxrI3pFaEsJbn1";

    if (request.auth.uid !== primaryAdminUid) {
        throw new HttpsError('permission-denied', 'Apenas o administrador principal pode criar novos Super Admins.');
    }

    const { email } = request.data;
    if (!email) {
        throw new HttpsError('invalid-argument', 'O email do utilizador a ser promovido é obrigatório.');
    }

    try {
        const user = await admin.auth().getUserByEmail(email);
        
        await admin.auth().setCustomUserClaims(user.uid, { role: 'superadmin' });

        await db.collection('superadmins').doc(user.uid).set({
            email: user.email,
            promotedAt: admin.firestore.FieldValue.serverTimestamp(),
            promotedBy: request.auth.uid
        });

        // ▼▼▼ REGISTO DE LOG DE AUDITORIA ▼▼▼
        await createAuditLog('promoteSuperAdmin', request.auth.uid, { 
            targetUid: user.uid, 
            targetEmail: user.email 
        });

        logger.info(`Utilizador ${email} (UID: ${user.uid}) foi promovido a Super Admin por ${request.auth.uid}.`);
        
        return { success: true, message: `${email} foi promovido a Super Admin com sucesso!` };

    } catch (error) {
        logger.error(`Erro ao promover ${email} a Super Admin:`, error);
        if (error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', `Utilizador com o email ${email} não encontrado.`);
        }
        throw new HttpsError('internal', 'Ocorreu um erro ao promover o utilizador.');
    }
});

// Em functions/index.js (Adicione esta NOVA função)

/**
 * Busca os registos de auditoria mais recentes.
 * Acesso permitido apenas para Super Admins.
 */
exports.getAuditLogs = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem aceder aos logs.');
    }

    try {
        const snapshot = await db.collection('auditLogs').orderBy('timestamp', 'desc').limit(100).get();
        if (snapshot.empty) {
            return [];
        }
        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        logger.error("Erro ao buscar logs de auditoria:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao carregar os logs.');
    }
});

exports.revokeSuperAdmin = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    const primaryAdminUid = "hvRhEoc9ZyZPTAhxrI3pFaEsJbn1";

    if (request.auth.uid !== primaryAdminUid) {
        throw new HttpsError('permission-denied', 'Apenas o administrador principal pode revogar permissões.');
    }

    const { targetUid } = request.data;
    if (!targetUid) {
        throw new HttpsError('invalid-argument', 'O UID do alvo é obrigatório.');
    }

    if (targetUid === primaryAdminUid) {
        throw new HttpsError('permission-denied', 'O administrador principal não pode ter as suas permissões revogadas.');
    }

    try {
        await admin.auth().setCustomUserClaims(targetUid, {});
        await db.collection('superadmins').doc(targetUid).delete();

        // ▼▼▼ REGISTO DE LOG DE AUDITORIA ▼▼▼
        await createAuditLog('revokeSuperAdmin', request.auth.uid, {
            targetUid: targetUid
        });

        logger.info(`Permissões de Super Admin revogadas para o UID ${targetUid} por ${request.auth.uid}.`);
        return { success: true, message: 'Permissões de Super Admin revogadas com sucesso.' };

    } catch (error) {
        logger.error(`Erro ao revogar permissões para ${targetUid}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro ao revogar as permissões.');
    }
});

// functions/index.js - NOVA FUNÇÃO

/**
 * Cria um novo utilizador no Firebase Authentication e o promove a Super Admin.
 * Ação permitida APENAS pelo Administrador Principal.
 */
exports.createAndPromoteSuperAdmin = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // Chave de segurança que garante que apenas você pode executar esta ação.
    const primaryAdminUid = "hvRhEoc9ZyZPTAhxrI3pFaEsJbn1";

    if (request.auth.uid !== primaryAdminUid) {
        throw new HttpsError('permission-denied', 'Apenas o administrador principal pode criar novos Super Admins.');
    }

    const { email, password, displayName } = request.data;
    if (!email || !password || !displayName) {
        throw new HttpsError('invalid-argument', 'Email, senha e nome de exibição são obrigatórios.');
    }

    let newUserRecord;
    try {
        // Passo 1: Cria o novo utilizador no Firebase Authentication.
        newUserRecord = await admin.auth().createUser({
            email: email,
            password: password,
            displayName: displayName,
        });
        
        logger.info(`Utilizador ${email} (UID: ${newUserRecord.uid}) criado com sucesso.`);

        // Passo 2: Promove o utilizador recém-criado a Super Admin.
        await admin.auth().setCustomUserClaims(newUserRecord.uid, { role: 'superadmin' });

        await db.collection('superadmins').doc(newUserRecord.uid).set({
            email: newUserRecord.email,
            promotedAt: admin.firestore.FieldValue.serverTimestamp(),
            promotedBy: request.auth.uid
        });

        logger.info(`Utilizador ${email} (UID: ${newUserRecord.uid}) foi promovido a Super Admin.`);
        
        return { success: true, message: `Utilizador ${email} criado e promovido a Super Admin com sucesso!` };

    } catch (error) {
        // Se a criação do utilizador falhar (ex: email já existe), ele não tenta promover.
        logger.error(`Erro ao criar e promover ${email}:`, error);
        
        // Se o utilizador foi criado mas a promoção falhou, podemos opcionalmente apagá-lo (rollback).
        if (newUserRecord) {
            await admin.auth().deleteUser(newUserRecord.uid);
            logger.warn(`Rollback: Utilizador ${newUserRecord.uid} apagado devido a falha na promoção.`);
        }

        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Este email já está a ser utilizado por outra conta.');
        }
        throw new HttpsError('internal', 'Ocorreu um erro ao criar o novo Super Admin.');
    }
});

// Em functions/index.js (junto com as outras funções utilitárias)

/**
 * Cria um registo de auditoria na coleção 'auditLogs'.
 * @param {string} action - A ação que foi executada (ex: 'deleteStore').
 * @param {string} performedByUid - O UID do utilizador que executou a ação.
 * @param {object} targetInfo - Informações sobre o alvo da ação (ex: { storeId: '123' }).
 */
async function createAuditLog(action, performedByUid, targetInfo = {}) {
    try {
        const user = await admin.auth().getUser(performedByUid);
        const logEntry = {
            action,
            performedBy: {
                uid: performedByUid,
                email: user.email,
            },
            target: targetInfo,
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
        };
        await db.collection('auditLogs').add(logEntry);
        logger.info(`Log de auditoria criado para a ação '${action}' por ${user.email}`);
    } catch (error) {
        logger.error("Falha ao criar log de auditoria:", error);
    }
}

/**
 * Busca o histórico de pagamentos de uma loja específica,
 * verificando se ela pertence ao revendedor.
 */
exports.getStorePaymentsByReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const { storeId } = request.data;
    if (!storeId) throw new HttpsError('invalid-argument', 'O ID da loja é obrigatório.');

    try {
        const storeRef = db.collection('lojas').doc(storeId);
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
            throw new HttpsError('permission-denied', 'Você não tem permissão para ver os pagamentos desta loja.');
        }

        const paymentsSnap = await storeRef.collection('payments').orderBy('dueDate', 'desc').get();
        return paymentsSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        logger.error(`Erro ao buscar pagamentos da loja ${storeId} para o revendedor ${resellerId}:`, error);
        throw new HttpsError('internal', 'Erro ao carregar pagamentos.');
    }
});

/**
 * Permite que um revendedor marque um pagamento de sua loja como pago.
 * Esta função ESPELHA a lógica da função do Super Admin.
 * NOTA: Ela não interage com o Asaas, apenas atualiza o Firestore.
 */
exports.markPaymentAsPaidByReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const { storeId, paymentId } = request.data;
    if (!storeId || !paymentId) throw new HttpsError('invalid-argument', 'Dados obrigatórios.');

    try {
        const storeRef = db.collection('lojas').doc(storeId);
        await db.runTransaction(async (tx) => {
            const storeDoc = await tx.get(storeRef);
            if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
                throw new HttpsError('permission-denied', 'Você não tem permissão para modificar esta loja.');
            }

            const paymentRef = storeRef.collection('payments').doc(paymentId);
            const payDoc = await tx.get(paymentRef);
            if (!payDoc.exists) throw new HttpsError('not-found', 'Pagamento não encontrado.');

            tx.update(paymentRef, { status: 'paid', paymentDate: admin.firestore.FieldValue.serverTimestamp() });
            
            const currentDue = payDoc.data().dueDate.toDate();
            const nextDueDate = new Date(currentDue);
            nextDueDate.setMonth(nextDueDate.getMonth() + 1);
            
            tx.update(storeRef, { dueDate: admin.firestore.Timestamp.fromDate(nextDueDate) });
            
            const nextPaymentRef = storeRef.collection('payments').doc();
            tx.set(nextPaymentRef, { 
                dueDate: admin.firestore.Timestamp.fromDate(nextDueDate), 
                status: 'pending', 
                createdAt: admin.firestore.FieldValue.serverTimestamp() 
            });
        });

        return { success: true, message: 'Pagamento quitado com sucesso.' };
    } catch (error) {
        logger.error(`Erro do revendedor ${resellerId} ao quitar pagamento ${paymentId}:`, error);
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Erro ao processar pagamento.');
    }
});


/**
 * Gera um token de impersonificação para o admin de uma loja,
 * verificando se a loja pertence ao revendedor.
 */
exports.generateImpersonationTokenByReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const { storeId } = request.data;
    if (!storeId) throw new HttpsError('invalid-argument', 'ID da loja obrigatório.');

    try {
        const storeRef = db.collection('lojas').doc(storeId);
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
            throw new HttpsError('permission-denied', 'Você não tem permissão para aceder a esta loja.');
        }

        const targetUid = storeDoc.data().adminUid;
        if (!targetUid) throw new HttpsError('not-found', 'Administrador da loja não encontrado.');

        const customToken = await admin.auth().createCustomToken(targetUid);
        logger.info(`Token gerado para ${targetUid} pelo revendedor ${resellerId}`);
        return { token: customToken };
    } catch (error) {
        logger.error("Erro generateImpersonationTokenByReseller:", error);
        throw new HttpsError('internal', 'Erro ao gerar token.');
    }
});


/**
 * Permite que um revendedor altere o status (ativo/bloqueado) de sua loja.
 */
exports.updateStoreStatusByReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const { storeId, newStatus } = request.data;
    if (!storeId || !['ativo', 'bloqueado'].includes(newStatus)) throw new HttpsError('invalid-argument', 'Dados inválidos.');
    
    try {
        const storeRef = db.collection('lojas').doc(storeId);
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
            throw new HttpsError('permission-denied', 'Você não tem permissão para modificar esta loja.');
        }
        
        await storeRef.update({ status: newStatus });
        return { success: true, message: 'Status da loja atualizado.' };
    } catch (error) {
        logger.error(`Erro do revendedor ${resellerId} ao mudar status da loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Erro ao atualizar status.');
    }
});


// ===================================================================
// FUNÇÃO DE EXCLUSÃO PARA REVENDEDOR (SUBSTITUA A VERSÃO ANTIGA)
// ===================================================================
exports.deleteStoreByReseller = onCall({ ...heavyRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const { storeId } = request.data;
    if (!storeId) throw new HttpsError('invalid-argument', 'ID da loja obrigatório.');

    try {
        const storeRef = db.collection('lojas').doc(storeId);
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
            throw new HttpsError('permission-denied', 'Você não tem permissão para excluir esta loja.');
        }

        const storeData = storeDoc.data();
        
        // 1. Excluir utilizadores do Firebase Authentication
        const employeesSnap = await storeRef.collection('funcionarios').get();
        const uidsToDelete = employeesSnap.docs.map(d => d.id);
        if (uidsToDelete.length) {
            const deleteRes = await admin.auth().deleteUsers(uidsToDelete);
            logger.info(`[deleteStoreByReseller] auth delete results: ${deleteRes.successCount} success, ${deleteRes.failureCount} failure`);
        }
        
        // 2. Excluir logo do Storage
        if (storeData.logoUrl) {
            try {
                const bucket = admin.storage().bucket();
                const filePath = new URL(storeData.logoUrl).pathname.split('/o/')[1].split('?')[0];
                await bucket.file(decodeURIComponent(filePath)).delete();
            } catch (err) { logger.warn("Erro ao deletar logo do storage", err); }
        }

        // 3. Lista completa de subcoleções para excluir
        const subcollectionsToDelete = [
            'sales', 'paymentMethods', 'inventory', 'fornecedores', 
            'clientes', 'ordensDeServico', 'roles', 'payments', 'funcionarios'
        ];
        
        const deletePromises = subcollectionsToDelete.map(sub => {
            return deleteCollection(`lojas/${storeId}/${sub}`);
        });
        
        await Promise.all(deletePromises);
        logger.info(`Todas as subcoleções da loja ${storeId} (revendedor) foram agendadas para exclusão.`);

        // 4. Finalmente, excluir o documento principal da loja
        await storeRef.delete();
        
        return { success: true, message: 'Loja e todos os seus dados foram excluídos.' };
    } catch (error) {
        logger.error("Erro em deleteStoreByReseller:", error);
        throw new HttpsError('internal', 'Erro ao excluir loja.');
    }
});

/**
 * Envia uma mensagem de comunicação para Lojas Diretas.
 * Acesso permitido apenas para Super Admins.
 * @param {string} subject - O assunto da mensagem.
 * @param {string} body - O corpo da mensagem (pode ser HTML).
 * @param {string[]} recipientIds - Array com os IDs das lojas. Se for 'ALL', envia para todas.
 */
// functions/index.js

exports.sendCommunicationToStores = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { subject, body, recipientIds } = request.data;
    if (!subject || !body || !recipientIds) {
        throw new HttpsError('invalid-argument', 'Assunto, corpo da mensagem e destinatários são obrigatórios.');
    }

    try {
        let targetUids = [];
        if (recipientIds === 'ALL') {
            const storesSnap = await db.collection('lojas').where('resellerId', '==', null).get();
            targetUids = storesSnap.docs.map(doc => doc.data().adminUid).filter(uid => uid);
        } else {
            const storesSnap = await db.collection('lojas').where(admin.firestore.FieldPath.documentId(), 'in', recipientIds).get();
            targetUids = storesSnap.docs.map(doc => doc.data().adminUid).filter(uid => uid);
        }

        if (targetUids.length === 0) {
            return { success: true, message: "Nenhum destinatário válido encontrado." };
        }

        // 1. Guarda a mensagem na coleção 'communications'
        const communicationRef = db.collection('communications').doc();
        await communicationRef.set({
            subject,
            body,
            targetType: 'store',
            recipients: recipientIds,
            sentAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // 2. Prepara e envia o email
        const userRecords = await admin.auth().getUsers(targetUids.map(uid => ({ uid })));
        const emails = userRecords.users.map(user => user.email).filter(email => email);

        if (emails.length > 0) {
            const mailRef = db.collection('mail').doc();
            await mailRef.set({
                to: emails,
                message: {
                    subject: subject,
                    html: body,
                },
            });
            logger.info(`${emails.length} emails de comunicação para lojas enviados por ${request.auth.uid}.`);
            return { success: true, message: `Mensagem enviada para ${emails.length} loja(s) com sucesso!` };
        } else {
            return { success: true, message: "Mensagem guardada, mas nenhum email válido encontrado para envio." };
        }

    } catch (error) {
        logger.error("Erro ao enviar comunicação para lojas:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao enviar a comunicação.');
    }
});


/**
 * Envia uma mensagem de comunicação para Revendedores.
 * Acesso permitido apenas para Super Admins.
 * @param {string} subject - O assunto da mensagem.
 * @param {string} body - O corpo da mensagem (pode ser HTML).
 * @param {string[]} recipientIds - Array com os IDs dos revendedores. Se for 'ALL', envia para todos.
 */
exports.sendCommunicationToResellers = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
if (!isSuperAdmin(request.auth)) {
    throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
}

    const { subject, body, recipientIds } = request.data;
    if (!subject || !body || !recipientIds) {
        throw new HttpsError('invalid-argument', 'Assunto, corpo da mensagem e destinatários são obrigatórios.');
    }

    try {
        let targetEmails = [];
        if (recipientIds === 'ALL') {
            const resellersSnap = await db.collection('resellers').get();
            targetEmails = resellersSnap.docs.map(doc => doc.data().email).filter(email => email);
        } else {
            const resellersSnap = await db.collection('resellers').where(admin.firestore.FieldPath.documentId(), 'in', recipientIds).get();
            targetEmails = resellersSnap.docs.map(doc => doc.data().email).filter(email => email);
        }

        if (targetEmails.length === 0) {
            return { success: true, message: "Nenhum destinatário válido encontrado." };
        }

        // 1. Guarda a mensagem na coleção 'communications'
        const communicationRef = db.collection('communications').doc();
        await communicationRef.set({
            subject,
            body,
            targetType: 'reseller',
            recipients: recipientIds,
            sentAt: admin.firestore.FieldValue.serverTimestamp()
        });

        // 2. Prepara e envia o email
        const mailRef = db.collection('mail').doc();
        await mailRef.set({
            to: targetEmails,
            message: {
                subject: subject,
                html: body,
            },
        });

        logger.info(`${targetEmails.length} emails de comunicação para revendedores enviados por ${request.auth.uid}.`);
        return { success: true, message: `Mensagem enviada para ${targetEmails.length} revendedor(es) com sucesso!` };

    } catch (error) {
        logger.error("Erro ao enviar comunicação para revendedores:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao enviar a comunicação.');
    }
});

// Adicione esta nova função ao seu `index.js`

exports.getResellerStores = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. NOVA Verificação de Segurança
    if (!request.auth) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores podem acessar esta função.');
    }
    const resellerId = request.auth.uid;
    const resellerRef = db.collection('resellers').doc(resellerId);
    const resellerDoc = await resellerRef.get();
    if (!resellerDoc.exists) {
        throw new HttpsError('permission-denied', 'Acesso negado. Apenas revendedores podem acessar esta função.');
    }

    logger.info(`Buscando a lista de lojas para o revendedor: ${resellerId}`);
    try {
        const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId);
        const storesSnapshot = await storesQuery.get();

        if (storesSnapshot.empty) return [];

        const stores = storesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        return stores;
    } catch (error) {
        logger.error(`Erro ao buscar a lista de lojas para o revendedor ${resellerId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro interno ao carregar a lista de lojas.');
    }
});
// Substitua a sua função updateStoreByReseller por esta versão final
exports.updateStoreByReseller = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Acesso negado.');
    const resellerId = request.auth.uid;
    const resellerRef = db.collection('resellers').doc(resellerId);
    const resellerDoc = await resellerRef.get();
    if (!resellerDoc.exists) throw new HttpsError('permission-denied', 'Apenas revendedores podem editar lojas.');

    const { storeId, data } = request.data;
    if (!storeId || !data) throw new HttpsError('invalid-argument', 'O ID da loja e os dados são obrigatórios.');

    try {
        const storeRef = db.collection('lojas').doc(storeId);
        const storeDoc = await storeRef.get();

        if (!storeDoc.exists || storeDoc.data().resellerId !== resellerId) {
            throw new HttpsError('permission-denied', 'Você não tem permissão para editar esta loja.');
        }

        const { password, email, adminUid, ...updateData } = data;

        if (updateData.dueDate) {
            updateData.dueDate = admin.firestore.Timestamp.fromDate(new Date(updateData.dueDate));
        }

        // =============================================================
        // CORREÇÃO APLICADA AQUI
        // =============================================================
        updateData.updatedAt = admin.firestore.FieldValue.serverTimestamp();

        await storeRef.update(updateData);

        if (password) {
            const existingAdminUid = storeDoc.data().adminUid;
            if (existingAdminUid) {
                await admin.auth().updateUser(existingAdminUid, { password });
            }
        }

        logger.info(`Revendedor ${resellerId} atualizou a loja ${storeId}.`);
        return { success: true, message: 'Loja atualizada com sucesso!' };

    } catch (error) {
        logger.error(`Erro do revendedor ${resellerId} ao atualizar loja ${storeId}:`, error);
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao atualizar a loja.');
    }
});
// Substitua a sua função generateDirectStoreInvoices por esta
exports.generateDirectStoreInvoices = onSchedule({
  schedule: "0 9 2 * *",
  timeZone: "America/Sao_Paulo",
  secrets: ["ASAAS_APIKEY"],
  ...heavyRuntimeOptions
}, async (event) => {
  logger.info("Iniciando rotina de geração de faturas para LOJAS DIRETAS...");
  
  let asaasApi;
  try {
    asaasApi = getAsaasApi();
  } catch(error) {
    logger.error("!!! FALHA AO INICIALIZAR A API DO ASAAS !!!", error);
    return null;
  }
  
  const storesRef = db.collection('lojas');

  try {
    const directStoresQuery = storesRef.where('status', '==', 'ativo').where('resellerId', '==', null);
    const storesSnapshot = await directStoresQuery.get();

    if (storesSnapshot.empty) {
      logger.info("Nenhuma loja direta ativa para faturar. Encerrando.");
      return null;
    }

    const processingPromises = storesSnapshot.docs.map(async (storeDoc) => {
      const storeId = storeDoc.id;
      const storeData = storeDoc.data();

      if (!storeData.asaasCustomerId || !storeData.monthlyPrice || !storeData.dueDate) {
        logger.warn(`Loja ${storeData.name} (${storeId}) sem asaasCustomerId, monthlyPrice ou dueDate. Fatura não gerada.`);
        return;
      }

      // ✅ ---- LÓGICA DE DATA CORRIGIDA ----
      const today = new Date();
      // Pega o DIA do vencimento guardado na loja (ex: dia 10)
      const paymentDay = storeData.dueDate.toDate().getDate(); 
      // Cria a nova data de vencimento usando o ANO e MÊS atuais, mas o DIA da loja.
      const newDueDate = new Date(today.getFullYear(), today.getMonth(), paymentDay);
      // ✅ ---- FIM DA CORREÇÃO ----

      const invoiceValue = storeData.monthlyPrice;
      
      const chargePayload = {
        customer: storeData.asaasCustomerId,
        billingType: "PIX", 
        value: invoiceValue,
        dueDate: newDueDate.toISOString().split('T')[0], // Usa a nova data calculada
        description: "InfoCel Sistemas",
      };

      try {
        logger.info(`Tentando criar cobrança para a loja ${storeId} com vencimento em ${newDueDate.toLocaleDateString('pt-BR')}`);
        const asaasResponse = await asaasApi.post("/payments", chargePayload);
        const paymentData = asaasResponse.data;
        logger.info(`Cobrança ${paymentData.id} criada para a loja ${storeId}.`); //
        
        const nextPaymentRef = storeDoc.ref.collection('payments').doc();
        
        await nextPaymentRef.set({
            asaasPaymentId: paymentData.id,
            dueDate: admin.firestore.Timestamp.fromDate(newDueDate),
            status: 'pending',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            value: invoiceValue,
            invoiceUrl: paymentData.invoiceUrl,
            bankSlipUrl: paymentData.bankSlipUrl || null
        });

      } catch (asaasError) {
        logger.error(`!!! ERRO AO CRIAR COBRANÇA NO ASAAS para a loja ${storeId} !!!`);
        if (asaasError.response) {
            logger.error("DETALHES DO ERRO DO ASAAS:", JSON.stringify(asaasError.response.data));
        } else {
            logger.error("ERRO GERAL DO AXIOS:", asaasError.message);
        }
      }
    });

    await Promise.all(processingPromises);
    logger.info("Rotina de geração de faturas para LOJAS DIRETAS concluída."); //
    return null;

  } catch (error) {
    logger.error("Ocorreu um erro GERAL na rotina de faturas de LOJAS DIRETAS:", error);
    return null;
  }
});

// ===================================================================
// FUNÇÕES DE GESTÃO DO CATÁLOGO DIGITAL
// ===================================================================

// ▼▼▼ COLE O NOVO CÓDIGO AQUI ▼▼▼
exports.createProduct = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. VERIFICAÇÃO DE SEGURANÇA
    // Garante que o utilizador está autenticado e é um funcionário com um 'storeId' no seu token.
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Ação não permitida. Você precisa estar autenticado como funcionário de uma loja.');
    }

    const storeId = request.auth.token.storeId;
    const productDataFromClient = request.data;
    const performedByUid = request.auth.uid;

    // 2. VALIDAÇÃO DOS DADOS DE ENTRADA
    // Garante que os campos mínimos e essenciais foram enviados.
    if (!productDataFromClient.name || !productDataFromClient.price) {
        throw new HttpsError('invalid-argument', 'O nome e o preço do produto são obrigatórios.');
    }

    try {
        // 3. LÓGICA PRINCIPAL
        // Prepara o objeto completo que será salvo no banco de dados.
        const newProductData = {
            name: productDataFromClient.name,
            price: Number(productDataFromClient.price), // Garante que o preço seja um número
            description: productDataFromClient.description || "",
            category: productDataFromClient.category || "Geral",
            imageUrl: productDataFromClient.imageUrl || null,
            visibility: productDataFromClient.visibility || "pos_only", // Padrão: Apenas no PDV
            isActive: true, // Padrão: O produto já nasce ativo
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            createdBy: performedByUid, // Guarda quem criou o produto
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedBy: performedByUid, // Guarda quem atualizou pela última vez
        };

        // Define a referência para a subcoleção 'products' da loja correta e adiciona o novo documento.
        const productRef = await db.collection('lojas').doc(storeId).collection('products').add(newProductData);

        logger.info(`Produto ${productRef.id} criado com sucesso na loja ${storeId} por ${performedByUid}.`);
        
        // 4. RESPOSTA DE SUCESSO
        return { success: true, message: 'Produto criado com sucesso!', productId: productRef.id };

    } catch (error) {
        logger.error(`Erro ao criar produto na loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro interno ao tentar criar o produto.');
    }
});

// ===================================================================
// FUNÇÕES DE GESTÃO DO CATÁLOGO DIGITAL (CONTINUAÇÃO)
// ===================================================================

// ▼▼▼ ADICIONE AS DUAS NOVAS FUNÇÕES ABAIXO ▼▼▼

/**
 * ATUALIZA os dados de um produto existente no catálogo de uma loja.
 */
exports.updateProduct = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. VERIFICAÇÃO DE SEGURANÇA
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Ação não permitida.');
    }

    const storeId = request.auth.token.storeId;
    const performedByUid = request.auth.uid;
    const { productId, data } = request.data;

    // 2. VALIDAÇÃO DOS DADOS DE ENTRADA
    if (!productId || !data) {
        throw new HttpsError('invalid-argument', 'O ID do produto e os dados para atualização são obrigatórios.');
    }

    try {
        // 3. LÓGICA PRINCIPAL
        const productRef = db.collection('lojas').doc(storeId).collection('products').doc(productId);

        const updateData = {
            ...data, // Espalha os novos dados recebidos
            updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            updatedBy: performedByUid,
        };
        
        // Garante que o preço, se enviado, seja um número
        if (updateData.price) {
            updateData.price = Number(updateData.price);
        }

        await productRef.update(updateData);

        logger.info(`Produto ${productId} da loja ${storeId} foi atualizado por ${performedByUid}.`);

        // 4. RESPOSTA DE SUCESSO
        return { success: true, message: 'Produto atualizado com sucesso!' };

    } catch (error) {
        logger.error(`Erro ao atualizar produto ${productId} na loja ${storeId}:`, error);
        if (error.code === 'not-found') {
            throw new HttpsError('not-found', 'O produto que você está a tentar editar não foi encontrado.');
        }
        throw new HttpsError('internal', 'Ocorreu um erro interno ao tentar atualizar o produto.');
    }
});


/**
 * APAGA um produto do catálogo de uma loja.
 * Também tenta apagar a imagem associada do Firebase Storage.
 */
exports.deleteProduct = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. VERIFICAÇÃO DE SEGURANÇA
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Ação não permitida.');
    }

    const storeId = request.auth.token.storeId;
    const performedByUid = request.auth.uid;
    const { productId } = request.data;

    // 2. VALIDAÇÃO DOS DADOS DE ENTRADA
    if (!productId) {
        throw new HttpsError('invalid-argument', 'O ID do produto é obrigatório.');
    }

    try {
        // 3. LÓGICA PRINCIPAL
        const productRef = db.collection('lojas').doc(storeId).collection('products').doc(productId);
        
        // Bónus: Tenta apagar a imagem do Storage antes de apagar o registo
        const productDoc = await productRef.get();
        if (productDoc.exists && productDoc.data().imageUrl) {
            try {
                const imageUrl = productDoc.data().imageUrl;
                const bucket = admin.storage().bucket();
                // Extrai o caminho do ficheiro a partir da URL
                const filePath = new URL(imageUrl).pathname.split('/o/')[1].split('?')[0];
                await bucket.file(decodeURIComponent(filePath)).delete();
                logger.info(`Imagem associada ao produto ${productId} foi apagada do Storage.`);
            } catch (storageError) {
                logger.warn(`Aviso: Falha ao apagar a imagem do produto ${productId} do Storage. O ficheiro pode não existir ou a URL estar incorreta. Erro:`, storageError.message);
            }
        }
        
        await productRef.delete();

        logger.info(`Produto ${productId} da loja ${storeId} foi apagado por ${performedByUid}.`);

        // 4. RESPOSTA DE SUCESSO
        return { success: true, message: 'Produto apagado com sucesso!' };

    } catch (error) {
        logger.error(`Erro ao apagar produto ${productId} na loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro interno ao tentar apagar o produto.');
    }
});

// functions/index.js - Adicione esta nova função

/**
 * Atualiza o status de um pedido feito pelo catálogo online.
 * Apenas funcionários da loja podem executar esta ação.
 */
exports.updateCatalogOrderStatus = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // 1. Verificação de Segurança
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Ação não permitida. Você precisa estar autenticado como funcionário.');
    }

    const storeId = request.auth.token.storeId;
    const { orderId, newStatus } = request.data;

    // 2. Validação dos Dados
    if (!orderId || !newStatus) {
        throw new HttpsError('invalid-argument', 'O ID do pedido e o novo status são obrigatórios.');
    }
    
    const allowedStatus = ['confirmed', 'cancelled', 'completed'];
    if (!allowedStatus.includes(newStatus)) {
        throw new HttpsError('invalid-argument', 'Status inválido.');
    }

    try {
        // 3. Lógica Principal
        const orderRef = db.collection('lojas').doc(storeId).collection('catalogOrders').doc(orderId);
        
        await orderRef.update({
            status: newStatus
        });

        logger.info(`Status do pedido ${orderId} da loja ${storeId} atualizado para '${newStatus}'.`);
        
        // 4. Resposta de Sucesso
        return { success: true, message: 'Status do pedido atualizado com sucesso!' };

    } catch (error) {
        logger.error(`Erro ao atualizar status do pedido ${orderId} na loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro interno ao tentar atualizar o pedido.');
    }
});

// functions/index.js - ADICIONE ESTA NOVA FUNÇÃO AO FINAL DO ARQUIVO

/**
 * Marca um pedido do catálogo como 'finalizado', geralmente após a venda ser concluída no PDV.
 * Apenas funcionários da loja podem executar esta ação.
 */
exports.completeCatalogOrder = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    // Verificação de Segurança
    if (!request.auth || !request.auth.token.storeId) {
        throw new HttpsError('unauthenticated', 'Ação não permitida. Você precisa estar autenticado como funcionário.');
    }

    const storeId = request.auth.token.storeId;
    const { orderId } = request.data;

    // Validação dos Dados
    if (!orderId) {
        throw new HttpsError('invalid-argument', 'O ID do pedido original é obrigatório.');
    }

    try {
        // Lógica Principal: Atualiza o status do pedido para 'completed'
        const orderRef = db.collection('lojas').doc(storeId).collection('catalogOrders').doc(orderId);
        
        await orderRef.update({
            status: 'completed'
        });

        logger.info(`Pedido ${orderId} da loja ${storeId} foi finalizado com sucesso após venda no PDV.`);
        
        return { success: true, message: 'Pedido original finalizado.' };

    } catch (error) {
        logger.error(`Erro ao tentar finalizar o pedido do catálogo ${orderId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro interno ao finalizar o pedido original.');
    }
});

// functions/index.js - Adicione esta nova função

const { onDocumentWritten } = require("firebase-functions/v2/firestore");

exports.syncPublicStoreInfo = onDocumentWritten("lojas/{storeId}", (event) => {
    const storeId = event.params.storeId;
    const publicInfoRef = db.collection('publicStoreInfo').doc(storeId);

    if (!event.data.after.exists) {
        logger.info(`Loja ${storeId} excluída. Removendo dados de publicStoreInfo.`);
        return publicInfoRef.delete();
    }

    const storeData = event.data.after.data();
    
    const publicData = {
        name: storeData.name || null,
        logoUrl: storeData.logoUrl || null,
        subdomainSlug: storeData.subdomainSlug || null,
        logradouro: storeData.logradouro || null,
        numero: storeData.numero || null,
        bairro: storeData.bairro || null,
        cidade: storeData.cidade || null,
        // ESTA É A LINHA CORRETA E MAIS IMPORTANTE
        storePhone: storeData.storePhone || null, 
    };

    logger.info(`Sincronizando dados públicos para a loja ${storeId}.`);
    return publicInfoRef.set(publicData, { merge: true });
});
/**
 * Busca um cliente em uma loja específica pelo número de telefone.
 * Esta função pode ser chamada por usuários não autenticados.
 */
exports.findCustomerByPhone = onCall({ ...defaultRuntimeOptions, cors: true }, async (request) => {
    const { storeId, phone } = request.data;

    if (!storeId || !phone) {
        throw new HttpsError('invalid-argument', 'O ID da loja e o telefone são obrigatórios.');
    }

    const formattedPhone = phone.replace(/\D/g, '');

    try {
        const customersRef = db.collection('lojas').doc(storeId).collection('clientes');
        const q = customersRef.where("phone", "==", formattedPhone).limit(1);
        const querySnapshot = await q.get();

        if (querySnapshot.empty) {
            return { found: false };
        }

        const customerDoc = querySnapshot.docs[0];
        const customerData = customerDoc.data();

        if (customerData.authUid) {
            return { found: true, alreadyRegistered: true };
        }

        return {
            found: true,
            alreadyRegistered: false,
            name: customerData.name || '',
            email: customerData.email || ''
        };

    } catch (error) {
        logger.error(`Erro ao buscar cliente pelo telefone ${formattedPhone} na loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro ao buscar as informações.');
    }
});


// functions/index.js - SUBSTITUA a função registerCustomer por esta

exports.registerCustomer = onCall({ ...defaultRuntimeOptions, cors: true }, async (request) => {
    const { storeId, email, password, name, phone } = request.data;

    if (!storeId || !email || !password || !name || !phone) {
        throw new HttpsError('invalid-argument', 'Dados incompletos são obrigatórios.');
    }
    const formattedPhone = phone.replace(/\D/g, '');

    let userRecord;
    try {
        const customersRef = db.collection('lojas').doc(storeId).collection('clientes');
        const q = customersRef.where("phone", "==", formattedPhone).limit(1);
        const existingCustomerSnap = await q.get();

        userRecord = await admin.auth().createUser({
            email, password, displayName: name,
            phoneNumber: `+55${formattedPhone}`
        });
        
        await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'customer', storeId: storeId });

        const batch = db.batch();

        if (!existingCustomerSnap.empty) {
            const customerDocRef = existingCustomerSnap.docs[0].ref;
            batch.update(customerDocRef, { authUid: userRecord.uid, email: email });
            logger.info(`Cliente existente ${customerDocRef.id} atualizado com authUid ${userRecord.uid}.`);
        } else {
            const newCustomerRef = customersRef.doc(userRecord.uid);
            batch.set(newCustomerRef, {
                name, email, phone: formattedPhone, authUid: userRecord.uid,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            });
            logger.info(`Novo cliente ${userRecord.uid} criado no Firestore.`);
        }
        
        await batch.commit();

        return { success: true, message: 'Cadastro realizado com sucesso!', uid: userRecord.uid };

    } catch (error) {
        logger.error(`Erro ao registrar cliente para a loja ${storeId}:`, error);

        // Se o usuário foi criado no Auth mas algo falhou depois, apaga o usuário (rollback)
        if (userRecord) {
            await admin.auth().deleteUser(userRecord.uid).catch(e => logger.error("Rollback do usuário do Auth falhou", e));
        }

        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Este email já está em uso por outra conta.');
        }
        // Adiciona um tratamento para senhas fracas
        if (error.code === 'auth/weak-password') {
            throw new HttpsError('invalid-argument', 'A senha é muito fraca. Use pelo menos 6 caracteres.');
        }
        throw new HttpsError('internal', 'Ocorreu um erro ao realizar o cadastro. Tente novamente.');
    }
});

// functions/index.js - FUNÇÃO COMPLETA E FINAL

/**
 * Permite que um cliente logado atualize os seus próprios dados cadastrais.
 * A função valida os campos e garante que o telefone seja salvo sem máscara.
 */
exports.updateCustomerProfile = onCall({ ...defaultRuntimeOptions, cors: true }, async (request) => {
    // 1. Segurança: Garante que o usuário é um cliente autenticado.
    if (!request.auth || request.auth.token.role !== 'customer') {
        throw new HttpsError('unauthenticated', 'Acesso negado. Você precisa estar logado como cliente.');
    }

    const uid = request.auth.uid;
    const storeId = request.auth.token.storeId;
    const dataToUpdate = request.data;

    // Valida se os dados necessários foram enviados na requisição.
    if (!storeId || !dataToUpdate) {
        throw new HttpsError('invalid-argument', 'Faltam dados para a atualização.');
    }

    try {
        // Procura o documento do cliente na subcoleção correta usando o authUid.
        const clientesRef = db.collection('lojas').doc(storeId).collection('clientes');
        const q = clientesRef.where("authUid", "==", uid).limit(1);
        const querySnapshot = await q.get();

        if (querySnapshot.empty) {
            throw new HttpsError('not-found', 'Não foi possível encontrar o seu cadastro de cliente para atualizar.');
        }
        const customerDocRef = querySnapshot.docs[0].ref;

        // 2. Segurança: Define uma "lista branca" de campos que o cliente PODE atualizar.
        // Isso impede que ele modifique campos críticos como authUid, createdAt, etc.
        const allowedFields = ['name', 'phone', 'cpf', 'cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade', 'estado'];
        const finalUpdateData = {};

        Object.keys(dataToUpdate).forEach(key => {
            if (allowedFields.includes(key)) {
                // 3. Limpeza de Dados: Garante que o telefone seja salvo apenas com números.
                if (key === 'phone') {
                    finalUpdateData[key] = String(dataToUpdate[key]).replace(/\D/g, '');
                } else {
                    finalUpdateData[key] = dataToUpdate[key];
                }
            }
        });

        // Adiciona um campo para registrar a data da última atualização.
        finalUpdateData.updatedAt = admin.firestore.FieldValue.serverTimestamp();

        // Executa a atualização no Firestore.
        await customerDocRef.update(finalUpdateData);

        logger.info(`Cliente ${uid} da loja ${storeId} atualizou o seu perfil.`);
        return { success: true, message: 'Seus dados foram atualizados com sucesso!' };

    } catch (error) {
        logger.error(`Erro ao atualizar perfil do cliente ${uid}:`, error);
        if (error instanceof HttpsError) throw error; // Repassa erros HttpsError para o cliente.
        throw new HttpsError('internal', 'Ocorreu um erro ao tentar atualizar seus dados.');
    }
});
// functions/index.js - SUBSTITUA A FUNÇÃO ANTIGA POR ESTA

exports.getCustomerOrders = onCall({ ...defaultRuntimeOptions, cors: true }, async (request) => {
    // Segurança: Garante que o usuário é um cliente autenticado.
    if (!request.auth || request.auth.token.role !== 'customer') {
        throw new HttpsError('unauthenticated', 'Acesso negado.');
    }

    const uid = request.auth.uid;
    const storeId = request.auth.token.storeId;

    if (!storeId) {
        throw new HttpsError('failed-precondition', 'ID da loja não encontrado no token do usuário.');
    }

    try {
        // ▼▼▼ SINTAXE CORRIGIDA AQUI ▼▼▼
        const ordersRef = db.collection('lojas').doc(storeId).collection('catalogOrders');
        const q = ordersRef.where("customerId", "==", uid).orderBy("createdAt", "desc");
        
        const querySnapshot = await q.get();
        // ▲▲▲ FIM DA CORREÇÃO ▲▲▲
        
        const orders = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        return orders;

    } catch (error) {
        logger.error(`Erro ao buscar pedidos para o cliente ${uid} na loja ${storeId}:`, error);
        throw new HttpsError('internal', 'Ocorreu um erro ao carregar seus pedidos.');
    }
});
exports.setEmployeeStoreClaim = onCall({ cpu: 0.5, memory: "256MiB" }, async (request) => {
    if (!(await isSuperAdmin(request.auth))) { 
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { employeeEmail, storeId } = request.data;
    if (!employeeEmail || !storeId) {
        throw new HttpsError('invalid-argument', 'Email do funcionário e ID da loja são obrigatórios.');
    }

    try {
        const user = await admin.auth().getUserByEmail(employeeEmail);
        const currentClaims = user.customClaims || {};
        await admin.auth().setCustomUserClaims(user.uid, {
            ...currentClaims,
            storeId: storeId,
        });
        return { success: true, message: `Permissão de loja atribuída com sucesso a ${employeeEmail}!` };
    } catch (error) {
        logger.error("Erro ao atribuir claim de loja a funcionário:", error);
        if (error.code === 'auth/user-not-found') {
            throw new HttpsError('not-found', `Usuário com o email ${employeeEmail} não encontrado.`);
        }
        throw new HttpsError('internal', 'Ocorreu um erro ao definir a permissão.');
    }
});

exports.createDefaultRolesForNewStore = onDocumentCreated("lojas/{storeId}", async (event) => {
    const storeId = event.params.storeId;
    
    logger.info(`Nova loja criada com ID: ${storeId}. A criar roles padrão...`);

    const rolesCollectionRef = db.collection("lojas").doc(storeId).collection("roles");

    // Definição das permissões para o Administrador (todas ativas)
    const adminPermissions = {
      name: "Administrador",
      canViewDashboard: true, canAccessOS: true, canAccessEstoque: true,
      canAccessPDV: true, canAccessCompras: true, canViewReportInventario: true,
      canViewReportVendas: true, canViewReportOS: true, canViewReportCaixa: true,
      canRegisterClientes: true, canRegisterFuncionarios: true,
      canRegisterFormasPagamento: true, canRegisterFornecedores: true,
      canAccessWhatsAppConfig: true, canManagePermissions: true,
    };

    // Definição das permissões para o Funcionário (mais restritas)
    const employeePermissions = {
      name: "Funcionário",
      canViewDashboard: true, canAccessOS: true, canAccessEstoque: false,
      canAccessPDV: true, canAccessCompras: false, canViewReportInventario: false,
      canViewReportVendas: false, canViewReportOS: false, canViewReportCaixa: false,
      canRegisterClientes: true, canRegisterFuncionarios: false,
      canRegisterFormasPagamento: false, canRegisterFornecedores: false,
      canAccessWhatsAppConfig: false, canManagePermissions: false,
    };

    try {
      await rolesCollectionRef.doc("admin").set(adminPermissions);
      await rolesCollectionRef.doc("employee").set(employeePermissions);
      logger.info(`Roles 'admin' e 'employee' criadas com sucesso para a loja ${storeId}.`);
      return null;
    } catch (error) {
      logger.error(`Erro ao criar roles para a loja ${storeId}:`, error);
      return null;
    }
});
/* functions/index.js - VERSÃO CORRIGIDA DA createStoreBySuperAdmin */

exports.createStoreBySuperAdmin = onCall({ cors: true }, async (request) => {
     logger.info("--- DEBUG: Executando a função ANTIGA E PROVAVELMENTE INCORRETA: createStoreBySuperAdmin ---"); // <-- ADICIONE ESTA LINHA
    // 1. Verificação de segurança (Super Admin)
    if (request.auth.token.role !== 'superadmin') {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    const { storeId, name, email, password, plan, price, catalogModule, ...otherData } = request.data;

    // 2. Validação dos dados essenciais
    if (!name || !email || !plan) {
        throw new HttpsError('invalid-argument', 'Nome, email e plano são obrigatórios.');
    }

    try {
        if (storeId) {
            // --- LÓGICA DE ATUALIZAÇÃO (EDITAR LOJA) ---
            logger.info(`Iniciando atualização para a loja: ${storeId}`);
            const storeRef = db.collection('lojas').doc(storeId);
            const storeDoc = await storeRef.get();

            if (!storeDoc.exists) {
    throw new HttpsError('not-found', 'A loja que você está a tentar editar não foi encontrada.');
}

            // Prepara os dados para atualização
            const updateData = {
                ...otherData,
                name,
                plan,
                price,
                catalogModule,
                updatedAt: admin.firestore.FieldValue.serverTimestamp(),
            };
            
            // ▼▼▼ LINHA CRÍTICA ADICIONADA AQUI ▼▼▼
            // Converte a string de data para Timestamp do Firestore antes de salvar
            if (updateData.dueDate) {
                updateData.dueDate = admin.firestore.Timestamp.fromDate(new Date(updateData.dueDate));
            }
            // ▲▲▲ FIM DA CORREÇÃO ▲▲▲

            await storeRef.update(updateData);

            if (password) {
                const adminUid = storeDoc.data().adminUid;
                if (adminUid) {
                    await admin.auth().updateUser(adminUid, { password });
                }
            }

            logger.info(`Loja ${storeId} atualizada com sucesso.`);
            return { success: true, message: 'Loja atualizada com sucesso!' };

        } else {
            // --- LÓGICA DE CRIAÇÃO (NOVA LOJA) ---
            // A lógica de criação já estava a usar a data corretamente, mas padronizei
            if (!password) {
                throw new HttpsError('invalid-argument', 'A senha é obrigatória para criar uma nova loja.');
            }

            const userRecord = await admin.auth().createUser({ email, password, displayName: name });
            await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'admin' });

            const storeRef = db.collection('lojas').doc();
            
            const createData = {
                ...otherData,
                name,
                email,
                adminUid: userRecord.uid,
                plan,
                price,
                catalogModule,
                status: 'ativo',
                resellerId: otherData.resellerId || null,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
            };

            // Garante que a data seja convertida também na criação
            if (createData.dueDate) {
                createData.dueDate = admin.firestore.Timestamp.fromDate(new Date(createData.dueDate));
            }
            
            await storeRef.set(createData);

            const employeeRef = storeRef.collection('funcionarios').doc(userRecord.uid);
            await employeeRef.set({ name, email, roleId: 'admin' });

            await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'admin', storeId: storeRef.id });

            return { success: true, storeId: storeRef.id };
        }
    } catch (error) {
        logger.error("Erro em createStoreBySuperAdmin:", error);
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao processar a loja.');
    }
});
// functions/index.js - SUBSTITUA A SUA FUNÇÃO 'createDemoStore' POR ESTA

exports.createDemoStore = onCall({ cors: true }, async (request) => {
    // Endereço de email do Super Admin para receber a notificação
    const SUPER_ADMIN_EMAIL = "seu-email-superadmin@gmail.com"; // <-- MUDE PARA O SEU EMAIL!

    const { 
        name, email, password, responsibleName, responsiblePhone, 
        storePhone, cpfCnpj, cep, logradouro, numero, complemento, 
        bairro, cidade, estado, logoUrl, wantsWelcomeMessage
    } = request.data;

    if (!name || !responsibleName || !email || !password) {
        throw new HttpsError('invalid-argument', 'Todos os campos são obrigatórios.');
    }

    try {
        const userRecord = await admin.auth().createUser({ email, password, displayName: responsibleName });
        await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'admin' });
        const storeRef = db.collection('lojas').doc();
        
        const batch = db.batch();
        batch.set(storeRef, {
            name, email, adminUid: userRecord.uid, responsibleName, responsiblePhone, 
            storePhone, cpfCnpj, cep, logradouro, numero, complemento, 
            bairro, cidade, estado, logoUrl: logoUrl || null,
            plan: 'Demonstração', price: 0, catalogModule: true,
            status: 'demo', createdAt: admin.firestore.FieldValue.serverTimestamp(),
            resellerId: null,
            hasSeenWelcomeModal: false, // <-- MARCADOR ADICIONADO AQUI
            limits: { inventoryItems: 20, serviceOrders: 10, sales: 25 },
            usage: { inventoryItems: 0, serviceOrders: 0, sales: 0 }
        });

        const employeeRef = storeRef.collection('funcionarios').doc(userRecord.uid);
        batch.set(employeeRef, { name: responsibleName, email: email, roleId: 'admin' });

        const rolesCollectionRef = storeRef.collection("roles");
        // ... (lógica de permissões admin e employee permanece a mesma)
        const adminPermissions = { name: "Administrador", canViewDashboard: true, canAccessOS: true, canAccessEstoque: true, canAccessPDV: true, canAccessCompras: true, canViewReportInventario: true, canViewReportVendas: true, canViewReportOS: true, canViewReportCaixa: true, canRegisterClientes: true, canRegisterFuncionarios: true, canRegisterFormasPagamento: true, canRegisterFornecedores: true, canAccessWhatsAppConfig: true, canManagePermissions: true };
        const employeePermissions = { name: "Funcionário", canViewDashboard: true, canAccessOS: true, canAccessEstoque: false, canAccessPDV: true, canAccessCompras: false, canViewReportInventario: false, canViewReportVendas: false, canViewReportOS: false, canViewReportCaixa: false, canRegisterClientes: true, canRegisterFuncionarios: false, canRegisterFormasPagamento: false, canRegisterFornecedores: false, canAccessWhatsAppConfig: false, canManagePermissions: false };
        batch.set(rolesCollectionRef.doc("admin"), adminPermissions);
        batch.set(rolesCollectionRef.doc("employee"), employeePermissions);

        // Dispara o email de boas-vindas para o cliente
        const welcomeEmailRef = db.collection('mail').doc();
        batch.set(welcomeEmailRef, {
            to: [email],
            message: {
                subject: `Bem-vindo(a) à ${name}!`,
                html: `<h1>Olá, ${responsibleName}!</h1><p>Sua loja de demonstração <strong>${name}</strong> foi criada com sucesso!</p><p>Explore o sistema e, se tiver qualquer dúvida, nosso suporte está à disposição.</p><p>Atenciosamente,<br>Equipe InfoCel</p>`,
            },
        });

        // Dispara o email de notificação para o Super Admin
        const adminNotificationEmailRef = db.collection('mail').doc();
        batch.set(adminNotificationEmailRef, {
            to: [SUPER_ADMIN_EMAIL],
            message: {
                subject: `[Alerta] Nova Loja Demo Criada: ${name}`,
                html: `<h1>Nova Loja de Demonstração</h1><p>Uma nova loja foi criada no modo de demonstração:</p><ul><li><strong>Nome da Loja:</strong> ${name}</li><li><strong>Responsável:</strong> ${responsibleName}</li><li><strong>Email:</strong> ${email}</li></ul><p>Acesse o painel para mais detalhes.</p>`,
            },
        });

        await batch.commit();
        await admin.auth().setCustomUserClaims(userRecord.uid, { role: 'admin', storeId: storeRef.id });

        return { success: true, message: 'Loja de demonstração criada com sucesso!' };

    } catch (error) {
        logger.error("Erro ao criar loja demo:", error);
        if (error.code === 'auth/email-already-exists') { throw new HttpsError('already-exists', 'Este email já está em uso.'); }
        throw new HttpsError('internal', 'Ocorreu um erro ao criar a sua loja.');
    }
});

/**
 * Gatilho que incrementa os contadores de uso sempre que um novo item, OS ou venda é criado.
 */
exports.incrementUsageCounter = onDocumentCreated("lojas/{storeId}/{collection}/{docId}", async (event) => {
    const storeId = event.params.storeId;
    const collectionName = event.params.collection;

    // Mapeia o nome da coleção para o campo de contagem
    const collectionToUsageField = {
        'inventory': 'inventoryItems',
        'ordensDeServico': 'serviceOrders',
        'sales': 'sales'
    };

    const usageField = collectionToUsageField[collectionName];

    // Se o documento criado não for de uma coleção que contamos, ignora.
    if (!usageField) {
        return null;
    }
    
    try {
        const storeRef = db.collection('lojas').doc(storeId);
        
        // Incrementa o campo de uso específico (ex: 'usage.sales') em 1
        await storeRef.update({
            [`usage.${usageField}`]: admin.firestore.FieldValue.increment(1)
        });

        logger.info(`Contador '${usageField}' incrementado para a loja ${storeId}.`);
        return null;

    } catch (error) {
        logger.error(`Erro ao incrementar contador para a loja ${storeId}:`, error);
        return null;
    }
});
// functions/index.js - ADICIONE ESTA NOVA FUNÇÃO

exports.getDemoStoresStatus = onCall({ ...defaultRuntimeOptions, ...corsOptions }, async (request) => {
    if (!isSuperAdmin(request.auth)) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem aceder a esta funcionalidade.');
    }

    try {
        const storesSnap = await db.collection('lojas').where('status', '==', 'demo').orderBy('createdAt', 'desc').get();
        
        const demoStores = storesSnap.docs.map(doc => {
            const store = doc.data();
            const limits = store.limits || {};
            const usage = store.usage || {};

            const isLimitReached = (usage.inventoryItems >= limits.inventoryItems) ||
                                   (usage.serviceOrders >= limits.serviceOrders) ||
                                   (usage.sales >= limits.sales);

            return {
                id: doc.id,
                name: store.name,
                createdAt: store.createdAt,
                isLimitReached: isLimitReached
            };
        });

        return demoStores;

    } catch (error) {
        logger.error("Erro em getDemoStoresStatus:", error);
        throw new HttpsError('internal', 'Ocorreu um erro ao obter a lista de lojas demo.');
    }
});
exports.manageStoreSubscription = onCall(async (request) => {
    // 1. Validar se o usuário é um Super Admin
    // Na v2, o contexto de autenticação está em 'request.auth'
    if (!request.auth || !request.auth.token.superAdmin) {
        throw new HttpsError('permission-denied', 'Apenas Super Admins podem executar esta ação.');
    }

    // Na v2, os dados da requisição estão em 'request.data'
    const { storeId, newPlanId, newPlanName, newPlanValue } = request.data;
     if (!storeId || !newPlanId || !newPlanName || typeof newPlanValue !== 'number') {
        throw new HttpsError('invalid-argument', 'Dados incompletos. É necessário: storeId, newPlanId, newPlanName e newPlanValue (numérico).');
    }


    const db = admin.firestore();
    const storeRef = db.collection('lojas').doc(storeId);

    try {
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists) {
            throw new HttpsError('not-found', 'Loja não encontrada.');
        }
        const storeData = storeDoc.data();

        let asaasCustomerId = storeData.asaasCustomerId;
        const updateData = {}; // Objeto para agrupar as atualizações do Firestore

        // 2. Verificar se o cliente já existe no Asaas
        if (!asaasCustomerId) {
            console.log(`Criando cliente Asaas para a loja ${storeId}`);
            const newCustomer = await createAsaasCustomer(storeData);
            asaasCustomerId = newCustomer.id;
            updateData.asaasCustomerId = asaasCustomerId;
        }

        const existingSubscriptionId = storeData.asaasSubscriptionId;

        // 3. Verificar se é uma NOVA ASSINATURA ou um UPGRADE
        if (!existingSubscriptionId) {
            // É uma transição de DEMO para PAGO (CRIAR NOVA ASSINATURA)
            console.log(`Criando nova assinatura Asaas para a loja ${storeId}`);
            const newSubscription = await createAsaasSubscription({
                customerId: asaasCustomerId,
                value: newPlanValue,
                planName: newPlanName
            });
            updateData.asaasSubscriptionId = newSubscription.id;

        } else {
            // É um UPGRADE/DOWNGRADE de um plano já existente (ATUALIZAR ASSINATURA)
             console.log(`Atualizando a assinatura ${existingSubscriptionId} da loja ${storeId}`);
            await updateAsaasSubscriptionValue(existingSubscriptionId, newPlanValue);
        }

        // 4. Prepara e executa a atualização no Firestore
        Object.assign(updateData, {
            status: 'ativo',
            plan: newPlanId,
            planDetails: { // É uma boa prática guardar os detalhes do plano
                name: newPlanName,
                value: newPlanValue,
            },
            // Remove o campo 'blockedAt' do documento, se ele existir
            blockedAt: admin.firestore.FieldValue.delete(),
        });
        
        await storeRef.update(updateData);
        
        console.log(`Assinatura da loja ${storeId} gerenciada com sucesso.`);
        return { success: true, message: `Assinatura da loja ${storeId} gerenciada com sucesso.` };

    } catch (error) {
        // Se o erro já for do tipo HttpsError, apenas o relança.
        if (error instanceof HttpsError) {
            throw error;
        }
        // Para outros tipos de erro, loga e lança um erro genérico.
        console.error("Erro inesperado em manageStoreSubscription:", error);
        throw new HttpsError("internal", "Ocorreu um erro interno ao processar a solicitação.");
    }
});
exports.checkDemoLimitOnOSCreation = onDocumentCreated("lojas/{storeId}/ordensDeServico/{osId}", async (event) => {
    const storeId = event.params.storeId;
    const db = admin.firestore();
    const storeRef = db.collection("lojas").doc(storeId);

    // Limite de Ordens de Serviço para o plano Demo
    const DEMO_OS_LIMIT = 5; // Defina o limite aqui

    try {
        const storeDoc = await storeRef.get();
        if (!storeDoc.exists) {
            console.log(`Loja ${storeId} não encontrada.`);
            return null;
        }

        const storeData = storeDoc.data();

        // A função só continua se a loja estiver no plano 'demo'
        if (storeData.status !== 'demo') {
            console.log(`Loja ${storeId} não está no plano demo. Nenhuma ação necessária.`);
            return null;
        }

        // Conta o número total de OSs para essa loja
        const osCollectionRef = storeRef.collection("ordensDeServico");
        const osSnapshot = await osCollectionRef.count().get();
        const currentOSCount = osSnapshot.data().count;

        console.log(`Loja ${storeId} (demo) tem ${currentOSCount} OSs. Limite é ${DEMO_OS_LIMIT}.`);

        // Verifica se o limite foi atingido ou ultrapassado
        if (currentOSCount >= DEMO_OS_LIMIT) {
            console.log(`Limite do plano demo atingido para a loja ${storeId}. Atualizando status...`);

            // Atualiza o documento da loja
            await storeRef.update({
                status: 'bloqueado',
                // Adiciona um novo campo com a data e hora exatas do bloqueio
                blockedAt: admin.firestore.FieldValue.serverTimestamp()
            });

            console.log(`Loja ${storeId} foi bloqueada com sucesso.`);
        }
        
        return null;

    } catch (error) {
        console.error(`Erro ao verificar limite para a loja ${storeId}:`, error);
        return null;
    }
});