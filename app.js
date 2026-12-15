// Minhas Finanças — Etapas 1 e 2: painel, contas, cartões e lançamentos.
// Os dados vivem no Firestore (ver firebase.js); aqui só a tela e as regras de exibição.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hoje = () => new Date().toISOString().slice(0, 10);

const MOEDAS = { BRL: "R$", USD: "US$", EUR: "€" };
const TIPOS = {
  corrente: "Conta corrente", poupanca: "Poupança / investimento",
  internacional: "Conta internacional", beneficio: "Benefício (vale)",
  dinheiro: "Dinheiro em espécie", outro: "Outro"
};
function dinheiro(valor, moeda) {
  const v = Number(valor) || 0;
  return (MOEDAS[moeda] || moeda) + " " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function dataBR(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return d + "/" + m + "/" + a;
}
const dados = () => window.fb.dados;
const podeEditar = () => !!window.fb.podeEditar;
const lancamentos = () => dados().lancamentos || [];
const contaPorId = id => dados().contas.find(c => c.id === id);
function saldoAtual(conta) {
  let s = Number(conta.saldoInicial) || 0;
  lancamentos().forEach(l => {
    const v = Number(l.valor) || 0;
    if (l.tipo === "entrada" && l.contaId === conta.id) s += v;
    if (l.tipo === "saida" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.destinoId === conta.id) s += v;
  });
  return s;
}
const mesAtual = () => hoje().slice(0, 7);
function totaisDoMes(mes) {
  let entrou = 0, saiu = 0;
  lancamentos().filter(l => (l.data || "").startsWith(mes)).forEach(l => {
    const conta = contaPorId(l.contaId);
    if (!conta || conta.moeda !== "BRL") return;
    if (l.tipo === "entrada") entrou += Number(l.valor) || 0;
    if (l.tipo === "saida") saiu += Number(l.valor) || 0;
  });
  return { entrou, saiu, sobrou: entrou - saiu };
}

// ---- Abas ----
document.querySelectorAll(".abas button").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll(".abas button").forEach(x => x.classList.toggle("ativa", x === b));
    ["painel", "contas", "lancamentos", "cartoes", "dados"].forEach(a => { $("aba-" + a).hidden = a !== b.dataset.aba; });
  };
});
$("btn-entrar").onclick = () => window.fb.entrar();

// ---- Painel ----
function painel() {
  const contas = dados().contas, cartoes = dados().cartoes;
  const porMoeda = {};
  contas.forEach(c => { porMoeda[c.moeda] = (porMoeda[c.moeda] || 0) + saldoAtual(c); });
  const moedas = Object.keys(porMoeda);
  let html = "";
  if (!moedas.length) {
    html += `<div class="resumo"><div class="rotulo">Saldo em caixa</div><div class="valor">R$ 0,00</div><div class="detalhe">Nenhuma conta cadastrada ainda</div></div>`;
  } else {
    moedas.forEach(m => {
      const n = contas.filter(c => c.moeda === m).length;
      html += `<div class="resumo"><div class="rotulo">Saldo em caixa (${esc(m)})</div><div class="valor">${dinheiro(porMoeda[m], m)}</div><div class="detalhe">${n} ${n === 1 ? "conta" : "contas"} · saldo atual</div></div>`;
    });
  }
  html += `<div class="resumo"><div class="rotulo">Contas</div><div class="valor">${contas.length}</div><div class="detalhe">${contas.map(c => esc(c.nome)).join(", ") || "Cadastre a primeira na aba Contas"}</div></div>`;
  html += `<div class="resumo"><div class="rotulo">Cartões</div><div class="valor">${cartoes.length}</div><div class="detalhe">${cartoes.map(c => esc(c.nome)).join(", ") || "Cadastre na aba Cartões"}</div></div>`;
  const tm = totaisDoMes(mesAtual());
  html += `<div class="resumo"><div class="rotulo">Entrou no mês (R$)</div><div class="valor positivo">${dinheiro(tm.entrou, "BRL")}</div><div class="detalhe">Entradas lançadas</div></div>`;
  html += `<div class="resumo"><div class="rotulo">Saiu no mês (R$)</div><div class="valor negativo">${dinheiro(tm.saiu, "BRL")}</div><div class="detalhe">Gastos no débito, Pix e afins</div></div>`;
  html += `<div class="resumo"><div class="rotulo">Sobrou no mês (R$)</div><div class="valor ${tm.sobrou < 0 ? "negativo" : "positivo"}">${dinheiro(tm.sobrou, "BRL")}</div><div class="detalhe">Entradas menos saídas</div></div>`;
  $("resumo-cards").innerHTML = html;
}

