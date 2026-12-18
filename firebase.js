// Firebase: login com Google e dados na nuvem (Firestore).
// Esta configuração NÃO é segredo (identifica o projeto). Quem protege os dados
// são o login e as regras do Firestore.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, setPersistence, browserLocalPersistence, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc, getDocs, getDoc, setDoc, updateDoc, addDoc, onSnapshot, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyC3ypjE1YwROo4PUZ-jR5j2xSjvARz4Vks",
  authDomain: "financas-lucas-ae49b.firebaseapp.com",
  projectId: "financas-lucas-ae49b",
  storageBucket: "financas-lucas-ae49b.firebasestorage.app",
  messagingSenderId: "1093901994160",
  appId: "1:1093901994160:web:e7d9302cd8301b90945375"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
// Sessao persistente no aparelho: reabrir o site nao deve pedir login de novo.
// A promessa e aguardada antes de concluir que esta sem login (ver fim do arquivo).
const persistenciaPronta = setPersistence(auth, browserLocalPersistence).catch(() => {});
// Banco com cache no aparelho (funciona offline e sincroniza quando a internet volta)
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});

// Estado exposto ao app.js
// estado: iniciando | sem-login | carregando | ok | erro
window.fb = {
  usuario: null, estado: "iniciando", erro: "",
  espaco: null, dados: { contas: [], cartoes: [], lancamentos: [], compromissos: [], transporte: { saldoInicial: 0 }, perfis: {}, painel: {}, casa: [] }, podeEditar: false, permissoes: {},
  entrar: entrarGoogle, sair, salvarDados
};
const avisar = () => document.dispatchEvent(new CustomEvent("fb-estado"));

const caixa = document.getElementById("conta");
function desenharConta(user) {
  caixa.textContent = "";
  const sync = document.createElement("span");
  sync.className = "sync"; sync.id = "sync";
  caixa.append(sync);
  if (user) {
    const nome = document.createElement("span");
    nome.textContent = "Olá, " + (user.displayName || user.email);
    const sairBtn = document.createElement("button");
    sairBtn.className = "btn sec"; sairBtn.textContent = "Sair";
    sairBtn.onclick = sair;
    caixa.append(nome, sairBtn);
  }
}
function status(txt) {
  const el = document.getElementById("sync");
  if (el) el.textContent = txt;
}
window.addEventListener("offline", () => status("Sem internet: salvo no aparelho"));
window.addEventListener("online", () => status("Reconectado ✓"));

async function entrarGoogle() {
  const provider = new GoogleAuthProvider();
  try {
    await persistenciaPronta;
    await signInWithPopup(auth, provider);
  } catch (e) {
    // Popup bloqueado/cancelado pelo navegador (comum em navegador
    // automatizado ou embutido): cai pro redirect, que volta pra esta
    // pagina ja logado. Se a pessoa fechou a janela de proposito, nao insiste.
    if (["auth/popup-blocked", "auth/cancelled-popup-request", "auth/operation-not-supported-in-this-environment"].includes(e.code)) {
      try { await signInWithRedirect(auth, provider); return; } catch (e2) { e = e2; }
    }
    if (e.code !== "auth/popup-closed-by-user") {
      alert("Não foi possível entrar. Código do erro: " + e.code);
    }
  }
}
async function sair() { await signOut(auth); }

let pararEscuta = null;
let pararEscutaMembro = null;
let timerSalvar = null;

