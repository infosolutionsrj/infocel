/* functions/index.js - Versão Completa e Otimizada */
const admin = require("firebase-admin");
const { logger } = require("firebase-functions");
const { onCall, onRequest, HttpsError } = require("firebase-functions/v2/https");
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineString } = require("firebase-functions/params");
const axios = require("axios");

admin.initializeApp();
const db = admin.firestore();

// ---------- Parâmetros / Segredos (configure no Firebase) ----------
const ASAAS_APIKEY = defineString("ASAAS_APIKEY");
const ASAAS_WEBHOOKTOKEN = defineString("ASAAS_WEBHOOKTOKEN");
const BAILEYS_SERVER_URL = defineString("BAILEYS_SERVER_URL");
const BAILEYS_APIKEY = defineString("BAILEYS_APIKEY");

// ---------- Opções Padrão de Otimização ----------
const defaultRuntimeOptions = { cpu: 0.5, memory: "256MiB" };
const heavyRuntimeOptions = { cpu: 1, memory: "512MiB" };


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

// ===================================================================
// FUNÇÕES DE GESTÃO - REVENDEDORES
// ===================================================================

exports.createReseller = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied', 'Ação não permitida.');
  const { name, email, password, phone, cpfCnpj, maxStores, pricePerStore, dueDate } = request.data;
  if (!name || !email || !password || !maxStores || !pricePerStore || !dueDate) {
    throw new HttpsError('invalid-argument', 'Dados incompletos.');
  }
  let newUser;
  try {
    const asaasApi = getAsaasApi();
    newUser = await admin.auth().createUser({ email, password, displayName: name });
    const asaasCustomerPayload = {
      name,
      email,
      cpfCnpj: cpfCnpj ? cpfCnpj.replace(/\D/g, '') : undefined,
      mobilePhone: phone ? phone.replace(/\D/g, '') : undefined
    };
    const asaasCustomer = await asaasApi.post("/customers", asaasCustomerPayload);
    const asaasCustomerId = asaasCustomer.data.id;
    const resellerData = {
      name, email, phone, cpfCnpj, status: 'ativo',
      maxStores: parseInt(maxStores, 10),
      pricePerStore: parseFloat(pricePerStore),
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      asaasCustomerId,
      paymentStatus: "PENDING",
      dueDate: admin.firestore.Timestamp.fromDate(new Date(dueDate))
    };
    await db.collection('resellers').doc(newUser.uid).set(resellerData);
    await admin.auth().setCustomUserClaims(newUser.uid, { resellerId: newUser.uid, role: 'reseller' });
    return { success: true, message: 'Revendedor criado com sucesso!' };
  } catch (error) {
    logger.error("Erro createReseller:", error.response?.data || error.message || error);
    if (newUser) {
      try { await admin.auth().deleteUser(newUser.uid); } catch (e) { logger.error("Rollback de usuário falhou", e); }
    }
    throw new HttpsError('internal', 'Erro ao criar revendedor.');
  }
});

exports.updateReseller = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied', 'Ação não permitida.');
  const { resellerId, data } = request.data;
  if (!resellerId || !data) throw new HttpsError('invalid-argument', 'Dados em falta.');
  try {
    const { password, ...updateData } = data;
    if (updateData.dueDate) updateData.dueDate = admin.firestore.Timestamp.fromDate(new Date(updateData.dueDate));
    await db.collection('resellers').doc(resellerId).update(updateData);
    if (password) await admin.auth().updateUser(resellerId, { password });
    return { success: true, message: 'Revendedor atualizado!' };
  } catch (error) {
    logger.error("Erro updateReseller:", error);
    throw new HttpsError('internal', 'Erro interno ao atualizar revendedor.');
  }
});

exports.deleteReseller = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied', 'Ação não permitida.');
  const { resellerId } = request.data;
  if (!resellerId) throw new HttpsError('invalid-argument', 'Id do revendedor é obrigatório.');
  try {
    // TODO: Adicionar lógica para remover assinaturas/cliente no Asaas se necessário
    await db.collection('resellers').doc(resellerId).delete();
    await admin.auth().deleteUser(resellerId).catch(() => {});
    return { success: true, message: 'Revendedor excluído.' };
  } catch (error) {
    logger.error("Erro deleteReseller:", error);
    throw new HttpsError('internal', 'Erro ao deletar revendedor.');
  }
});