// ---- Contas ----
function listaContas() {
  const contas = dados().contas;
  $("nova-conta").disabled = !podeEditar();
  if (!contas.length) {
    $("lista-contas").innerHTML = `<p class="vazio">Nenhuma conta ainda. Comece pelas principais: Santander, Nubank, Nomad e Sodexo — e depois as outras.</p>`;
    return;
  }
  $("lista-contas").innerHTML = contas.map(c => `
    <div class="item">
      <div>
        <span class="nome">${esc(c.nome)}</span><span class="chip">${esc(c.dono || "Lucas")}</span>
        <small>${esc(TIPOS[c.tipo] || c.tipo)} · saldo de ${dataBR(c.dataSaldo)}${c.obs ? " · " + esc(c.obs) : ""}</small>
      </div>
      <div class="direita">
        <span class="saldo">${dinheiro(saldoAtual(c), c.moeda)}</span><small>atual · inicial ${dinheiro(c.saldoInicial, c.moeda)}</small>
        <button class="editar" data-conta="${esc(c.id)}" ${podeEditar() ? "" : "disabled"}>Editar</button>
      </div>
    </div>`).join("");
  document.querySelectorAll("[data-conta]").forEach(b => b.onclick = () => abrirConta(b.dataset.conta));
}

let contaEditando = null;
function abrirConta(id) {
  contaEditando = id || null;
  const c = dados().contas.find(x => x.id === id) || {};
  $("dc-titulo").textContent = id ? "Editar conta" : "Nova conta";
  $("dc-nome").value = c.nome || "";
  $("dc-tipo").value = c.tipo || "corrente";
  $("dc-moeda").value = c.moeda || "BRL";
  $("dc-saldo").value = c.saldoInicial ?? "";
  $("dc-data").value = c.dataSaldo || hoje();
  $("dc-dono").value = c.dono || "Lucas";
  $("dc-obs").value = c.obs || "";
  $("dc-excluir").hidden = !id;
  $("dlg-conta").showModal();
}
$("nova-conta").onclick = () => abrirConta(null);
$("dc-cancelar").onclick = () => $("dlg-conta").close();
$("dc-salvar").onclick = () => {
  const nome = $("dc-nome").value.trim();
  if (!nome) { alert("Dê um nome para a conta (ex.: Santander)."); return; }
  const conta = {
    id: contaEditando || uid(), nome,
    tipo: $("dc-tipo").value, moeda: $("dc-moeda").value,
    saldoInicial: Number($("dc-saldo").value) || 0,
    dataSaldo: $("dc-data").value || hoje(),
    dono: $("dc-dono").value, obs: $("dc-obs").value.trim()
  };
  const i = dados().contas.findIndex(x => x.id === conta.id);
  if (i >= 0) dados().contas[i] = conta; else dados().contas.push(conta);
  window.fb.salvarDados();
  $("dlg-conta").close();
  redesenhar();
};
$("dc-excluir").onclick = () => {
  const c = dados().contas.find(x => x.id === contaEditando);
  if (!c) return;
  if (lancamentos().some(l => l.contaId === c.id || l.destinoId === c.id)) {
    alert("Esta conta tem lançamentos. Exclua ou mova os lançamentos antes.");
    return;
  }
  if (dados().cartoes.some(k => k.contaId === c.id)) {
    alert("Esta conta tem cartão ligado. Exclua ou mova o cartão antes.");
    return;
  }
  if (!confirm("Excluir a conta " + c.nome + "?")) return;
  dados().contas = dados().contas.filter(x => x.id !== c.id);
  window.fb.salvarDados();
  $("dlg-conta").close();
  redesenhar();
};