async function abrirEspaco(user) {
  const email = (user.email || "").toLowerCase();
  const q = query(collection(db, "espacos"), where("membrosEmails", "array-contains", email));
  const snap = await getDocs(q);
  let espacoRef;
  if (snap.empty) {
    // Primeiro acesso: cria o espaço de finanças desta pessoa
    espacoRef = await addDoc(collection(db, "espacos"), {
      nome: "Minhas finanças",
      dono: user.uid,
      donoEmail: email,
      membrosEmails: [email],
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp()
    });
    await setDoc(doc(db, "espacos", espacoRef.id, "dados", "principal"),
      { contas: [], cartoes: [], lancamentos: [], compromissos: [], transporte: { saldoInicial: 0 }, perfis: {}, painel: {}, casa: [], atualizadoEm: serverTimestamp() });
    window.fb.espaco = { id: espacoRef.id, dono: user.uid, nome: "Minhas finanças", donoEmail: email, membrosEmails: [email], ehDono: true };
    window.fb.podeEditar = true;
  } else {
    const d = snap.docs[0];
    const dadosEspaco = d.data();
    espacoRef = d.ref;
    const ehDono = dadosEspaco.dono === user.uid;
    window.fb.espaco = { id: d.id, dono: dadosEspaco.dono, nome: dadosEspaco.nome || "Minhas finanças",
      donoEmail: dadosEspaco.donoEmail || "", membrosEmails: dadosEspaco.membrosEmails || [], ehDono };
    window.fb.podeEditar = ehDono;
    if (ehDono) window.fb.permissoes = {};
    if (!ehDono) {
      try {
        const m = await getDoc(doc(db, "espacos", d.id, "membros", email));
        window.fb.permissoes = m.exists() ? (m.data().permissoes || {}) : {};
        window.fb.podeEditar = Object.values(window.fb.permissoes).includes("editar");
      } catch (e) { /* sem permissão de edição: só vê */ }
      // Se o dono mudar as permissões com o site aberto, aplica na hora,
      // sem precisar recarregar a página.
      if (pararEscutaMembro) pararEscutaMembro();
      pararEscutaMembro = onSnapshot(doc(db, "espacos", d.id, "membros", email), (m) => {
        window.fb.permissoes = m.exists() ? (m.data().permissoes || {}) : {};
        window.fb.podeEditar = Object.values(window.fb.permissoes).includes("editar");
        if (window.fb.estado === "ok") avisar();
      }, () => { /* mantém as permissões já lidas */ });
    }
  }
  if (pararEscuta) pararEscuta();
  pararEscuta = onSnapshot(doc(db, "espacos", espacoRef.id, "dados", "principal"), (s) => {
    const d = s.exists() ? s.data() : {};
    window.fb.dados = {
      contas: Array.isArray(d.contas) ? d.contas : [],
      cartoes: Array.isArray(d.cartoes) ? d.cartoes : [],
      lancamentos: Array.isArray(d.lancamentos) ? d.lancamentos : [],
      compromissos: Array.isArray(d.compromissos) ? d.compromissos : [],
      transporte: d.transporte && typeof d.transporte === "object" ? d.transporte : { saldoInicial: 0 },
      perfis: d.perfis && typeof d.perfis === "object" ? d.perfis : {},
      painel: d.painel && typeof d.painel === "object" ? d.painel : {},
      casa: Array.isArray(d.casa) ? d.casa : []
    };
    window.fb.estado = "ok";
    status("Salvo ✓");
    const meuEmail = (user.email || "").toLowerCase();
    const meuNome = user.displayName || meuEmail;
    if (window.fb.podeEditar && (!window.fb.dados.perfis[meuEmail] || window.fb.dados.perfis[meuEmail].nome !== meuNome)) {
      window.fb.dados.perfis[meuEmail] = { nome: meuNome };
      salvarDados();
    }
    avisar();
  }, (e) => {
    window.fb.estado = "erro";
    window.fb.erro = e.code || e.message;
    avisar();
  });
}

function salvarDados() {
  if (!window.fb.espaco || !window.fb.podeEditar) return;
  status("Salvando…");
  clearTimeout(timerSalvar);
  timerSalvar = setTimeout(async () => {
    try {
      await setDoc(doc(db, "espacos", window.fb.espaco.id, "dados", "principal"), {
        contas: window.fb.dados.contas,
        cartoes: window.fb.dados.cartoes,
        lancamentos: window.fb.dados.lancamentos,
        compromissos: window.fb.dados.compromissos,
        transporte: window.fb.dados.transporte || { saldoInicial: 0 },
        perfis: window.fb.dados.perfis || {},
        painel: window.fb.dados.painel || {},
        casa: window.fb.dados.casa || [],
        atualizadoEm: serverTimestamp()
      });
      status("Salvo ✓");
    } catch (e) {
      status("Erro ao salvar: " + (e.code || e.message));
    }
  }, 500);
}