exports.updateResellerStatus = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied', 'Ação não permitida.');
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

exports.getResellersList = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied', 'Ação não permitida.');
  try {
    const snap = await db.collection('resellers').get();
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    logger.error("Erro getResellersList:", error);
    throw new HttpsError('internal', 'Erro ao listar revendedores.');
  }
});

exports.getEnrichedResellersList = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Ação não permitida.');
  try {
    const resellersSnap = await db.collection('resellers').get();
    const storesRef = db.collection('lojas');
    const promises = resellersSnap.docs.map(async (doc) => {
      const data = doc.data();
      const countSnap = await storesRef.where('resellerId', '==', doc.id).where('status','==','ativo').count().get();
      const storeCount = countSnap.data().count;
      const mrr = (data.pricePerStore || 0) * storeCount;
      return { id: doc.id, ...data, storeCount, mrr };
    });
    return await Promise.all(promises);
  } catch (error) {
    logger.error("Erro getEnrichedResellersList:", error);
    throw new HttpsError('internal', 'Erro ao buscar revendedores enriquecidos.');
  }
});

exports.generateResellerInvoices = onSchedule({
  schedule: "0 9 1 * *",
  timeZone: "America/Sao_Paulo",
  ...heavyRuntimeOptions
}, async (event) => {
  logger.info("Iniciando geração de faturas para revendedores...");
  try {
    const asaasApi = getAsaasApi();
    const resellersSnap = await db.collection('resellers').where('status','==','ativo').get();
    if (resellersSnap.empty) {
      logger.info("Nenhum revendedor ativo.");
      return null;
    }
    const tasks = resellersSnap.docs.map(async (resellerDoc) => {
      const reseller = resellerDoc.data();
      const storesCountSnap = await db.collection('lojas').where('resellerId','==',resellerDoc.id).where('status','==','ativo').count().get();
      const activeStores = storesCountSnap.data().count;
      if (activeStores === 0) return;
      const value = (reseller.pricePerStore || 0) * activeStores;
      const dueDate = new Date(); dueDate.setDate(dueDate.getDate() + 10);
      const payload = {
        customer: reseller.asaasCustomerId,
        billingType: "BOLETO_PIX",
        value,
        dueDate: dueDate.toISOString().slice(0,10),
        description: "InfoCel Sistemas"
      };
      const resp = await asaasApi.post("/payments", payload);
      await resellerDoc.ref.update({ paymentStatus: "PENDING", dueDate: admin.firestore.Timestamp.fromDate(dueDate) });
      logger.info(`Cobrança criada Asaas id:${resp.data.id} para revendedor ${resellerDoc.id}`);
    });
    await Promise.all(tasks);
    logger.info("Geração completada.");
    return null;
  } catch (error) {
    logger.error("Erro generateResellerInvoices:", error.response?.data || error.message || error);
    return null;
  }
});


// ===================================================================
// FUNÇÕES DE GESTÃO - LOJAS
// ===================================================================