// ---- Cartões ----
function listaCartoes() {
  const cartoes = dados().cartoes;
  $("novo-cartao").disabled = !podeEditar() || !dados().contas.length;
  if (!dados().contas.length) {
    $("lista-cartoes").innerHTML = `<p class="vazio">Cadastre uma conta primeiro: o cartão fica ligado a ela.</p>`;
    return;
  }
  if (!cartoes.length) {
    $("lista-cartoes").innerHTML = `<p class="vazio">Nenhum cartão ainda. Cadastre com o dia de fechamento e o dia de vencimento da fatura.</p>`;
    return;
  }
  $("lista-cartoes").innerHTML = cartoes.map(k => {
    const conta = dados().contas.find(c => c.id === k.contaId);
    return `
    <div class="item">
      <div>
        <span class="nome">${esc(k.nome)}</span><span class="chip">${esc(k.dono || "Lucas")}</span>
        <small>Ligado a ${esc(conta ? conta.nome : "conta removida")} · fecha dia ${esc(k.fechamento)} · vence dia ${esc(k.vencimento)}${k.obs ? " · " + esc(k.obs) : ""}</small>
      </div>
      <div class="direita">
        ${k.limite ? `<span class="saldo">${dinheiro(k.limite, conta ? conta.moeda : "BRL")}</span><small>limite</small>` : ""}
        <button class="editar" data-cartao="${esc(k.id)}" ${podeEditar() ? "" : "disabled"}>Editar</button>
      </div>
    </div>`;
  }).join("");
  document.querySelectorAll("[data-cartao]").forEach(b => b.onclick = () => abrirCartao(b.dataset.cartao));
}