// So depois de restaurar a sessao persistente e de processar um possivel
// retorno do redirect e que o estado pode virar "sem-login". Antes disso
// fica "iniciando" e a tela mostra "Verificando login...", sem piscar o login.
async function iniciarAuth() {
  await persistenciaPronta;
  try { await getRedirectResult(auth); } catch (e) { /* sem redirect pendente ou erro: segue pro estado normal */ }
  onAuthStateChanged(auth, async (user) => {
  window.fb.usuario = user;
  desenharConta(user);
  if (!user) {
    if (pararEscuta) pararEscuta();
    if (pararEscutaMembro) pararEscutaMembro();
    window.fb.estado = "sem-login";
    window.fb.espaco = null;
    window.fb.dados = { contas: [], cartoes: [], lancamentos: [], compromissos: [], transporte: { saldoInicial: 0 }, perfis: {}, painel: {}, casa: [] };
    window.fb.permissoes = {};
    avisar();
    return;
  }
  window.fb.estado = "carregando";
  avisar();
  try {
    await abrirEspaco(user);
  } catch (e) {
    window.fb.estado = "erro";
    window.fb.erro = e.code || e.message;
    avisar();
  }
  });
}
iniciarAuth();

window.fb.convidar = async email => {
  email = (email || "").trim().toLowerCase();
  if (!email.includes("@")) throw new Error("E-mail inválido.");
  const espaco = window.fb.espaco;
  if (!espaco || !espaco.ehDono) throw new Error("Só o dono do espaço pode convidar.");
  const membros = [...new Set([...(espaco.membrosEmails || []), email])];
  await updateDoc(doc(db, "espacos", espaco.id), { membrosEmails: membros, atualizadoEm: serverTimestamp() });
  await setDoc(doc(db, "espacos", espaco.id, "membros", email),
    { email, permissoes: { painel: "ver", contas: "sem", lancamentos: "ver", cartoes: "sem",
        compromissos: "sem", transporte: "sem", casa: "sem", dados: "sem" },
      convidadoEm: serverTimestamp() });
  espaco.membrosEmails = membros;
};

// Permissões por seção: o dono lê as de todo mundo e salva pessoa por pessoa.
// Valores aceitos por seção: "sem" (sem acesso), "ver" (só ver), "editar".
const SECOES_PERMISSAO = ["painel", "contas", "lancamentos", "cartoes", "compromissos", "transporte", "casa", "dados"];
window.fb.listarPermissoesMembros = async () => {
  const espaco = window.fb.espaco;
  if (!espaco || !espaco.ehDono) throw new Error("Só o dono do espaço vê as permissões de todo mundo.");
  const snap = await getDocs(collection(db, "espacos", espaco.id, "membros"));
  const mapa = {};
  snap.forEach(d => { mapa[d.id] = (d.data() || {}).permissoes || {}; });
  return mapa;
};
window.fb.salvarPermissoesMembro = async (email, permissoes) => {
  email = (email || "").trim().toLowerCase();
  if (!email.includes("@")) throw new Error("E-mail inválido.");
  const espaco = window.fb.espaco;
  if (!espaco || !espaco.ehDono) throw new Error("Só o dono do espaço muda permissões.");
  const limpo = {};
  SECOES_PERMISSAO.forEach(secao => {
    const v = (permissoes || {})[secao];
    limpo[secao] = ["ver", "editar"].includes(v) ? v : "sem";
  });
  await setDoc(doc(db, "espacos", espaco.id, "membros", email),
    { email, permissoes: limpo, atualizadoEm: serverTimestamp() }, { merge: true });
  return limpo;
};