exports.createOrUpdateStore = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
  const { storeId, name, email, password, resellerId, ...storeData } = request.data;
  if (!name || !email) throw new HttpsError('invalid-argument','Nome e email obrigatórios.');
  try {
    if (storeId) {
      const storeRef = db.collection('lojas').doc(storeId);
      await storeRef.update({ name, email, resellerId, ...storeData, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      return { success: true, message: 'Loja atualizada.' };
    } else {
      if (!password) throw new HttpsError('invalid-argument','Senha necessária para criar conta.');
      if (resellerId) {
        const resellerDoc = await db.collection('resellers').doc(resellerId).get();
        if (!resellerDoc.exists) throw new HttpsError('not-found','Revendedor não existe.');
        const resellerData = resellerDoc.data();
        const storesCountSnap = await db.collection('lojas').where('resellerId','==',resellerId).count().get();
        if (storesCountSnap.data().count >= (resellerData.maxStores || 99999)) {
          throw new HttpsError('resource-exhausted','Limite de lojas do revendedor atingido.');
        }
      }
      const userRecord = await admin.auth().createUser({ email, password, displayName: name });
      const newStoreRef = db.collection('lojas').doc();
      await newStoreRef.set({
        name, email, resellerId: resellerId || null, adminUid: userRecord.uid, status: 'ativo',
        createdAt: admin.firestore.FieldValue.serverTimestamp(), ...storeData
      });
      const firstPaymentRef = newStoreRef.collection('payments').doc();
      await firstPaymentRef.set({
        dueDate: admin.firestore.Timestamp.fromDate(new Date(storeData.dueDate || new Date())),
        status: 'pending', createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      const empRef = newStoreRef.collection('funcionarios').doc(userRecord.uid);
      await empRef.set({
        name: storeData.responsibleName || name,
        email, roleId: 'admin', createdAt: admin.firestore.FieldValue.serverTimestamp()
      });
      await admin.auth().setCustomUserClaims(userRecord.uid, { storeId: newStoreRef.id, role: 'admin' });
      return { success: true, message: 'Loja criada com usuário administrador.' };
    }
  } catch (error) {
    logger.error("Erro createOrUpdateStore:", error);
    if (error.code === 'auth/email-already-exists') throw new HttpsError('already-exists','Email já cadastrado.');
    throw new HttpsError('internal','Erro interno ao criar/atualizar loja.');
  }
});

exports.updateStoreStatus = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
  const { storeId, newStatus } = request.data;
  if (!storeId || !['ativo','bloqueado'].includes(newStatus)) throw new HttpsError('invalid-argument','Dados inválidos.');
  try {
    await db.collection('lojas').doc(storeId).update({ status: newStatus });
    return { success: true, message: 'Status atualizado.' };
  } catch (error) {
    logger.error("Erro updateStoreStatus:", error);
    throw new HttpsError('internal','Erro ao atualizar status.');
  }
});

exports.deleteStore = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
  const { storeId } = request.data;
  if (!storeId) throw new HttpsError('invalid-argument','ID loja obrigatório.');
  try {
    const storeRef = db.collection('lojas').doc(storeId);
    const storeDoc = await storeRef.get();
    if (!storeDoc.exists) return { success: true, message: 'Loja não existe.' };
    const storeData = storeDoc.data();
    const employeesSnap = await storeRef.collection('funcionarios').get();
    const uids = employeesSnap.docs.map(d => d.id);
    if (uids.length) {
      const deleteRes = await admin.auth().deleteUsers(uids);
      logger.info(`[deleteStore] auth delete results: ${deleteRes.successCount} success, ${deleteRes.failureCount} failure`);
    }
    if (storeData.logoUrl) {
      try {
        const bucket = admin.storage().bucket();
        const filePath = new URL(storeData.logoUrl).pathname.split('/o/')[1].split('?')[0];
        await bucket.file(decodeURIComponent(filePath)).delete().catch(e=>logger.warn("Erro ao deletar logo", e));
      } catch (err) { logger.error("Erro deletar logo storage", err); }
    }
    await deleteCollection(`lojas/${storeId}/ordensDeServico`);
    await deleteCollection(`lojas/${storeId}/roles`);
    await deleteCollection(`lojas/${storeId}/payments`);
    await deleteCollection(`lojas/${storeId}/funcionarios`);
    await storeRef.delete();
    return { success: true, message: 'Loja e dados excluídos.' };
  } catch (error) {
    logger.error("Erro deleteStore:", error);
    throw new HttpsError('internal','Erro ao excluir loja.');
  }
});

exports.markPaymentAsPaid = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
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