let cartaoEditando = null;
function abrirCartao(id) {
  cartaoEditando = id || null;
  const k = dados().cartoes.find(x => x.id === id) || {};
  $("dk-titulo").textContent = id ? "Editar cartão" : "Novo cartão";
  $("dk-nome").value = k.nome || "";
  $("dk-conta").innerHTML = dados().contas.map(c =>
    `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join("");
  if (k.contaId) $("dk-conta").value = k.contaId;
  $("dk-fechamento").value = k.fechamento ?? "";
  $("dk-vencimento").value = k.vencimento ?? "";
  $("dk-limite").value = k.limite ?? "";
  $("dk-dono").value = k.dono || "Lucas";
  $("dk-obs").value = k.obs || "";
  $("dk-excluir").hidden = !id;
  $("dlg-cartao").showModal();
}
$("novo-cartao").onclick = () => abrirCartao(null);
$("dk-cancelar").onclick = () => $("dlg-cartao").close();
$("dk-salvar").onclick = () => {
  const nome = $("dk-nome").value.trim();
  const fechamento = Number($("dk-fechamento").value);
  const vencimento = Number($("dk-vencimento").value);
  if (!nome) { alert("Dê um nome para o cartão."); return; }
  if (!(fechamento >= 1 && fechamento <= 31)) { alert("Informe o dia do fechamento (1 a 31)."); return; }
  if (!(vencimento >= 1 && vencimento <= 31)) { alert("Informe o dia do vencimento (1 a 31)."); return; }
  const cartao = {
    id: cartaoEditando || uid(), nome,
    contaId: $("dk-conta").value, fechamento, vencimento,
    limite: Number($("dk-limite").value) || 0,
    dono: $("dk-dono").value, obs: $("dk-obs").value.trim()
  };
  const i = dados().cartoes.findIndex(x => x.id === cartao.id);
  if (i >= 0) dados().cartoes[i] = cartao; else dados().cartoes.push(cartao);
  window.fb.salvarDados();
  $("dlg-cartao").close();
  redesenhar();
};
$("dk-excluir").onclick = () => {
  const k = dados().cartoes.find(x => x.id === cartaoEditando);
  if (!k || !confirm("Excluir o cartão " + k.nome + "?")) return;
  dados().cartoes = dados().cartoes.filter(x => x.id !== k.id);
  window.fb.salvarDados();
  $("dlg-cartao").close();
  redesenhar();
};


// ---- Lançamentos (Etapa 2) ----
const CATEGORIAS = {
  saida: ["Mercado", "Alimentação", "Moradia", "Contas e boletos", "Transporte", "Saúde", "Lazer", "Assinaturas", "Compras", "Educação", "Outros"],
  entrada: ["Salário", "Vale / benefício", "Extra", "Reembolso", "Venda", "Outros"]
};
const FORMAS = { pix: "Pix", debito: "Débito", dinheiro: "Dinheiro", beneficio: "Vale / benefício", outro: "Outro" };
if (!$("filtro-mes").value) $("filtro-mes").value = mesAtual();
$("filtro-mes").onchange = () => listaLancamentos();

function listaLancamentos() {
  $("novo-lancamento").disabled = !podeEditar() || !dados().contas.length;
  const mes = $("filtro-mes").value || mesAtual();
  const tm = totaisDoMes(mes);
  $("resumo-mes").textContent = dados().contas.length
    ? `Entrou ${dinheiro(tm.entrou, "BRL")} · Saiu ${dinheiro(tm.saiu, "BRL")} · Sobrou ${dinheiro(tm.sobrou, "BRL")} (transferências entre contas não contam)`
    : "Cadastre uma conta primeiro para lançar.";
  const lista = lancamentos()
    .filter(l => (l.data || "").startsWith(mes))
    .sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  if (!lista.length) {
    $("lista-lancamentos").innerHTML = `<p class="vazio">Nenhum lançamento neste mês. Lance entradas com a origem do dinheiro e gastos no débito/Pix: o saldo da conta se mexe sozinho.</p>`;
    return;
  }
  $("lista-lancamentos").innerHTML = lista.map(l => {
    const conta = contaPorId(l.contaId);
    const destino = contaPorId(l.destinoId);
    const moeda = conta ? conta.moeda : "BRL";
    const sinal = l.tipo === "entrada" ? "+" : l.tipo === "saida" ? "−" : "⇄";
    const classe = l.tipo === "entrada" ? "positivo" : l.tipo === "saida" ? "negativo" : "";
    const detalhe = l.tipo === "transferencia"
      ? `${esc(conta ? conta.nome : "?")} → ${esc(destino ? destino.nome : "?")}`
      : `${esc(l.categoria || "")} · ${esc(conta ? conta.nome : "?")}${l.tipo === "saida" && l.forma ? " · " + esc(FORMAS[l.forma] || l.forma) : ""}${l.tipo === "entrada" && l.origem ? " · origem: " + esc(l.origem) : ""}`;
    return `
    <div class="item">
      <div>
        <span class="nome">${esc(l.descricao)}</span><span class="chip">${esc(l.dono || "Lucas")}</span>
        <small>${dataBR(l.data)} · ${detalhe}${l.obs ? " · " + esc(l.obs) : ""}</small>
      </div>
      <div class="direita">
        <span class="saldo ${classe}">${sinal} ${dinheiro(l.valor, moeda)}</span>
        <button class="editar" data-lanc="${esc(l.id)}" ${podeEditar() ? "" : "disabled"}>Editar</button>
      </div>
    </div>`;
  }).join("");
  document.querySelectorAll("[data-lanc]").forEach(b => b.onclick = () => abrirLancamento(b.dataset.lanc));
}

let lancEditando = null;
function ajustarFormularioLanc() {
  const tipo = $("dl-tipo").value;
  $("dl-categoria-box").hidden = tipo === "transferencia";
  $("dl-destino-box").hidden = tipo !== "transferencia";
  $("dl-forma-box").hidden = tipo !== "saida";
  $("dl-origem-box").hidden = tipo !== "entrada";
  $("dl-conta-rotulo").textContent = tipo === "transferencia" ? "Conta de origem" : "Conta";
  if (tipo !== "transferencia") {
    const atual = $("dl-categoria").value;
    $("dl-categoria").innerHTML = CATEGORIAS[tipo].map(c => `<option>${esc(c)}</option>`).join("");
    if (CATEGORIAS[tipo].includes(atual)) $("dl-categoria").value = atual;
  }
}
$("dl-tipo").onchange = ajustarFormularioLanc;
function abrirLancamento(id) {
  lancEditando = id || null;
  const l = lancamentos().find(x => x.id === id) || {};
  $("dl-titulo").textContent = id ? "Editar lançamento" : "Novo lançamento";
  $("dl-tipo").value = l.tipo || "saida";
  $("dl-data").value = l.data || hoje();
  $("dl-descricao").value = l.descricao || "";
  $("dl-valor").value = l.valor ?? "";
  const opcoes = dados().contas.map(c => `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(c.moeda)})</option>`).join("");
  $("dl-conta").innerHTML = opcoes;
  $("dl-destino").innerHTML = opcoes;
  if (l.contaId) $("dl-conta").value = l.contaId;
  if (l.destinoId) $("dl-destino").value = l.destinoId;
  $("dl-forma").value = l.forma || "pix";
  $("dl-dono").value = l.dono || "Lucas";
  $("dl-origem").value = l.origem || "";
  $("dl-obs").value = l.obs || "";
  ajustarFormularioLanc();
  if (l.categoria) $("dl-categoria").value = l.categoria;
  $("dl-excluir").hidden = !id;
  $("dlg-lancamento").showModal();
}
$("novo-lancamento").onclick = () => abrirLancamento(null);
$("dl-cancelar").onclick = () => $("dlg-lancamento").close();
$("dl-salvar").onclick = () => {
  const descricao = $("dl-descricao").value.trim();
  const valor = Number($("dl-valor").value);
  const tipo = $("dl-tipo").value;
  if (!descricao) { alert("Descreva o lançamento."); return; }
  if (!(valor > 0)) { alert("Informe um valor maior que zero."); return; }
  if (tipo === "transferencia" && $("dl-conta").value === $("dl-destino").value) {
    alert("A conta de destino precisa ser diferente da de origem."); return;
  }
  const lanc = {
    id: lancEditando || uid(), tipo,
    data: $("dl-data").value || hoje(), descricao, valor,
    categoria: tipo === "transferencia" ? "" : $("dl-categoria").value,
    contaId: $("dl-conta").value,
    destinoId: tipo === "transferencia" ? $("dl-destino").value : "",
    forma: tipo === "saida" ? $("dl-forma").value : "",
    origem: tipo === "entrada" ? $("dl-origem").value.trim() : "",
    dono: $("dl-dono").value, obs: $("dl-obs").value.trim()
  };
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  const i = dados().lancamentos.findIndex(x => x.id === lanc.id);
  if (i >= 0) dados().lancamentos[i] = lanc; else dados().lancamentos.push(lanc);
  window.fb.salvarDados();
  $("dlg-lancamento").close();
  redesenhar();
};
$("dl-excluir").onclick = () => {
  const l = lancamentos().find(x => x.id === lancEditando);
  if (!l || !confirm("Excluir o lançamento " + l.descricao + "?")) return;
  dados().lancamentos = lancamentos().filter(x => x.id !== l.id);
  window.fb.salvarDados();
  $("dlg-lancamento").close();
  redesenhar();
};

// ---- Backup ----
$("exportar").onclick = () => {
  const blob = new Blob([JSON.stringify({
    exportadoEm: new Date().toISOString(),
    contas: dados().contas, cartoes: dados().cartoes, lancamentos: lancamentos()
  }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "minhas-financas-backup-" + hoje() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
};

// ---- Estado geral ----
function redesenhar() { painel(); listaContas(); listaLancamentos(); listaCartoes(); }
document.addEventListener("fb-estado", () => {
  const e = window.fb.estado;
  $("carregando").hidden = e !== "iniciando" && e !== "carregando";
  $("carregando").textContent = e === "erro"
    ? "Não foi possível carregar (" + window.fb.erro + "). Confira se as regras do Firestore já foram publicadas."
    : "Carregando…";
  if (e === "erro") $("carregando").hidden = false;
  $("sem-login").hidden = e !== "sem-login";
  $("app").hidden = e !== "ok";
  if (e === "ok") redesenhar();
});