exports.getPaymentAlerts = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
  try {
    const alerts = [];
    const today = new Date(); today.setHours(0,0,0,0);
    const sevenDays = new Date(); sevenDays.setDate(today.getDate()+7);
    const directSnap = await db.collection('lojas').where('resellerId','==',null).where('status','==','ativo').get();
    for (const s of directSnap.docs) {
      const store = s.data();
      if (store.dueDate && store.dueDate.toDate) {
        const due = store.dueDate.toDate();
        const paymentsSnap = await db.collection('lojas').doc(s.id).collection('payments').orderBy('dueDate','desc').limit(1).get();
        if (!paymentsSnap.empty) {
          const last = paymentsSnap.docs[0].data();
          if (last.status === 'pending') {
            if (due < today) alerts.push({ id: s.id, name: store.name, dueDate: due, status: 'Atrasado', type: 'loja' });
            else if (due <= sevenDays) alerts.push({ id: s.id, name: store.name, dueDate: due, status: 'A Vencer', type: 'loja' });
          }
        }
      }
    }
    const resellersSnap = await db.collection('resellers').where('status','==','ativo').get();
    resellersSnap.forEach(doc => {
      const r = doc.data();
      if (r.dueDate && r.dueDate.toDate && r.paymentStatus !== 'CONFIRMED') {
        const due = r.dueDate.toDate();
        if (due < today) alerts.push({ id: doc.id, name: r.name, dueDate: due, status: 'Atrasado', type: 'revendedor' });
        else if (due <= sevenDays) alerts.push({ id: doc.id, name: r.name, dueDate: due, status: 'A Vencer', type: 'revendedor' });
      }
    });
    alerts.sort((a,b)=>a.dueDate - b.dueDate);
    return alerts;
  } catch (error) {
    logger.error("Erro getPaymentAlerts:", error);
    throw new HttpsError('internal','Erro ao buscar alertas.');
  }
});

exports.getEnrichedDirectStoresList = onCall(heavyRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Apenas Super Admin.');
  try {
    const storesSnap = await db.collection('lojas').where('resellerId','==',null).get();
    const enriched = await Promise.all(storesSnap.docs.map(async (doc) => {
      const store = doc.data();
      const osRef = db.collection('lojas').doc(doc.id).collection('ordensDeServico');
      const thirtyAgo = new Date(); thirtyAgo.setDate(thirtyAgo.getDate()-30);
      const osCountSnap = await osRef.where('createdAt','>=',thirtyAgo).count().get();
      const lastActivitySnap = await osRef.orderBy('createdAt','desc').limit(1).get();
      const lastActivity = !lastActivitySnap.empty ? lastActivitySnap.docs[0].data().createdAt : null;
      return { id: doc.id, ...store, osCountLast30Days: osCountSnap.data().count, lastActivityDate: lastActivity };
    }));
    return enriched;
  } catch (error) {
    logger.error("Erro getEnrichedDirectStoresList:", error);
    throw new HttpsError('internal','Erro ao obter lista.');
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

exports.createEmployee = onCall(defaultRuntimeOptions, async (request) => {
  if (!request.auth || !request.auth.token.storeId) throw new HttpsError('unauthenticated','Usuário não autenticado.');
  const storeId = request.auth.token.storeId;
  const callerUid = request.auth.uid;
  const { email, password, name, roleId } = request.data;
  if (!email || !password || !name || !roleId) throw new HttpsError('invalid-argument','Dados incompletos.');
  try {
    const callerDoc = await db.collection('lojas').doc(storeId).collection('funcionarios').doc(callerUid).get();
    if (!callerDoc.exists) throw new HttpsError('permission-denied','Você não é funcionário desta loja.');
    const callerRoleId = callerDoc.data().roleId;
    if (callerRoleId !== 'admin') {
      const callerRoleDoc = await db.collection('lojas').doc(storeId).collection('roles').doc(callerRoleId).get();
      if (!callerRoleDoc.exists || !callerRoleDoc.data().permissions?.canManageEmployees) {
        throw new HttpsError('permission-denied','Sem permissão para criar funcionários.');
      }
    }
    const userRecord = await admin.auth().createUser({ email, password, displayName: name });
    const empRef = db.collection('lojas').doc(storeId).collection('funcionarios').doc(userRecord.uid);
    await empRef.set({ name, email, roleId, createdAt: admin.firestore.FieldValue.serverTimestamp() });
    await admin.auth().setCustomUserClaims(userRecord.uid, { storeId, role: roleId });
    return { success: true, message: 'Funcionário criado.', uid: userRecord.uid };
  } catch (error) {
    logger.error("Erro createEmployee:", error);
    if (error.code === 'auth/email-already-exists') throw new HttpsError('already-exists','Email já existe.');
    throw new HttpsError('internal','Erro ao criar funcionário.');
  }
});

exports.deleteEmployee = onCall(defaultRuntimeOptions, async (request) => {
  if (!request.auth || !request.auth.token.storeId) throw new HttpsError('unauthenticated','Usuário não autenticado.');
  const storeId = request.auth.token.storeId;
  const callerUid = request.auth.uid;
  const { employeeUid } = request.data;
  if (!employeeUid) throw new HttpsError('invalid-argument','UID do funcionário necessário.');
  try {
    const callerDoc = await db.collection('lojas').doc(storeId).collection('funcionarios').doc(callerUid).get();
    if (!callerDoc.exists) throw new HttpsError('permission-denied','Você não é funcionário desta loja.');
    const callerRoleId = callerDoc.data().roleId;
    if (callerRoleId !== 'admin') {
      const callerRoleDoc = await db.collection('lojas').doc(storeId).collection('roles').doc(callerRoleId).get();
      if (!callerRoleDoc.exists || !callerRoleDoc.data().permissions?.canManageEmployees) {
        throw new HttpsError('permission-denied','Sem permissão para deletar funcionários.');
      }
    }
    await admin.auth().deleteUser(employeeUid).catch(()=>{});
    await db.collection('lojas').doc(storeId).collection('funcionarios').doc(employeeUid).delete();
    return { success: true, message: 'Funcionário removido.' };
  } catch (error) {
    logger.error("Erro deleteEmployee:", error);
    throw new HttpsError('internal','Erro ao remover funcionário.');
  }
});


// ===================================================================
// FUNÇÕES DE AUTENTICAÇÃO E UTILITÁRIOS
// ===================================================================

exports.generateImpersonationToken = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Somente Super Admin.');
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

exports.addSuperAdminClaim = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Somente Super Admin.');
  const { email } = request.data;
  if (!email) throw new HttpsError('invalid-argument','Email necessário.');
  try {
    const user = await admin.auth().getUserByEmail(email);
    await admin.auth().setCustomUserClaims(user.uid, { superAdmin: true });
    return { success: true, message: `Super Admin concedido a ${email}` };
  } catch (error) {
    logger.error("Erro addSuperAdminClaim:", error);
    throw new HttpsError('internal','Erro ao atribuir claim.');
  }
});


// ===================================================================
// FUNÇÕES DE CONTROLE - WHATSAPP
// ===================================================================

exports.controlWhatsAppSession = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Somente Super Admin.');
  const { action, storeId } = request.data; // action: start | stop | restart | status
  if (!action) throw new HttpsError('invalid-argument','Action requerida.');
  try {
    if (!BAILEYS_SERVER_URL.value()) throw new HttpsError('internal','BAILEYS_SERVER_URL não configurado.');
    const resp = await axios.post(`${BAILEYS_SERVER_URL.value()}/control-session`, { action, storeId }, { headers: { 'x-api-key': BAILEYS_APIKEY.value() } });
    return { success: true, result: resp.data };
  } catch (error) {
    logger.error("Erro controlWhatsAppSession:", error.response?.data || error.message || error);
    throw new HttpsError('internal','Erro ao controlar sessão WhatsApp.');
  }
});

exports.getWhatsAppStatuses = onCall(defaultRuntimeOptions, async (request) => {
  if (request.auth?.token?.superAdmin !== true) throw new HttpsError('permission-denied','Somente Super Admin.');
  try {
    if (!BAILEYS_SERVER_URL.value()) throw new HttpsError('internal','BAILEYS_SERVER_URL não configurado.');
    const resp = await axios.get(`${BAILEYS_SERVER_URL.value()}/sessions-status`, { headers: { 'x-api-key': BAILEYS_APIKEY.value() } });
    return resp.data;
  } catch (error) {
    logger.error("Erro getWhatsAppStatuses:", error.response?.data || error.message || error);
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

exports.getResellerDashboardData = onCall(defaultRuntimeOptions, async (request) => {
    // 1. Verificação de Segurança: Garante que apenas um revendedor logado pode chamar a função.
    if (!request.auth || !request.auth.token.resellerId) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores autenticados podem acessar esta função.');
    }
    const resellerId = request.auth.token.resellerId;
    logger.info(`Buscando dados do dashboard para o revendedor: ${resellerId}`);

    try {
        // 2. Buscar os Dados do Revendedor no Firestore.
        const resellerRef = db.collection('resellers').doc(resellerId);
        const resellerDoc = await resellerRef.get();

        if (!resellerDoc.exists) {
            throw new HttpsError('not-found', 'Dados do revendedor não encontrados.');
        }
        const resellerData = resellerDoc.data();

        // 3. Contar quantas lojas ativas este revendedor possui.
        const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId).where('status', '==', 'ativo');
        const storeCountSnapshot = await storesQuery.count().get();
        const activeStoresCount = storeCountSnapshot.data().count;

        // 4. Calcular o MRR (Receita Mensal Recorrente) do revendedor.
        const mrr = activeStoresCount * (resellerData.pricePerStore || 0);

        // 5. Montar e Retornar o Objeto de Dados para o frontend.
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

// Adicione esta nova função ao seu `index.js`

exports.createStoreByReseller = onCall(heavyRuntimeOptions, async (request) => {
    // 1. Verificação de Segurança
    if (!request.auth || !request.auth.token.resellerId) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores podem criar lojas.');
    }
    const resellerId = request.auth.token.resellerId;

    // 2. Validação dos Dados de Entrada
    const { name, email, password, responsibleName, dueDate } = request.data;
    if (!name || !email || !password || !responsibleName || !dueDate) {
        throw new HttpsError('invalid-argument', 'Dados incompletos. Nome da loja, email, senha, nome do responsável e data de vencimento são obrigatórios.');
    }

    try {
        // 3. Verificar o Limite de Lojas do Revendedor
        const resellerRef = db.collection('resellers').doc(resellerId);
        const resellerDoc = await resellerRef.get();
        if (!resellerDoc.exists) {
            throw new HttpsError('not-found', 'Revendedor não encontrado.');
        }
        const resellerData = resellerDoc.data();
        
        const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId);
        const storesCountSnapshot = await storesQuery.count().get();
        const currentStoreCount = storesCountSnapshot.data().count;

        if (currentStoreCount >= resellerData.maxStores) {
            throw new HttpsError('resource-exhausted', `Você atingiu seu limite de ${resellerData.maxStores} lojas.`);
        }

        // 4. Criar a Loja e o Usuário Administrador
        const userRecord = await admin.auth().createUser({ email, password, displayName: name });
        const newStoreRef = db.collection('lojas').doc();
        
        await newStoreRef.set({
            name,
            email,
            resellerId: resellerId,
            adminUid: userRecord.uid,
            status: 'ativo',
            responsibleName: responsibleName,
            dueDate: admin.firestore.Timestamp.fromDate(new Date(dueDate)),
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            // Não incluímos asaasCustomerId ou monthlyPrice aqui, pois a cobrança é via revendedor
        });
        
        // 5. Criar o primeiro registro de funcionário (o admin)
        const employeeRef = newStoreRef.collection('funcionarios').doc(userRecord.uid);
        await employeeRef.set({
            name: responsibleName,
            email: email,
            roleId: 'admin',
            createdAt: admin.firestore.FieldValue.serverTimestamp()
        });
        
        // 6. Definir as permissões do novo usuário
        await admin.auth().setCustomUserClaims(userRecord.uid, { storeId: newStoreRef.id, role: 'admin' });

        logger.info(`Revendedor ${resellerId} criou a nova loja ${newStoreRef.id} (${name}).`);
        return { success: true, message: 'Loja criada com sucesso!' };

    } catch (error) {
        logger.error(`Erro do revendedor ${resellerId} ao criar loja:`, error);
        if (error.code === 'auth/email-already-exists') {
            throw new HttpsError('already-exists', 'Este e-mail já está em uso por outro usuário.');
        }
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao criar a loja.');
    }
});

// Adicione esta nova função ao seu `index.js`

exports.getResellerStores = onCall(defaultRuntimeOptions, async (request) => {
    // 1. Verificação de Segurança: Garante que apenas um revendedor logado pode chamar a função.
    if (!request.auth || !request.auth.token.resellerId) {
        throw new HttpsError('unauthenticated', 'Acesso negado. Apenas revendedores autenticados podem acessar esta função.');
    }
    const resellerId = request.auth.token.resellerId;
    logger.info(`Buscando a lista de lojas para o revendedor: ${resellerId}`);

    try {
        // 2. Buscar no Firestore todas as lojas que pertencem a este revendedor.
        const storesQuery = db.collection('lojas').where('resellerId', '==', resellerId);
        const storesSnapshot = await storesQuery.get();

        if (storesSnapshot.empty) {
            return []; // Retorna uma lista vazia se o revendedor não tiver lojas.
        }

        // 3. Mapear os resultados para um formato limpo para o frontend.
        const stores = storesSnapshot.docs.map(doc => {
            return {
                id: doc.id,
                ...doc.data()
            };
        });

        return stores;

    } catch (error) {
        logger.error(`Erro ao buscar a lista de lojas para o revendedor ${resellerId}:`, error);
        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', 'Ocorreu um erro interno ao carregar a lista de lojas.');
    }
});
// Adicione este código ao seu functions/index.js

// Em seu functions/index.js, substitua esta função

// Substitua pela versão de DEBUG para capturar o erro do Asaas

exports.generateDirectStoreInvoices = onSchedule({
  schedule: "0 9 2 * *",
  timeZone: "America/Sao_Paulo",
  secrets: ["ASAAS_APIKEY"], // <-- ADICIONE ESTA LINHA
  ...heavyRuntimeOptions
}, async (event) => {
  logger.info("Iniciando rotina de geração de faturas para LOJAS DIRETAS...");
  
  // Adicionamos a inicialização da API aqui para testar a chave logo no início
  let asaasApi;
  try {
    asaasApi = getAsaasApi();
  } catch(error) {
    logger.error("!!! FALHA AO INICIALIZAR A API DO ASAAS !!! Verifique se a ASAAS_APIKEY está configurada nos Secrets.", error);
    return null;
  }
  
  const storesRef = db.collection('lojas');

  try {
    const directStoresQuery = storesRef.where('status', '==', 'ativo').where('resellerId', '==', null);
    const storesSnapshot = await directStoresQuery.get();

    if (storesSnapshot.empty) {
      logger.info("Nenhuma loja direta ativa para faturar. Encerrando a execução.");
      return null;
    }

    const processingPromises = storesSnapshot.docs.map(async (storeDoc) => {
      const storeId = storeDoc.id;
      const storeData = storeDoc.data();

      if (!storeData.asaasCustomerId || !storeData.monthlyPrice) {
        logger.warn(`Loja direta ${storeData.name} (${storeId}) não possui asaasCustomerId ou monthlyPrice. Fatura não gerada.`);
        return;
      }

      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 10);
      const invoiceValue = storeData.monthlyPrice;
      
      const chargePayload = {
        customer: storeData.asaasCustomerId,
        billingType: "BOLETO_PIX",
        value: invoiceValue,
        dueDate: dueDate.toISOString().split('T')[0],
        description: "InfoCel Sistemas",
      };

      try {
        logger.info(`Tentando criar cobrança para a loja ${storeId}...`);
        const asaasResponse = await asaasApi.post("/payments", chargePayload);
        const asaasPaymentId = asaasResponse.data.id;
        logger.info(`Cobrança ${asaasPaymentId} criada com sucesso para a loja ${storeId}.`);
        
        const nextPaymentRef = storeDoc.ref.collection('payments').doc();
        await nextPaymentRef.set({
            asaasPaymentId: asaasPaymentId,
            dueDate: admin.firestore.Timestamp.fromDate(dueDate),
            status: 'pending',
            createdAt: admin.firestore.Timestamp.serverTimestamp(),
            value: invoiceValue
        });

      } catch (asaasError) {
        // ESTA É A PARTE MAIS IMPORTANTE
        logger.error(`!!! ERRO AO TENTAR CRIAR COBRANÇA NO ASAAS para a loja ${storeId} !!!`);
        if (asaasError.response) {
            logger.error("DETALHES DO ERRO DO ASAAS:", asaasError.response.data);
        } else {
            logger.error("ERRO GERAL DO AXIOS:", asaasError.message);
        }
      }
    });

    await Promise.all(processingPromises);
    logger.info("Rotina de geração de faturas para LOJAS DIRETAS concluída (pode conter erros individuais).");
    return null;

  } catch (error) {
    logger.error("Ocorreu um erro GERAL na rotina de faturas de LOJAS DIRETAS:", error);
    return null;
  }
});