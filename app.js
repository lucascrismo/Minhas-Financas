// Gestão Financeira — Finanças (painel, contas, cartões, lançamentos) + Lista de compras.
// Os dados vivem no Firestore (ver firebase.js); aqui só a tela e as regras de exibição.
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const hoje = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

const MOEDAS = { BRL: "R$", USD: "US$", EUR: "€" };
// v115: olhinho (oculta valores) e tema escuro (lua), preferencia no aparelho.
const prefLocal = (chave, valor) => { try { if (typeof localStorage === "undefined") return null;
  if (valor === undefined) return localStorage.getItem(chave);
  localStorage.setItem(chave, valor); } catch (e) {} return null; };
let valoresOcultos = prefLocal("valores-ocultos") === "1";
let temaEscuro = prefLocal("tema-escuro") === "1";
function aplicarOlhinhoTema() {
  if (document.body && document.body.classList) {
    document.body.classList.toggle("valores-ocultos", valoresOcultos);
    document.body.classList.toggle("tema-escuro", temaEscuro);
  }
  const olho = $("btn-olhinho"), lua = $("btn-tema");
  if (olho) { olho.textContent = valoresOcultos ? "🙈" : "👁️";
    olho.title = valoresOcultos ? "Mostrar valores" : "Ocultar valores";
    if (olho.setAttribute) { olho.setAttribute("aria-label", olho.title);
      olho.setAttribute("aria-pressed", valoresOcultos ? "true" : "false"); } }
  if (lua) { lua.textContent = temaEscuro ? "☀️" : "🌙";
    lua.title = temaEscuro ? "Tema claro" : "Tema escuro";
    if (lua.setAttribute) { lua.setAttribute("aria-label", lua.title);
      lua.setAttribute("aria-pressed", temaEscuro ? "true" : "false"); } }
}
function alternarOlhinho() {
  valoresOcultos = !valoresOcultos;
  prefLocal("valores-ocultos", valoresOcultos ? "1" : "0");
  aplicarOlhinhoTema();
  if ($("app") && !$("app").hidden) redesenhar();
}
function alternarTema() {
  temaEscuro = !temaEscuro;
  prefLocal("tema-escuro", temaEscuro ? "1" : "0");
  aplicarOlhinhoTema();
}
const TIPOS = {
  corrente: "Conta corrente", poupanca: "Poupança / investimento",
  internacional: "Conta internacional", beneficio: "Benefício (vale)",
  dinheiro: "Dinheiro em espécie", outro: "Outro"
};
function dinheiro(valor, moeda) {
  const simbolo = MOEDAS[moeda] || moeda || "R$";
  if (valoresOcultos) return simbolo + " ••••";
  const v = Number(valor) || 0;
  return simbolo + " " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
// v115: cor da bolinha da conta/cartao (banco conhecido ou paleta pelo nome)
const CORES_BANCO = [["santander","#ec0000"],["nubank","#820ad1"],["nomad","#b8860b"],
  ["sodexo","#e31837"],["pluxee","#e31837"],["inter","#ff7a00"],["caixa","#005ca9"],
  ["shopee","#ee4d2d"],["brasil","#c9a227"],["itau","#ec7000"],["bradesco","#cc092f"],
  ["c6","#444444"],["picpay","#21c25e"],["mercado pago","#009ee3"],["wise","#163300"]];
function corDoNome(nome) {
  const n = String(nome || "").toLowerCase();
  const achou = CORES_BANCO.find(([trecho]) => n.includes(trecho));
  if (achou) return achou[1];
  const paleta = ["#177a5b","#0a5cb8","#7c3aed","#db2777","#ea580c","#0891b2","#65a30d","#9333ea"];
  let h = 0; for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return paleta[h % paleta.length];
}
function dataBR(iso) {
  if (!iso) return "";
  const [a, m, d] = iso.split("-");
  return d + "/" + m + "/" + a;
}
const dados = () => window.fb.dados;
const podeEditar = () => !!window.fb.podeEditar;
// ---- Permissões por seção: "sem" (sem acesso), "ver" (só ver), "editar" ----
// O dono do espaço pode tudo. Convidado novo entra só vendo Painel e
// Lançamentos; o dono ajusta pessoa por pessoa na aba Dados.
const SECOES = [["painel","Painel"],["contas","Contas"],["lancamentos","Lançamentos"],["cartoes","Cartões"],["compromissos","Compromissos"],["transporte","Transporte"],["casa","Casa"],["dados","Dados"]];
// Módulos da tela inicial: Finanças usa as seções acima; Lista de compras
// tem permissão própria ("lista"), no mesmo sistema sem/ver/editar.
const PERMISSOES_GRADE = [...SECOES, ["lista", "Lista de compras"]];
const temAcessoFinancas = () => SECOES.some(([secao]) => podeVerSecao(secao));
const temAcessoLista = () => podeVerSecao("lista");
let moduloAtual = "inicio"; // inicio | financas | lista
const ehDonoEspaco = () => !!(window.fb.espaco && window.fb.espaco.ehDono);
function permissaoSecao(secao) {
  if (ehDonoEspaco()) return "editar";
  const v = (window.fb.permissoes || {})[secao];
  return v === "ver" || v === "editar" ? v : "sem";
}
const podeVerSecao = secao => permissaoSecao(secao) !== "sem";
const podeEditarSecao = secao => permissaoSecao(secao) === "editar";
// ---- Pessoas do espaço (genérico: quem convidar, entra com o próprio nome) ----
const meuEmail = () => ((window.fb.usuario && window.fb.usuario.email) || "").toLowerCase();
const membrosEmails = () => (window.fb.espaco && window.fb.espaco.membrosEmails) || (meuEmail() ? [meuEmail()] : []);
function nomeDaPessoa(email) {
  const perfil = (dados().perfis || {})[email];
  if (perfil && perfil.nome) return perfil.nome.split(" ")[0];
  if (email === meuEmail() && window.fb.usuario && window.fb.usuario.displayName)
    return window.fb.usuario.displayName.split(" ")[0];
  return (email || "").split("@")[0] || "Pessoa";
}
// Valores antigos (Lucas/Emily/Casal) viram: dono do espaço / outra pessoa / compartilhado
function donoNormalizado(dono) {
  if (!dono || dono === "Lucas") return (window.fb.espaco && window.fb.espaco.donoEmail) || meuEmail();
  if (dono === "Emily" || dono === "convidado") return membrosEmails().find(e => e !== ((window.fb.espaco || {}).donoEmail || meuEmail())) || "convidado";
  if (dono === "Casal") return "compartilhado";
  return dono;
}
function nomeDoDono(dono) {
  const d = donoNormalizado(dono);
  if (d === "compartilhado") return "Compartilhado";
  if (d === "convidado") return "Convidado";
  return nomeDaPessoa(d) + (d === meuEmail() ? " (eu)" : "");
}
function opcoesDono() {
  const temOutraPessoa = membrosEmails().some(e => e !== ((window.fb.espaco || {}).donoEmail || meuEmail()));
  return membrosEmails().map(e => `<option value="${esc(e)}">${esc(nomeDoDono(e))}</option>`).join("")
    + (temOutraPessoa ? "" : `<option value="convidado">Convidado (ainda não convidado)</option>`)
    + `<option value="compartilhado">Compartilhado</option>`;
}
function preencherDonos() {
  ["dc-dono", "dk-dono", "dl-dono", "dcomp-dono"].forEach(id => {
    const el = $(id); if (!el) return;
    const atual = donoNormalizado(el.value || meuEmail());
    el.innerHTML = opcoesDono();
    el.value = [...el.options].some(o => o.value === atual) ? atual : meuEmail();
  });
  const visao = $("visao");
  if (visao) {
    const atual = visao.value || "Todos";
    visao.innerHTML = `<option value="Todos">Todos somados</option>`
      + membrosEmails().map(e => `<option value="${esc(e)}">Só ${esc(nomeDoDono(e))}</option>`).join("")
      + (membrosEmails().length > 1 ? "" : `<option value="convidado">Só convidado</option>`)
      + `<option value="compartilhado">Só compartilhado</option>`;
    visao.value = [...visao.options].some(o => o.value === atual) ? atual : "Todos";
  }
}
const naVisao = (dono, visao) => !visao || visao === "Todos" || donoNormalizado(dono) === visao;

const lancamentos = () => dados().lancamentos || [];
// Pix no credito: destinoTipo "terceiros" = foi direto pra outra pessoa,
// nao entrou em conta nenhuma dele; sem o campo (legado) ou "minha" =
// entrou na conta dele e virou saldo positivo (conta no Entrou do mes).
function pixParaMinhaConta(l) { return !!l && l.tipo === "pix_credito" && l.destinoTipo !== "terceiros"; }
const contaPorId = id => dados().contas.find(c => c.id === id);
function saldosDaConta(conta) {
  if (Array.isArray(conta.saldos) && conta.saldos.length) return conta.saldos;
  return [{ moeda: conta.moeda || "BRL", saldoInicial: Number(conta.saldoInicial) || 0 }];
}
const moedasDaConta = conta => saldosDaConta(conta).map(s => s.moeda);
function saldoAtual(conta, moeda) {
  const m = moeda || (conta.moeda || moedasDaConta(conta)[0] || "BRL");
  const inicial = saldosDaConta(conta).find(s => s.moeda === m);
  let s = inicial ? Number(inicial.saldoInicial) || 0 : 0;
  lancamentos().forEach(l => {
    if (l.tipo === "cambio" && l.contaId === conta.id) {
      if (m === (l.moedaOrigem || "BRL") && !l.pagoCartaoId) s -= Number(l.valorOrigem) || 0;
      if (m === l.moedaDestino) s += Number(l.valor) || 0;
      return;
    }
    if ((l.moeda || "BRL") !== m) return;
    const v = Number(l.valor) || 0;
    if (l.tipo === "entrada" && l.contaId === conta.id) s += v;
    if (pixParaMinhaConta(l) && l.contaId === conta.id) s += v;
    if (l.tipo === "pagamento_pix" && l.contaId === conta.id) s -= v;
    if (l.tipo === "saida" && l.forma !== "credito" && l.contaId === conta.id) s -= v;
    if (l.tipo === "pagamento" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transporte_compra" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.destinoId === conta.id) s += v;
  });
  return s;
}
const mesAtual = () => hoje().slice(0, 7);
const compromissos = () => dados().compromissos || [];
// Compromisso mensal com mes de inicio (ex.: Luz dia 5 comecando em jan/2027):
// antes desse mes ele nao entra em previsto, dividas nem total do periodo.
// Sem o campo (cadastro antigo), vale sempre, como antes.
const compromissoValeNoMes = (c, mes) => (!c.mesInicio || !mes || mes >= c.mesInicio) && (!c.mesFim || !mes || mes <= c.mesFim);
const compromissoJaNaFatura = (c, mes, fim) => c.onde === "cartao" && lancamentos().some(l => l.compromissoId === c.id
  && l.tipo === "saida" && l.forma === "credito" && (!fim || (l.data || "") <= fim)
  && parcelasDoLancamento(l).some(pc => pc.mes === mes));
const cartaoPorId = id => dados().cartoes.find(k => k.id === id);
function somarMes(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
}
function mesBR(mes) {
  const [a, m] = (mes || "").split("-");
  const nomes = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
  return (nomes[Number(m) - 1] || m) + "/" + a;
}
function faturaDaCompra(cartao, data) {
  const [a, m, dia] = (data || hoje()).split("-").map(Number);
  let fecha = a + "-" + String(m).padStart(2, "0");
  if (dia > Number(cartao.fechamento)) fecha = somarMes(fecha, 1);
  return Number(cartao.vencimento) > Number(cartao.fechamento) ? fecha : somarMes(fecha, 1);
}
function parcelasDoLancamento(l) {
  const cartao = cartaoPorId(l.cartaoId);
  if (!cartao) return [];
  const n = Math.max(1, Number(l.parcelas) || 1);
  const inicio = l.faturaInicio || faturaDaCompra(cartao, l.data);
  const vp = Number(l.valorParcela) || (Number(l.valor) || 0) / n;
  return Array.from({ length: n }, (_, i) => ({ mes: somarMes(inicio, i), valor: vp, numero: i + 1, total: n }));
}
function faturasDoCartao(cartao, fim) {
  // Com fim, recalcula como estava naquela data: compras e pagamentos
  // posteriores ao fim nao entram (painel historico).
  const mapa = {};
  lancamentos().filter(l => l.tipo === "saida" && l.forma === "credito" && l.cartaoId === cartao.id && (!fim || (l.data || "") <= fim))
    .forEach(l => parcelasDoLancamento(l).forEach(pc => {
      mapa[pc.mes] = mapa[pc.mes] || { mes: pc.mes, total: 0, pago: 0 };
      mapa[pc.mes].total += pc.valor;
    }));
  lancamentos().filter(l => l.tipo === "pix_credito" && l.cartaoId === cartao.id && (!fim || (l.data || "") <= fim))
    .forEach(l => { for (let i=0;i<(Number(l.parcelas)||1);i++){ const mes=somarMes(l.faturaInicio||mesAtual(),i); mapa[mes]=mapa[mes]||{mes,total:0,pago:0}; mapa[mes].total += Number(l.valorParcela)||0; } });
  lancamentos().filter(l => l.tipo === "estorno" && l.cartaoId === cartao.id && (!fim || (l.data || "") <= fim))
    .forEach(l => {
      mapa[l.faturaMes] = mapa[l.faturaMes] || { mes: l.faturaMes, total: 0, pago: 0 };
      mapa[l.faturaMes].total -= Number(l.valor) || 0;
    });
  lancamentos().filter(l => l.tipo === "pagamento" && l.cartaoId === cartao.id && (!fim || (l.data || "") <= fim))
    .forEach(l => {
      mapa[l.faturaMes] = mapa[l.faturaMes] || { mes: l.faturaMes, total: 0, pago: 0 };
      mapa[l.faturaMes].pago += Number(l.valor) || 0;
    });
  // Credito extra tem origem: manual/pagamento a maior e adiantamento;
  // estorno maior que a fatura so cancela compra, nao e adiantamento.
  // Separar as origens evita inflar o grafico de limites com estorno.
  const pools = { adiant: Number(cartao.creditoExtra) || 0, estorno: 0 };
  const ordenadas = Object.values(mapa).sort((a, b) => a.mes.localeCompare(b.mes));
  ordenadas.forEach(f => {
    if (f.total < 0) { pools.estorno += -f.total; f.total = 0; }
    if (f.pago > f.total) { pools.adiant += f.pago - f.total; f.pago = f.total; }
  });
  return ordenadas.map(f => {
    const bruto = Math.max(0, f.total - f.pago);
    const abatidoEstorno = Math.min(pools.estorno, bruto); pools.estorno -= abatidoEstorno;
    const abatidoAdiant = Math.min(pools.adiant, bruto - abatidoEstorno); pools.adiant -= abatidoAdiant;
    const abatido = abatidoEstorno + abatidoAdiant;
    return { ...f, abatido, abatidoAdiant, falta: bruto - abatido,
      extraRestante: pools.adiant + pools.estorno, extraRestanteAdiant: pools.adiant };
  });
}
const saldoDevedor = cartao => faturasDoCartao(cartao).reduce((s, f) => s + f.falta, 0);
function limiteDisponivelAtual(cartao) {
  if (cartao.limiteDisponivel == null) return null;
  if (cartao.devedorBase == null) return Number(cartao.limiteDisponivel) || 0;
  // Base informada pelo app do banco, ajustada pelo que mudou desde então:
  // compra nova aumenta o devedor e desconta; pagamento e crédito extra
  // reduzem o devedor líquido / sobram como extra e liberam limite.
  const variacaoDevedor = saldoDevedor(cartao) - (Number(cartao.devedorBase) || 0);
  const variacaoExtra = creditoExtraRestante(cartao) - (Number(cartao.extraBase) || 0);
  return (Number(cartao.limiteDisponivel) || 0) - variacaoDevedor + variacaoExtra;
}

function textoDisponivel(k) {
  // Disponível nunca aparece negativo: se os lançamentos passam do limite,
  // mostra zero e avisa quanto passou, pra conferir parcela/crédito extra.
  if (k.limiteDisponivel != null) {
    const atual = limiteDisponivelAtual(k);
    const estimado = (Number(k.limite) || 0) - saldoDevedor(k) + creditoExtraRestante(k);
    if (atual < 0 && estimado > 0) return ` · <strong>disponível hoje ${dinheiro(estimado, "BRL")}</strong> (estimado pelos lançamentos: a base do app do banco${k.limiteDisponivelData ? " de " + dataBR(k.limiteDisponivelData) : ""} ficou desatualizada; ao editar o cartão, informe o disponível atual do app pra recalibrar)`;
    return ` · <strong>disponível hoje ${dinheiro(Math.max(0, atual), "BRL")}</strong> (base do app do banco${k.limiteDisponivelData ? " em " + dataBR(k.limiteDisponivelData) : ""}, ajustado por compras, pagamentos e crédito extra restante${atual < 0 ? "; pelos lançamentos passou " + dinheiro(-atual, "BRL") + " do disponível: confira parcelas/crédito extra ou atualize a base pelo app" : ""})`;
  }
  if (!k.limite) return "";
  const estimado = (Number(k.limite) || 0) - saldoDevedor(k) + creditoExtraRestante(k);
  if (estimado >= 0) return ` · disponível estimado pelos lançamentos ${dinheiro(estimado, "BRL")}`;
  return ` · <strong>disponível hoje ${dinheiro(0, "BRL")}</strong> (lançamentos ${dinheiro(-estimado, "BRL")} acima do limite total: confira parcelas e crédito extra, ou informe o disponível do app do banco ao editar o cartão)`;
}
function creditoExtraRestante(cartao) {
  const faturas = faturasDoCartao(cartao);
  if (faturas.length) return faturas[faturas.length - 1].extraRestante || 0;
  return Number(cartao.creditoExtra) || 0;
}

function totaisDoMes(mes, visao) {
  // Visao de caixa do mes: so entra/sai o que mexeu nas contas.
  // Compra no credito NAO sai agora (vai pra fatura futura) e pagamento
  // de fatura sai no mes em que foi pago.
  let entrou = 0, saiu = 0, credito = 0;
  lancamentos().filter(l => (l.data || "").startsWith(mes)).forEach(l => {
    if (!naVisao(l.dono, visao)) return;
    const conta = contaPorId(l.contaId);
    // Vale (Sodexo) tem visao separada: recarga nao e "entrou" e gasto no vale nao e "saiu das contas"
    if (contaVale(conta) && (l.tipo === "entrada" || l.tipo === "saida" || l.tipo === "pix_credito")) return;
    if (l.tipo !== "transporte_uso" && l.forma !== "credito" && (l.moeda || (conta ? conta.moeda : "BRL")) !== "BRL") return;
    if (l.tipo === "entrada" || pixParaMinhaConta(l)) entrou += Number(l.valor) || 0;
    if (l.tipo === "saida" && l.forma === "credito") credito += Number(l.valor) || 0;
    if (l.tipo === "saida" && l.forma !== "credito") saiu += Number(l.valor) || 0;
    if (l.tipo === "pagamento" || l.tipo === "pagamento_pix") saiu += Number(l.valor) || 0;
    if (l.tipo === "transporte_compra") saiu += Number(l.valor) || 0;
    if (l.tipo === "cambio" && !l.pagoCartaoId) saiu += Number(l.taxaValor) || 0;
    if (l.tipo === "transporte_uso") { /* uso desconta so do saldo Urbs, nao do saiu do mes */ }
  });
  return { entrou, saiu, credito, sobrou: entrou - saiu };
}

// ---- Abas ----
document.querySelectorAll(".abas button").forEach(b => {
  b.onclick = () => {
    document.querySelectorAll(".abas button").forEach(x => x.classList.toggle("ativa", x === b));
    SECOES.forEach(([a]) => { $("aba-" + a).hidden = a !== b.dataset.aba; });
  };
});
$("btn-entrar").onclick = () => window.fb.entrar();


const CORES_CATEGORIA = { "Transporte":"#f59e0b", "Alimentação":"#ef4444", "Mercado":"#22c55e", "Moradia":"#8b5cf6", "Contas e boletos":"#06b6d4", "Saúde":"#ec4899", "Lazer":"#f97316", "Viagem":"#3b82f6", "Assinaturas":"#a855f7", "Compras":"#eab308", "Educação":"#14b8a6", "Outros":"#94a3b8" };
function gastosPorCategoria() {
  const mapa = {}, periodo = periodoSelecionado(), visao = $("visao").value;
  const mesSel = periodo.fim ? periodo.fim.slice(0, 7) : mesAtual();
  const futuro = mesSel > mesAtual();
  let fatorCredito = 1;
  if (futuro) {
    const totalParc = lancamentos().filter(l => l.tipo === "saida" && l.forma === "credito" && naVisao(l.dono, visao)).reduce((s2,l)=>s2+parcelasDoLancamento(l).filter(p=>p.mes===mesSel).reduce((s3,p)=>s3+p.valor,0),0);
    const cobrado = dados().cartoes.filter(k=>naVisao(k.dono,visao)).reduce((s2,k)=>s2+faturasDoCartao(k).filter(f=>f.mes===mesSel).reduce((s3,f)=>s3+Math.max(0,f.falta),0),0);
    if (totalParc > 0) fatorCredito = cobrado / totalParc;
  }
  lancamentos().forEach(l => {
    if (!naVisao(l.dono, visao)) return;
    if (l.tipo !== "saida" && l.tipo !== "transporte_compra") return;
    if (l.forma === "vale") return;
    const cat = l.categoria || "Outros";
    if (futuro && l.tipo === "saida" && l.forma === "credito") {
      parcelasDoLancamento(l).filter(p => p.mes === mesSel).forEach(p => { mapa[cat] = (mapa[cat] || 0) + p.valor * fatorCredito; });
      return;
    }
    if (!periodo.teste(l.data || "")) return;
    mapa[cat] = (mapa[cat] || 0) + (Number(l.valor) || 0);
  });
  if (futuro) compromissos().filter(c => naVisao(c.dono, visao) && c.ativo !== false && c.onde !== "embutido" && compromissoValeNoMes(c, mesSel))
    .forEach(c => {
      if (compromissoJaNaFatura(c, mesSel)) return;
      const v = c.tipo === "divida" ? Math.min(Number(c.valor) || 0, Number(c.totalDevido) || 0) : Number(c.valor) || 0;
      if (v <= 0.004) return;
      const cat = "Contas e boletos";
      mapa[cat] = (mapa[cat] || 0) + v;
    });
  return Object.entries(mapa).map(([nome, valor]) => ({ nome, valor })).sort((x, y) => y.valor - x.valor);
}
function renderCategorias() {
  const caixa = $("grafico-categorias"); if (!caixa) return;
  const cats = gastosPorCategoria();
  const total = cats.reduce((s, c) => s + c.valor, 0);
  if (!total) { caixa.innerHTML = '<p class="vazio">Sem gastos no período escolhido.</p>'; return; }
  const R = 70, C = 2 * Math.PI * R; let acumulado = 0;
  const fatias = cats.map(c => {
    const frac = c.valor / total, cor = CORES_CATEGORIA[c.nome] || "#94a3b8";
    const arco = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${cor}" stroke-width="34" stroke-dasharray="${(frac * C).toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-acumulado * C).toFixed(1)}" transform="rotate(-90 90 90)"/>`;
    acumulado += frac; return arco;
  }).join("");
  const maior = cats[0];
  caixa.innerHTML = `<div class="categorias-wrap">
    <svg viewBox="0 0 180 180" class="rosca-categorias" role="img" aria-label="Gastos por categoria">${fatias}
      <text x="90" y="84" text-anchor="middle" class="rosca-total">${dinheiro(total, "BRL")}</text>
      <text x="90" y="104" text-anchor="middle" class="rosca-rotulo">em gastos</text></svg>
    <div class="categorias-lista">${cats.map(c => {
      const pct = Math.round(c.valor / total * 100), cor = CORES_CATEGORIA[c.nome] || "#94a3b8";
      return `<div class="categoria-linha clicavel" data-categoria="${esc(c.nome)}" title="Clique para ver os lançamentos de ${esc(c.nome)}"><span class="categoria-ponto" style="background:${cor}"></span><span class="categoria-nome">${esc(c.nome)}</span><span class="categoria-barra"><i style="width:${pct}%;background:${cor}"></i></span><strong>${dinheiro(c.valor, "BRL")}</strong><span class="categoria-pct">${pct}%</span></div>`;
    }).join("")}
    <p class="vazio">Maior gasto: <strong>${esc(maior.nome)}</strong>, ${dinheiro(maior.valor, "BRL")} (${Math.round(maior.valor / total * 100)}% de tudo).</p></div></div>`;
  if (caixa.querySelectorAll) caixa.querySelectorAll(".categoria-linha").forEach(el => { el.onclick = () => detalheCategoria(el.dataset.categoria); });
}
function detalheCategoria(nome) {
  const periodo = periodoSelecionado(), visao = $("visao").value;
  const mesSel = periodo.fim ? periodo.fim.slice(0, 7) : mesAtual();
  if (mesSel > mesAtual()) {
    const itensF = [];
    lancamentos().filter(l => naVisao(l.dono, visao) && (l.categoria || "Outros") === nome && l.tipo === "saida" && l.forma === "credito")
      .forEach(l => parcelasDoLancamento(l).filter(p => p.mes === mesSel).forEach(p => {
        const cartao = cartaoPorId(l.cartaoId);
        itensF.push({ nome: l.descricao || nome, detalhe: "parcela em " + mesBR(mesSel) + " · cartão " + (cartao ? cartao.nome : "") + ((Number(l.parcelas) || 1) > 1 ? " · " + l.parcelas + "x" : " · à vista"), valor: -p.valor });
      }));
    compromissos().filter(c => naVisao(c.dono, visao) && c.ativo !== false && compromissoValeNoMes(c, mesSel))
      .forEach(c => {
        const cat = c.tipo === "assinatura" ? "Assinaturas" : "Contas e boletos";
        if (cat !== nome) return;
        if (c.onde === "embutido") return;
        if (compromissoJaNaFatura(c, mesSel)) return;
        const v = c.tipo === "divida" ? Math.min(Number(c.valor) || 0, Number(c.totalDevido) || 0) : Number(c.valor) || 0;
        if (v > 0.004) itensF.push({ nome: c.nome, detalhe: "previsto em " + mesBR(mesSel) + (c.dia ? " · dia " + c.dia : "") + (c.onde === "embutido" ? " · embutido em " + (c.embutidoEm || "outra fatura") : ""), valor: -v });
      });
    itensF.sort((x, y) => x.valor - y.valor);
    const totalF = itensF.reduce((s2, i) => s2 - i.valor, 0);
    abrirDetalhePainel("Gastos em " + nome + " em " + mesBR(mesSel), itensF, "Total previsto no mês: " + dinheiro(totalF, "BRL") + " em " + itensF.length + " item(ns).", "Nenhum item previsto nesta categoria neste mês.");
    return;
  }
  const itens = lancamentos()
    .filter(l => periodo.teste(l.data || "") && naVisao(l.dono, visao) && (l.categoria || "Outros") === nome && (l.tipo === "saida" || l.tipo === "transporte_compra") && l.forma !== "vale")
    .sort((x, y) => String(y.data || "").localeCompare(String(x.data || "")) || (Number(y.criadoEm) || 0) - (Number(x.criadoEm) || 0))
    .map(l => {
      const cartao = cartaoPorId(l.cartaoId), conta = contaPorId(l.contaId);
      const onde = l.forma === "credito" && cartao ? "cartão " + cartao.nome + ((Number(l.parcelas) || 1) > 1 ? " · " + l.parcelas + "x de " + dinheiro(l.valorParcela, "BRL") : " · à vista") + " · fatura de " + mesBR(l.faturaInicio || faturaDaCompra(cartao, l.data))
        : l.tipo === "transporte_uso" ? "saldo Urbs"
        : (conta ? "conta " + conta.nome : "") + (l.forma ? " · " + l.forma : "");
      return { nome: l.descricao || nome, detalhe: dataBR(l.data) + " · " + onde, valor: -(Number(l.valor) || 0) };
    });
  const total = itens.reduce((s, i) => s - i.valor, 0);
  abrirDetalhePainel("Gastos em " + nome, itens, "Total no período: " + dinheiro(total, "BRL") + " em " + itens.length + " lançamento(s), do mais recente pro mais antigo.", "Nenhum lançamento nesta categoria no período.");
}

// ---- Painel ----
$("visao").onchange = () => painel();


function corSugerida(nome) {
  const n = String(nome || "").toLowerCase();
  if (n.includes("santander")) return "#e30613";
  if (n.includes("nubank")) return "#820ad1";
  if (n.includes("nomad")) return "#f5c518";
  return "#0b6e4f";
}
function adiantamentoTotal(k) {
  // Tudo que entrou como crédito extra: o que já abateu faturas + o que ainda sobra.
  const fs = faturasDoCartao(k);
  if (!fs.length) return Number(k.creditoExtra) || 0;
  return fs.reduce((s, f) => s + (f.abatidoAdiant || 0), 0) + (fs[fs.length - 1].extraRestanteAdiant || 0);
}
function disponivelExibido(k) {
  const estimado = (Number(k.limite) || 0) - saldoDevedor(k) + creditoExtraRestante(k);
  if (k.limiteDisponivel != null) {
    const atual = limiteDisponivelAtual(k);
    // Base do app desatualizada (lançamentos antigos já estavam nela e
    // descontaram de novo, zerando o disponível mesmo sobrando limite):
    // usa o estimado pelos lançamentos até a base ser atualizada ao editar.
    if (atual < 0 && estimado > 0) return estimado;
    return Math.max(0, atual);
  }
  return Math.max(0, estimado);
}
function graficoCartoes(visao, fim) {
  const cartoes = dados().cartoes.filter(k => naVisao(k.dono, visao));
  if (!cartoes.length) {
    $("grafico-cartoes").innerHTML = `<p class="vazio">Nenhum cartão cadastrado ainda.</p>`;
    return;
  }
  const aviso = fim && fim < hoje() ? `<p class="vazio">Limites pelo cadastro de hoje; o restante do painel está como no fim do período escolhido.</p>` : "";
  $("grafico-cartoes").innerHTML = aviso + `<div class="pizzas">` + cartoes.map(k => {
    const limite = Number(k.limite) || 0;
    const adiantamento = adiantamentoTotal(k);
    const total = limite + adiantamento;
    let restante = disponivelExibido(k);
    if (fim && fim.slice(0, 7) > mesAtual()) {
      const mesSel = fim.slice(0, 7);
      const futuroDev = faturasDoCartao(k).filter(f => f.mes > mesSel).reduce((s2, f) => s2 + Math.max(0, f.falta), 0);
      restante = Math.max(0, total - futuroDev);
    }
    const usado = Math.max(0, total - restante);
    const cor = k.cor || corSugerida(k.nome);
    const pct = total > 0 ? Math.min(100, usado / total * 100) : 0;
    const circ = 2 * Math.PI * 52;
    const arco = circ * pct / 100;
    const gid = "grad-" + String(k.id).replace(/[^a-zA-Z0-9]/g, "");
    return `<div class="pizza-cartao clicavel" data-pizza-cartao="${esc(k.id)}" title="Clique para ver os lançamentos do ${esc(k.nome)}">
      <div class="pizza-nome">${esc(k.nome)} <span class="chip">${esc(nomeDoDono(k.dono))}</span></div>
      <svg class="pizza" viewBox="0 0 140 140" role="img" aria-label="${esc(k.nome)}: ${pct.toFixed(0)}% do limite utilizado">
        <defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${esc(cor)}"/><stop offset="100%" stop-color="${esc(cor)}" stop-opacity="0.55"/>
        </linearGradient></defs>
        <ellipse cx="70" cy="128" rx="46" ry="7" fill="rgba(0,0,0,0.14)"/>
        <circle cx="70" cy="68" r="52" fill="none" stroke="color-mix(in srgb, ${esc(cor)} 18%, white)" stroke-width="26"/>
        <circle cx="70" cy="68" r="52" fill="none" stroke="url(#${gid})" stroke-width="26" stroke-linecap="round"
          stroke-dasharray="${arco.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 70 68)"/>
        <circle cx="70" cy="68" r="39" fill="white"/>
        <text x="70" y="66" text-anchor="middle" class="pizza-pct">${pct.toFixed(0)}%</text>
        <text x="70" y="84" text-anchor="middle" class="pizza-sub">utilizado</text>
      </svg>
      <div class="pizza-valores">
        <span>utilizado <strong>${dinheiro(usado, "BRL")}</strong></span>
        <span>disponível <strong>${dinheiro(restante, "BRL")}</strong></span>
        <small>limite total ${dinheiro(limite, "BRL")}${adiantamento > 0.004 ? " · com adiantamento " + dinheiro(total, "BRL") : ""}</small>
      </div>
    </div>`;
  }).join("") + `</div>`;
  const caixa = $("grafico-cartoes");
  if (caixa.querySelectorAll) caixa.querySelectorAll(".pizza-cartao").forEach(el => {
    el.onclick = () => { if (!organizandoPainel) detalheCartao(el.dataset.pizzaCartao); };
  });
}
function detalheCartao(cartaoId) {
  const k = cartaoPorId(cartaoId); if (!k) return;
  const itens = lancamentos()
    .filter(l => l.cartaoId === k.id && (l.forma === "credito" || l.tipo === "estorno" || l.tipo === "pagamento"))
    .sort((x, y) => String(y.data || "").localeCompare(String(x.data || "")) || (Number(y.criadoEm) || 0) - (Number(x.criadoEm) || 0))
    .map(l => ({
      nome: l.descricao || (l.tipo === "pagamento" ? "Pagamento de fatura" : l.tipo === "estorno" ? "Estorno" : "Compra"),
      detalhe: dataBR(l.data) + (l.tipo === "pagamento" ? " · pagamento da fatura de " + mesBR(l.faturaMes)
        : l.tipo === "estorno" ? " · estorno na fatura de " + mesBR(l.faturaMes)
        : " · " + (l.categoria || "") + ((Number(l.parcelas) || 1) > 1 ? " · " + l.parcelas + "x de " + dinheiro(l.valorParcela, "BRL") : " · à vista") + " · fatura de " + mesBR(l.faturaInicio || faturaDaCompra(k, l.data))),
      valor: (l.tipo === "estorno" || l.tipo === "pagamento") ? Number(l.valor) || 0 : -(Number(l.valor) || 0)
    }));
  abrirDetalhePainel("Lançamentos do " + k.nome, itens,
    "Saldo devedor " + dinheiro(saldoDevedor(k), "BRL") + " · limite total " + dinheiro(k.limite, "BRL") + " · disponível " + dinheiro(disponivelExibido(k), "BRL") + ". Compras aparecem negativas; estornos e pagamentos, positivos.",
    "Nenhum lançamento neste cartão ainda.");
}
const contaReservada = c => !!c.reservado;
function saldoDisponivel(visao, moeda = "BRL") {
  return dados().contas.filter(c => naVisao(c.dono, visao) && !contaReservada(c))
    .reduce((s, c) => s + (moedasDaConta(c).includes(moeda) ? saldoAtual(c, moeda) : 0), 0);
}
function pixCreditos() { return lancamentos().filter(l => l.tipo === "pix_credito"); }
function pixRestante(l) {
  const pago = lancamentos().filter(x => x.tipo === "pagamento_pix" && x.pixId === l.id)
    .reduce((s, x) => s + (Number(x.valor) || 0), 0);
  return Math.max(0, (Number(l.totalPagar) || 0) - pago);
}
function pixParcelaNoMes(l, mes, fim) {
  const n = Math.max(1, Number(l.parcelas) || 1);
  const inicio = l.faturaInicio || mesAtual();
  if (mes < inicio) return 0;
  if (fim && (l.data || "") > fim) return 0;
  // Parcelas vencidas ate o mes, menos o ja pago: atraso acumula no
  // previsto e parcela paga adiantada nao e cobrada de novo. Com fim,
  // so pagamentos ate aquela data contam (painel historico).
  let vencidas = 0;
  for (let i = 0; i < n; i++) if (somarMes(inicio, i) <= mes) vencidas++;
  const pago = fim
    ? lancamentos().filter(x => x.tipo === "pagamento_pix" && x.pixId === l.id && (x.data || "") <= fim)
        .reduce((s, x) => s + (Number(x.valor) || 0), 0)
    : (Number(l.totalPagar) || 0) - pixRestante(l);
  const restante = Math.max(0, (Number(l.totalPagar) || 0) - pago);
  const devidoAteMes = vencidas * (Number(l.valorParcela) || 0) - pago;
  return Math.max(0, Math.min(devidoAteMes, restante));
}
function parseValorBR(texto) {
  const t = String(texto || "").trim().replace(/\s/g, "");
  if (!t) return 0;
  if (t.includes(",")) return Number(t.replace(/\./g, "").replace(",", ".")) || 0;
  return Number(t) || 0; // "140.00" e decimal, nao 14000
}

const CASA_GRUPOS = [
  ["Entrada e compra", ["Entrada (sinal)", "Entrada parcelada com a construtora", "Balão mensal", "Balão anual / reforço", "FGTS utilizado (referência)"]],
  ["Financiamento Caixa (MCMV)", ["Parcela do financiamento Caixa", "Seguro habitacional (MIP/DFI)", "Taxa de administração do contrato"]],
  ["Financiamento construtora", ["Parcela do financiamento construtora", "Correção / juros do saldo com a construtora"]],
  ["Durante a obra", ["Juros de obra (evolução de obra)", "Taxa de evolução / vistoria"]],
  ["Documentação", ["ITBI", "Registro em cartório", "Escritura", "Avaliação do imóvel", "Certidões e taxas"]],
  ["Depois da entrega", ["Condomínio", "IPTU (mensalizado)", "Seguro residencial", "Mudança e instalação"]]
];
function itensCasa() {
  if (!Array.isArray(dados().casa)) dados().casa = [];
  return dados().casa;
}
function valorCasa(nome) {
  const it = itensCasa().find(x => x.nome === nome);
  return it ? Number(it.mensal) || 0 : 0;
}
function totalCasaMensal() {
  return itensCasa().reduce((s, x) => s + (Number(x.mensal) || 0), 0);
}
function renderCasa() {
  const caixa = $("lista-casa"); if (!caixa) return;
  caixa.innerHTML = CASA_GRUPOS.map(([grupo, nomes]) =>
    `<h3>${esc(grupo)}</h3>` + nomes.map(nome => {
      const it = itensCasa().find(x => x.nome === nome) || {};
      return `<div class="item"><div><span class="nome">${esc(nome)}</span></div><div class="direita"><input data-casa="${esc(nome)}" type="number" step="0.01" min="0" inputmode="decimal" value="${Number(it.mensal) || 0}" ${podeEditarSecao("casa") ? "" : "disabled"}></div></div>`;
    }).join("")
  ).join("") + `<p><strong>Total mensal da casa: ${dinheiro(totalCasaMensal(), "BRL")}</strong> — soma nas contas previstas quando maior que zero.</p>`;
  const btnSalvarCasa = $("salvar-casa"); if (btnSalvarCasa) btnSalvarCasa.disabled = !podeEditarSecao("casa");
}
// Receitas previstas que cobrem as contas de `mes`: tudo que ainda esta
// previsto pra cair ate o fim daquele mes (salario de jan cobre jan;
// prevista de fev nao cobre jan). Ao confirmar, vira entrada e sai daqui,
// entao nunca conta duas vezes com o saldo.
function receitasPrevistasAte(mes, visao) {
  const itens = lancamentos().filter(l => l.tipo === "entrada_prevista" && naVisao(l.dono, visao)
    && String(l.data || "").slice(0, 7) <= mes)
    .sort((a, b) => String(a.data || "").localeCompare(String(b.data || "")));
  return { itens, total: itens.reduce((s2, l) => s2 + (Number(l.valor) || 0), 0) };
}
function previstoMes(mes, visao, fim) {
  let total = 0; const partes = []; const itens = [];
  dados().cartoes.filter(k => naVisao(k.dono, visao)).forEach(k => {
    faturasDoCartao(k, fim).filter(f => f.mes === mes && f.falta > 0.004).forEach(f => {
      total += f.falta; partes.push(`fatura ${k.nome} ${dinheiro(f.falta, "BRL")}`); itens.push({ nome: "Fatura " + k.nome, detalhe: "cartão de crédito · vence dia " + (k.vencimento || "?"), valor: f.falta });
    });
  });
  compromissos().filter(c => naVisao(c.dono, visao) && c.ativo !== false && c.onde !== "embutido" && compromissoValeNoMes(c, mes))
    .forEach(c => {
      // Divida quitada nao entra; compromisso no cartao ja lancado na fatura
      // do mes ja esta na fatura acima, nao conta duas vezes.
      if (c.tipo === "divida" && (Number(c.totalDevido) || 0) <= 0.004) return;
      if (compromissoJaNaFatura(c, mes, fim)) return;
      const v = c.tipo === "divida" ? Math.min(Number(c.valor) || 0, Number(c.totalDevido) || 0) : Number(c.valor) || 0;
      if (v > 0.004) { total += v; partes.push(`${c.nome} ${dinheiro(v, "BRL")}`); itens.push({ nome: c.nome, detalhe: (TIPOS_COMP[c.tipo] || c.tipo) + (c.dia ? " · dia " + c.dia : "") + (c.onde === "cartao" ? " · no cartão " + ((cartaoPorId(c.cartaoId) || {}).nome || "") : c.onde === "conta" ? " · conta " + ((contaPorId(c.contaId) || {}).nome || "") : ""), valor: v }); }
    });
  itensCasa().forEach(x => { const v = Number(x.mensal) || 0; if (v > 0.004) { total += v; partes.push(`Casa: ${x.nome} ${dinheiro(v, "BRL")}`); itens.push({ nome: "Casa: " + x.nome, detalhe: "aba Casa", valor: v }); } });
  pixCreditos().filter(l => naVisao(l.dono, visao) && !l.cartaoId).forEach(l => {
    const v = pixParcelaNoMes(l, mes, fim);
    if (v > 0.004) { total += v; partes.push(`Pix no crédito ${dinheiro(v, "BRL")}`); itens.push({ nome: l.descricao || "Pix no crédito", detalhe: "parcela do Pix no crédito", valor: v }); }
  });
  return { total, partes, itens: itens.sort((a, b) => b.valor - a.valor) };
}


// Desenho do card "Dividas e contas a pagar" (sem dupla contagem):
//  - dividas/acordos: total ainda devido (estoque da divida);
//  - boletos/contas do MES de referencia: o valor daquele mes (fluxo do mes),
//    respeitando mesInicio, fora embutido e fora o que ja esta na fatura do
//    cartao daquele mes (esse ja aparece em Faturas a pagar/previsto);
//  - assinaturas ficam no card proprio; Pix no credito fica em Faturas a
//    pagar; Contas previstas e o mes SEGUINTE, entao nao duplica com este.
function dividasEContasDoMes(mes, visao, fim) {
  const itens = [];
  let totalDividas = 0, totalBoletos = 0;
  compromissos().filter(c => naVisao(c.dono, visao) && c.ativo !== false && compromissoValeNoMes(c, mes))
    .forEach(c => {
      if (c.tipo === "divida") {
        const v = Math.min(Number(c.valor) || 0, Math.max(0, Number(c.totalDevido) || 0));
        if (v > 0.004) { totalDividas += v; itens.push({ nome: c.nome, detalhe: "Dívida / acordo · parcela de " + mesBR(mes) + (c.dia ? " · dia " + c.dia : "") + " · ainda deve " + dinheiro(c.totalDevido, "BRL") + " no total", valor: v, grupo: "Dívidas e acordos (parcela do mês)" }); }
      } else if ((c.tipo === "boleto" || c.tipo === "assinatura") && c.onde !== "embutido" && !compromissoJaNaFatura(c, mes, fim)) {
        const v = Number(c.valor) || 0;
        if (v > 0.004) { totalBoletos += v; itens.push({ nome: c.nome, detalhe: "Boleto / conta de " + mesBR(mes) + (c.dia ? " · vence dia " + c.dia : "") + (c.onde === "cartao" ? " · no cartão " + ((cartaoPorId(c.cartaoId) || {}).nome || "") : " · conta " + ((contaPorId(c.contaId) || {}).nome || "")), valor: v, grupo: (c.tipo === "assinatura" ? "Assinaturas de " : "Boletos e contas de ") + mesBR(mes) }); }
      }
    });
  itens.sort((a, b) => a.grupo.localeCompare(b.grupo) || b.valor - a.valor);
  return { total: totalDividas + totalBoletos, totalDividas, totalBoletos, itens };
}
// Dialogo generico de detalhamento de quadrante (reusa o das previstas).
// Detalhe aninhado (ex.: lista de cartoes -> lancamentos de um cartao)
// guarda o nivel anterior na pilha e mostra "Voltar" (v98).
let pilhaDetalhePainel = [];
let detalhePainelAtual = null;
function abrirDetalhePainel(titulo, itens, resumo, vazio, opcoes) {
  if (opcoes && opcoes.aninhado && detalhePainelAtual) pilhaDetalhePainel.push(detalhePainelAtual);
  else if (!opcoes || !opcoes.mantendoPilha) pilhaDetalhePainel = [];
  detalhePainelAtual = { titulo, itens, resumo, vazio };
  $("dpr-titulo").textContent = titulo;
  const btnVoltar = $("dpr-voltar");
  if (btnVoltar) {
    btnVoltar.hidden = !pilhaDetalhePainel.length;
    btnVoltar.onclick = () => {
      const anterior = pilhaDetalhePainel.pop();
      if (anterior) abrirDetalhePainel(anterior.titulo, anterior.itens, anterior.resumo, anterior.vazio, { mantendoPilha: true });
    };
  }
  // Item com cartaoId+mesFatura (fatura de um cartao) e clicavel: abre
  // os lancamentos detalhados daquele cartao no mes (v97, 2o nivel).
  $("dpr-lista").innerHTML = itens && itens.length ? itens.map(i => `
      <div class="item${i.cartaoId && i.mesFatura ? " clicavel" : ""}"${i.cartaoId && i.mesFatura ? ` data-fatura-detalhe="${esc(i.cartaoId)}|${esc(i.mesFatura)}" tabindex="0" role="button" title="Clique para ver os lançamentos deste cartão"` : ""}><div><span class="nome">${esc(i.nome)}</span><small>${esc(i.detalhe || "")}</small></div>
      <div class="direita"><span class="saldo">${i.valor == null ? "" : dinheiro(i.valor, i.moeda || "BRL")}</span></div></div>`).join("")
    : `<p class="vazio">${esc(vazio || "Nada por aqui neste período.")}</p>`;
  if ($("dpr-lista").querySelectorAll) [...$("dpr-lista").querySelectorAll("[data-fatura-detalhe]")].forEach(elF => {
    const abrir = () => { const [cartaoId, mes] = elF.dataset.faturaDetalhe.split("|"); detalheFatura(cartaoId, mes, { aninhado: true }); };
    elF.onclick = abrir;
    elF.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrir(); } };
  });
  $("dpr-resumo").textContent = resumo || "";
  const dlg = $("dlg-previsto");
  if (!dlg.open) dlg.showModal();
}
function fecharDetalhePainel() {
  pilhaDetalhePainel = [];
  detalhePainelAtual = null;
  $("dlg-previsto").close();
}
function saldoAte(conta, moeda, fim) {
  const inicial = saldosDaConta(conta).find(s => s.moeda === moeda);
  // Antes da data do saldo inicial a conta ainda nao existia no site: zero.
  // Depois, mesma regra do saldo atual (inicial + lancamentos ate o fim),
  // pra painel e aba Contas nunca mostrarem saldos diferentes.
  if (conta.dataSaldo && conta.dataSaldo > fim) return 0;
  let s = inicial ? Number(inicial.saldoInicial) || 0 : 0;
  lancamentos().filter(l => (l.data || "") <= fim).forEach(l => {
    const v = Number(l.valor) || 0;
    if (l.tipo === "cambio" && l.contaId === conta.id) {
      if (moeda === (l.moedaOrigem || "BRL") && !l.pagoCartaoId) s -= Number(l.valorOrigem) || 0;
      if (moeda === l.moedaDestino) s += v;
      return;
    }
    if ((l.moeda || "BRL") !== moeda) return;
    if ((l.tipo === "entrada" || pixParaMinhaConta(l)) && l.contaId === conta.id) s += v;
    if (l.tipo === "saida" && l.forma !== "credito" && l.contaId === conta.id) s -= v;
    if ((l.tipo === "pagamento" || l.tipo === "pagamento_pix" || l.tipo === "transporte_compra") && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.contaId === conta.id) s -= v;
    if (l.tipo === "transferencia" && l.destinoId === conta.id) s += v;
  });
  return s;
}
function devedorAte(fim, visao) {
  const fimMes = fim.slice(0, 7);
  let total = 0;
  dados().cartoes.filter(k => naVisao(k.dono, visao)).forEach(k => {
    let futuras = 0, vencidas = 0;
    lancamentos().filter(l => l.tipo === "saida" && l.forma === "credito" && l.cartaoId === k.id && (l.data || "") <= fim)
      .forEach(l => parcelasDoLancamento(l).forEach(par => {
        if (par.mes > fimMes) futuras += par.valor; else vencidas += par.valor;
      }));
    const pago = lancamentos().filter(l => l.tipo === "pagamento" && l.cartaoId === k.id && (l.data || "") <= fim)
      .reduce((s, l) => s + (Number(l.valor) || 0), 0);
    const extra = Number(k.creditoExtra) || 0;
    const estornado = lancamentos().filter(l => l.tipo === "estorno" && l.cartaoId === k.id && (l.data || "") <= fim)
      .reduce((s, l) => s + (Number(l.valor) || 0), 0);
    total += Math.max(0, futuras - Math.max(0, pago + extra + estornado - vencidas));
  });
  pixCreditos().filter(l => naVisao(l.dono, visao) && !l.cartaoId && (l.data || "") <= fim).forEach(l => {
    const pago = lancamentos().filter(x => x.tipo === "pagamento_pix" && x.pixId === l.id && (x.data || "") <= fim)
      .reduce((s, x) => s + (Number(x.valor) || 0), 0);
    total += Math.max(0, (Number(l.totalPagar) || 0) - pago);
  });
  return total;
}
function periodoSelecionado() {
  const tipo = $("periodo-tipo") ? $("periodo-tipo").value : "mes";
  if (tipo === "todos") return { rotulo: "em todo o histórico", fim: hoje(), teste: () => true };
  if (tipo === "ano") {
    const ano = String($("periodo-ano").value || hoje().slice(0, 4));
    return { rotulo: "em " + ano, fim: ano + "-12-31", teste: d => (d || "").startsWith(ano) };
  }
  if (tipo === "intervalo") {
    const ini = $("periodo-inicio").value || "0000-01-01";
    const fim = $("periodo-fim").value || "9999-12-31";
    return { rotulo: `de ${dataBR(ini)} a ${dataBR(fim)}`, fim, teste: d => d >= ini && d <= fim };
  }
  const mes = tipo === "mes-especifico" ? ($("periodo-mes").value || mesAtual()) : mesAtual();
  const [a, m] = mes.split("-").map(Number); const ultimo = new Date(a, m, 0).getDate();
  return { rotulo: "em " + mesBR(mes), fim: mes + "-" + String(ultimo).padStart(2, "0"), teste: d => (d || "").startsWith(mes) };
}
function totaisPeriodo(periodo, visao) {
  let entrou = 0, saiu = 0, credito = 0;
  lancamentos().filter(l => periodo.teste(l.data || "")).forEach(l => {
    if (!naVisao(l.dono, visao)) return;
    const conta = contaPorId(l.contaId);
    if (contaVale(conta) && (l.tipo === "entrada" || l.tipo === "saida" || l.tipo === "pix_credito")) return;
    if (l.tipo !== "transporte_uso" && l.forma !== "credito" && (l.moeda || (conta ? conta.moeda : "BRL")) !== "BRL") return;
    if (l.tipo === "entrada" || pixParaMinhaConta(l)) entrou += Number(l.valor) || 0;
    if (l.tipo === "saida" && l.forma === "credito") credito += Number(l.valor) || 0;
    if (l.tipo === "saida" && l.forma !== "credito") saiu += Number(l.valor) || 0;
    if (l.tipo === "pagamento" || l.tipo === "pagamento_pix") saiu += Number(l.valor) || 0;
    if (l.tipo === "transporte_compra") saiu += Number(l.valor) || 0;
    if (l.tipo === "cambio" && !l.pagoCartaoId) saiu += Number(l.taxaValor) || 0;
    if (l.tipo === "transporte_uso") { /* uso desconta so do saldo Urbs, nao do saiu do mes */ }
  });
  return { entrou, saiu, credito, sobrou: entrou - saiu };
}
function ajustarPeriodo() {
  const tipo = $("periodo-tipo").value;
  $("periodo-mes-box").hidden = tipo !== "mes-especifico";
  $("periodo-ano-box").hidden = tipo !== "ano";
  $("periodo-inicio-box").hidden = tipo !== "intervalo";
  $("periodo-fim-box").hidden = tipo !== "intervalo";
  if (!$("periodo-mes").value) $("periodo-mes").value = mesAtual();
  if (!$("periodo-ano").value) $("periodo-ano").value = hoje().slice(0, 4);
  if (!$("periodo-inicio").value) $("periodo-inicio").value = mesAtual() + "-01";
  if (!$("periodo-fim").value) $("periodo-fim").value = hoje();
  painel();
}
["periodo-tipo", "periodo-mes", "periodo-ano", "periodo-inicio", "periodo-fim"].forEach(id => { $(id).onchange = ajustarPeriodo; });
let detalhesPainelAtual = {};
function clicarQuadrante(id) {
  if (organizandoPainel) return;
  const d = detalhesPainelAtual[id];
  if (d) abrirDetalhePainel(d.titulo, d.itens, d.resumo, d.vazio);
}
function navMes(prefixo, redesenharFn) {
  const tipo = $(prefixo + "-periodo-tipo") || $("periodo-tipo");
  const mesInput = prefixo === "lanc" ? $("filtro-mes") : ($(prefixo + "-mes") || $("periodo-mes"));
  const atual = () => tipo.value === "mes-especifico" && mesInput.value ? mesInput.value : mesAtual();
  const rot = $(prefixo + "-mes-rotulo"); if (rot) rot.textContent = mesBR(atual());
  const ant = $(prefixo + "-mes-ant"), prox = $(prefixo + "-mes-prox");
  if (ant) ant.onclick = () => { tipo.value = "mes-especifico"; mesInput.value = somarMes(atual(), -1); redesenharFn(); };
  if (prox) prox.onclick = () => { tipo.value = "mes-especifico"; mesInput.value = somarMes(atual(), 1); redesenharFn(); };
}
function painel() {
  navMes("painel", () => painel());
  const btnOrganizar = $("organizar-painel"); if (btnOrganizar) btnOrganizar.disabled = !podeEditarSecao("painel");
  const visao = $("visao").value;
  const periodoPainel = periodoSelecionado();
  const fimPainel = periodoPainel.fim > hoje() ? hoje() : periodoPainel.fim;
  const mesRef = fimPainel.slice(0, 7);
  const contas = dados().contas, cartoes = dados().cartoes;
  const livres = contas.filter(c => naVisao(c.dono, visao) && !contaReservada(c) && !contaVale(c));
  const reservadas = contas.filter(c => naVisao(c.dono, visao) && contaReservada(c));
  const disponivel = livres.reduce((s, c) => s + (moedasDaConta(c).includes("BRL") ? saldoAte(c, "BRL", fimPainel) : 0), 0);
  const proxMes = somarMes(periodoPainel.fim.slice(0, 7), 1);
  const previsto = previstoMes(proxMes, visao, fimPainel);
  const historico = fimPainel < hoje();
  const previstas = receitasPrevistasAte(proxMes, visao);
  const cobertura = disponivel + previstas.total;
  const faltaCompletar = Math.max(0, previsto.total - cobertura);
  const folga = cobertura - previsto.total;
  const periodo = periodoSelecionado();
  const tm = totaisPeriodo(periodo, visao);
  const detalhes = {};
  const PALETA_MINI = ["#06b6d4","#b3261e","#eab308","#22c55e","#a855f7","#f97316","#3b82f6","#ec4899"];
  const miniBarra = partes => {
    const tot = partes.reduce((s2,p)=>s2+Math.max(0,p.valor||0),0); if (!tot) return "";
    return `<div class="mini-barra" role="img" aria-label="${esc(partes.filter(p=>p.valor>0).map(p=>p.nome+" "+dinheiro(p.valor,"BRL")).join(", "))}">${partes.filter(p=>p.valor>0).map((p,idx)=>`<i style="width:${(p.valor/tot*100).toFixed(1)}%;background:${p.cor||PALETA_MINI[idx%PALETA_MINI.length]}" title="${esc(p.nome)} ${dinheiro(p.valor,"BRL")}"></i>`).join("")}</div>`;
  };
  // Agrupa itens {nome,valor} somando nomes repetidos (ex.: categoria),
  // na mesma base do total do quadrante: a soma das partes e o total.
  const barraDeItens = itens => {
    const mapa = new Map();
    (itens||[]).forEach(i=>{ const v=Number(i.valor)||0; if (v>0) mapa.set(i.nome,(mapa.get(i.nome)||0)+v); });
    return miniBarra([...mapa.entries()].sort((a,b)=>b[1]-a[1]).map(([nome,valor])=>({nome,valor})));
  };
  const barraPorCategoria = itens => {
    const mapa = new Map();
    (itens||[]).forEach(i=>{ const nome=(i.detalhe||"").split(" · ").find(t=>t && !/^\d{2}\//.test(t)) || i.nome; const v=Number(i.valor)||0; if (v>0) mapa.set(nome,(mapa.get(nome)||0)+v); });
    return miniBarra([...mapa.entries()].sort((a,b)=>b[1]-a[1]).map(([nome,valor])=>({nome,valor})));
  };
  const card = (detalhe, rotulo, valor, detalheTxt, extra) =>
    `<div class="resumo clicavel${detalhe === "sobrou" ? " principal" : ""}" data-detalhe="${detalhe}" title="Clique para ver o detalhamento"${extra || ""}><div class="rotulo">${rotulo}</div><div class="valor">${valor}</div><div class="detalhe">${detalheTxt}</div></div>`;
  // Lancamentos que compoem entrou/saiu/credito do periodo (mesma regra dos totais)
  const itensFluxo = fluxo => lancamentos().filter(l => periodo.teste(l.data || "") && naVisao(l.dono, visao))
    .filter(l => {
      const conta = contaPorId(l.contaId);
      if (contaVale(conta) && (l.tipo === "entrada" || l.tipo === "saida" || l.tipo === "pix_credito")) return false;
      if (l.tipo !== "transporte_uso" && l.forma !== "credito" && (l.moeda || (conta ? conta.moeda : "BRL")) !== "BRL") return false;
      if (fluxo === "entrou") return l.tipo === "entrada" || pixParaMinhaConta(l);
      if (fluxo === "credito") return l.tipo === "saida" && l.forma === "credito";
      return (l.tipo === "saida" && l.forma !== "credito") || l.tipo === "pagamento" || l.tipo === "pagamento_pix"
        || l.tipo === "transporte_compra" || l.tipo === "cambio";
    })
    .sort((a, b) => (b.data || "").localeCompare(a.data || ""))
    .map(l => ({ nome: l.descricao || l.tipo, detalhe: dataBR(l.data) + (l.categoria ? " · " + l.categoria : "") + (l.tipo === "transporte_compra" ? " · abastecimento do Urbs (sai da conta de uma vez)" : l.tipo === "cambio" ? " · só a taxa conta no saiu" : ""),
      valor: l.tipo === "transporte_compra" ? (Number(l.valor) || 0) : l.tipo === "cambio" ? (Number(l.taxaValor) || 0) : (Number(l.valor) || 0) }));
  let html = "";
  detalhes.sobrou = { titulo: "Sobrou pra gastar", resumo: `Total das contas livres em R$: ${dinheiro(disponivel, "BRL")} (sem reservado e sem vale).`,
    itens: livres.filter(c => moedasDaConta(c).includes("BRL")).map(c => ({ nome: c.nome, detalhe: nomeDoDono(c.dono), valor: saldoAte(c, "BRL", fimPainel) })),
    vazio: "Nenhuma conta livre em R$ cadastrada." };
  html += card("sobrou", "Sobrou pra gastar (R$)", `<span class="${disponivel < 0 ? "negativo" : "positivo"}">${dinheiro(disponivel, "BRL")}</span>`,
    barraDeItens(detalhes.sobrou.itens));
  detalhes.entrou = { titulo: "Entrou " + periodo.rotulo, itens: itensFluxo("entrou"),
    resumo: `Total que entrou ${periodo.rotulo}: ${dinheiro(tm.entrou, "BRL")} (sem a recarga do vale).`, vazio: "Nenhuma entrada lançada neste período." };
  html += card("entrou", `Entrou ${esc(periodo.rotulo)} (R$)`, `<span class="positivo">${dinheiro(tm.entrou, "BRL")}</span>`,
    barraPorCategoria(detalhes.entrou.itens));
  const vales = contas.filter(c => naVisao(c.dono, visao) && contaVale(c));
  if (vales.length) vales.forEach(c => {
    const chave = "sodexo-" + c.id;
    detalhes[chave] = { titulo: "Saldo " + c.nome, resumo: "Vale fica fora do sobrou pra gastar e do entrou/saiu.",
      itens: [{ nome: "Refeição", detalhe: c.nome, valor: saldoBolso(c, "refeicao", fimPainel) },
              { nome: "Alimentação", detalhe: c.nome, valor: saldoBolso(c, "alimentacao", fimPainel) }] };
    html += card(chave, `Saldo ${esc(c.nome)} (R$)`, `<span class="positivo">${dinheiro(saldoBolso(c, "refeicao", fimPainel) + saldoBolso(c, "alimentacao", fimPainel), "BRL")}</span>`,
      `Refeição ${dinheiro(saldoBolso(c, "refeicao", fimPainel), "BRL")} · Alimentação ${dinheiro(saldoBolso(c, "alimentacao", fimPainel), "BRL")}` + miniBarra([{nome:"Refeição",valor:saldoBolso(c,"refeicao",fimPainel),cor:"#22c55e"},{nome:"Alimentação",valor:saldoBolso(c,"alimentacao",fimPainel),cor:"#f59e0b"}]));
  }); else {
    detalhes["sodexo-vazio"] = { titulo: "Saldo Sodexo", itens: [], vazio: "Nenhum vale cadastrado." };
    html += card("sodexo-vazio", "Saldo Sodexo (R$)", dinheiro(0, "BRL"), "Cadastre a conta Sodexo como Benefício (vale) na aba Contas");
  }
  detalhes.urbs = { titulo: "Saldo Urbs", resumo: `Saldo atual do cartão de transporte: ${dinheiro(saldoTransporte(), "BRL")} (saldo inicial ${dinheiro((dados().transporte || {}).saldoInicial, "BRL")} + compras de saldo − usos).`,
    itens: lancamentos().filter(l => l.tipo === "transporte_compra" || l.tipo === "transporte_uso")
      .sort((a, b) => (b.data || "").localeCompare(a.data || ""))
      .map(l => ({ nome: l.descricao || (l.tipo === "transporte_compra" ? "Compra de saldo" : "Uso Urbs"),
        detalhe: dataBR(l.data) + (l.tipo === "transporte_compra" ? " · compra de saldo (taxa " + dinheiro(l.taxa, "BRL") + " fora do saldo)" : " · uso/passagem"),
        valor: l.tipo === "transporte_compra" ? (Number(l.valorSaldo) || 0) : -(Number(l.valor) || 0) })),
    vazio: "Nada lançado." };
  const urbsEntradas = (Number((dados().transporte||{}).saldoInicial)||0) + lancamentos().filter(l=>l.tipo==="transporte_compra").reduce((s2,l)=>s2+(Number(l.valorSaldo)||0),0);
  const urbsUsado = lancamentos().filter(l=>l.tipo==="transporte_uso").reduce((s2,l)=>s2+(Number(l.valor)||0),0);
  html += card("urbs", "Saldo Urbs (R$)", `<span class="positivo">${dinheiro(saldoTransporte(), "BRL")}</span>`,
    (urbsEntradas>0 ? `Abastecido ${dinheiro(urbsEntradas,"BRL")} · usado ${dinheiro(urbsUsado,"BRL")}` : "") + miniBarra([{nome:"Saldo restante",valor:Math.max(0,saldoTransporte()),cor:"#22c55e"},{nome:"Ja usado",valor:urbsUsado,cor:"#eab308"}]));
  const txtPrevistas = previstas.total > 0.004 ? ` · previstas ${dinheiro(previstas.total, "BRL")}` : "";
  detalhes.previsto = { titulo: "Contas previstas em " + mesBR(proxMes), itens: previsto.itens,
    resumo: `Contas ${dinheiro(previsto.total, "BRL")} · disponível ${dinheiro(disponivel, "BRL")}${txtPrevistas} · ${faltaCompletar > 0.004 ? "falta completar " + dinheiro(faltaCompletar, "BRL") : "folga de " + dinheiro(folga, "BRL")}.${historico ? " Faturas/Pix do período; boletos/assinaturas atuais." : ""}`,
    vazio: "Nada previsto." };
  html += card("previsto", `Contas previstas em ${mesBR(proxMes)} (R$)`, dinheiro(previsto.total, "BRL"),
    miniBarra(previsto.itens.map((i,idx)=>({nome:i.nome,valor:i.valor,cor:["#06b6d4","#b3261e","#eab308","#22c55e","#a855f7","#f97316"][idx%6]}))),
    ` id="card-previsto"`);
  detalhes["falta-folga"] = { titulo: faltaCompletar > 0.004 ? "Falta completar em " + mesBR(proxMes) : "Folga em " + mesBR(proxMes),
    itens: [...previstas.itens.map(l => ({ nome: l.descricao || "Receita prevista", detalhe: "prevista " + dataBR(l.data) + " · conta " + ((contaPorId(l.contaId) || {}).nome || "?"), valor: Number(l.valor) || 0 })),
            ...previsto.itens.map(i => ({ ...i, valor: -i.valor }))],
    resumo: `Contas ${dinheiro(previsto.total, "BRL")} − disponível ${dinheiro(disponivel, "BRL")}${previstas.total > 0.004 ? " − previstas " + dinheiro(previstas.total, "BRL") : ""} = ${faltaCompletar > 0.004 ? "falta " + dinheiro(faltaCompletar, "BRL") : "folga de " + dinheiro(folga, "BRL")}.`,
    vazio: "Nada previsto." };
  html += card("falta-folga", `${faltaCompletar > 0.004 ? "Falta completar em " + mesBR(proxMes) + " (R$)" : "Folga em " + mesBR(proxMes) + " (R$)"}`,
    `<span class="${faltaCompletar > 0.004 ? "negativo" : "positivo"}">${dinheiro(faltaCompletar > 0.004 ? faltaCompletar : folga, "BRL")}</span>`,
    `Previsto ${dinheiro(previsto.total,"BRL")} · disponível ${dinheiro(disponivel,"BRL")}${txtPrevistas}`
    + (faltaCompletar > 0.004
      ? miniBarra([{nome:"Disponível",valor:Math.max(0,disponivel),cor:"#22c55e"},{nome:"Previstas",valor:previstas.total,cor:"#3b82f6"},{nome:"Falta completar",valor:faltaCompletar,cor:"#b3261e"}])
      : miniBarra([{nome:"Contas previstas",valor:previsto.total,cor:"#eab308"},{nome:"Folga",valor:folga,cor:"#22c55e"}])));
  // Quadrante Planejamento (v114): previstas x contas do mes seguinte e a
  // diferenca, igual ao Planejamento da aba Lancamentos, sem texto longo.
  detalhes.planejamento = { titulo: "Planejamento em " + mesBR(proxMes),
    itens: [{ nome: "Sobrou pra gastar", detalhe: "disponível hoje", valor: disponivel },
            ...previstas.itens.map(l => ({ nome: l.descricao || "Receita prevista", detalhe: "prevista " + dataBR(l.data) + " · conta " + ((contaPorId(l.contaId) || {}).nome || "?"), valor: Number(l.valor) || 0 })),
            ...previsto.itens.map(i => ({ ...i, valor: -i.valor }))],
    resumo: `${dinheiro(disponivel, "BRL")} + previstas ${dinheiro(previstas.total, "BRL")} − contas ${dinheiro(previsto.total, "BRL")} = ${folga >= 0 ? "sobram " + dinheiro(folga, "BRL") : "faltam " + dinheiro(-folga, "BRL")}.`,
    vazio: "Nada previsto." };
  html += card("planejamento", `Planejamento em ${mesBR(proxMes)} (R$)`,
    `<span class="${folga < -0.004 ? "negativo" : "positivo"}">${dinheiro(Math.abs(folga), "BRL")}</span>`,
    `${folga < -0.004 ? "Faltam" : "Sobram"} · previstas ${dinheiro(previstas.total,"BRL")} · contas ${dinheiro(previsto.total,"BRL")}`
    + miniBarra([{nome:"Disponível",valor:Math.max(0,disponivel),cor:"#22c55e"},{nome:"Previstas",valor:previstas.total,cor:"#3b82f6"},{nome:"Falta",valor:faltaCompletar,cor:"#b3261e"}]));
  const porMoedaReservado = {};
  reservadas.forEach(c => saldosDaConta(c).forEach(s => { porMoedaReservado[s.moeda] = (porMoedaReservado[s.moeda] || 0) + saldoAte(c, s.moeda, fimPainel); }));
  Object.keys(porMoedaReservado).forEach(m => {
    const chave = "reservado-" + m;
    detalhes[chave] = { titulo: "Reservado (" + m + ")", resumo: "Saldo reservado não entra no disponível pra gastar.",
      itens: reservadas.filter(c => moedasDaConta(c).includes(m)).map(c => ({ nome: c.nome, detalhe: (c.reservadoPara || "reservado") + " · " + nomeDoDono(c.dono), valor: saldoAte(c, m, fimPainel), moeda: m })) };
    html += card(chave, `Reservado (${esc(m)})`, dinheiro(porMoedaReservado[m], m),
      reservadas.map(c => esc(c.nome) + (c.reservadoPara ? " · " + esc(c.reservadoPara) : "")).join(", ") + barraDeItens(detalhes[chave].itens));
  });
  const moedasLivres = [...new Set(livres.flatMap(c => moedasDaConta(c)))].filter(m => m !== "BRL");
  moedasLivres.forEach(m => {
    const chave = "disponivel-" + m;
    const totalM = livres.reduce((s, c) => s + (moedasDaConta(c).includes(m) ? saldoAte(c, m, fimPainel) : 0), 0);
    detalhes[chave] = { titulo: "Disponível (" + m + ")", itens: livres.filter(c => moedasDaConta(c).includes(m))
      .map(c => ({ nome: c.nome, detalhe: nomeDoDono(c.dono), valor: saldoAte(c, m, fimPainel), moeda: m })) };
    html += card(chave, `Disponível (${esc(m)})`, dinheiro(totalM, m), "Contas livres" + barraDeItens(detalhes[chave].itens));
  });
  const investido = contas.filter(c => naVisao(c.dono, visao)).reduce((s, c) => s + (Number(c.investido) || 0), 0);
  if (investido > 0.004) {
    detalhes.investido = { titulo: "Guardado em investimento", resumo: "Não entra no saldo em caixa até resgatar.",
      itens: contas.filter(c => naVisao(c.dono, visao) && (Number(c.investido) || 0) > 0.004)
        .map(c => ({ nome: c.nome, detalhe: nomeDoDono(c.dono), valor: Number(c.investido) || 0 })) };
    html += card("investido", "Guardado em investimento (R$)", dinheiro(investido, "BRL"), "Não entra no saldo em caixa até resgatar" + barraDeItens(detalhes.investido.itens));
  }
  detalhes.saiu = { titulo: "Gastos do mês " + periodo.rotulo, itens: itensFluxo("saiu"),
    resumo: `Total que saiu das contas ${periodo.rotulo}: ${dinheiro(tm.saiu, "BRL")} (débito, Pix, faturas pagas, uso Urbs e taxas; sem gasto no vale).`, vazio: "Nada saiu das contas neste período." };
  html += card("saiu", `Gastos do mês ${esc(periodo.rotulo)} (R$)`, `<span class="negativo">${dinheiro(tm.saiu, "BRL")}</span>`,
    barraPorCategoria(detalhes.saiu.itens));
  // Quadrante unico de credito (v97): destaque = o que sera cobrado no
  // mes (soma das faturas); embaixo, total das compras/parcelas que caem
  // no mes e o desconto (adiantamento/estorno/pago). Clicar abre cada
  // cartao; clicar num cartao abre os lancamentos daquela fatura.
  const mesFat = periodoPainel.fim.slice(0, 7);
  const creditoMes = lancamentos().filter(l => l.tipo === "saida" && l.forma === "credito" && naVisao(l.dono, visao) && (l.data || "") <= fimPainel)
    .reduce((s2, l) => s2 + parcelasDoLancamento(l).filter(p => p.mes === mesFat).reduce((s3, p) => s3 + p.valor, 0), 0);
  const itensFaturas = [];
  cartoes.filter(k => naVisao(k.dono, visao)).forEach(k => {
    faturasDoCartao(k, fimPainel).filter(f => f.mes === mesFat && f.falta > 0.004)
      .forEach(f => itensFaturas.push({ nome: "Fatura " + k.nome + " de " + mesBR(f.mes), detalhe: "vence dia " + (k.vencimento || "?"), valor: f.falta, cartaoId: k.id, mesFatura: f.mes }));
  });
  pixCreditos().filter(l => naVisao(l.dono, visao) && !l.cartaoId && (l.data || "") <= fimPainel).forEach(l => {
    const restante = pixParcelaNoMes(l, mesFat, fimPainel);
    if (restante > 0.004) itensFaturas.push({ nome: l.descricao || "Pix no crédito", detalhe: "parcela do Pix no crédito de " + mesBR(mesFat), valor: restante });
  });
  itensFaturas.sort((a, b) => b.valor - a.valor);
  const totalFaturasMes = itensFaturas.reduce((s2, i) => s2 + i.valor, 0);
  const descontoMes = Math.max(0, creditoMes - totalFaturasMes);
  detalhes.faturas = { titulo: "Faturas Crédito em " + mesBR(mesFat), itens: itensFaturas,
    resumo: `Total das faturas de ${mesBR(mesFat)}: ${dinheiro(totalFaturasMes, "BRL")} (cartões + parcela do Pix no crédito do mês). Compras no crédito do mês: ${dinheiro(creditoMes, "BRL")}${descontoMes > 0.004 ? " · desconto: " + dinheiro(descontoMes, "BRL") : ""}. Clique num cartão para ver os lançamentos dele.`, vazio: "Nenhuma fatura neste mês." };
  html += card("faturas", `Faturas Crédito em ${mesBR(mesFat)} (R$)`, `<span class="negativo">${dinheiro(totalFaturasMes, "BRL")}</span>`,
    `Total no crédito: ${dinheiro(creditoMes, "BRL")}${descontoMes > 0.004 ? " · Desconto: " + dinheiro(descontoMes, "BRL") : ""}`
    + miniBarra(itensFaturas.map(i=>{ const k=cartoes.find(x=>x.id===i.cartaoId); return {nome:i.nome.replace(/^Fatura /,"").replace(/ de .*$/,""),valor:i.valor,cor:k?k.cor:"#a855f7"}; })));
  const assinLista = compromissos().filter(c => c.tipo === "assinatura" && c.ativo !== false && naVisao(c.dono, visao));
  const assin = assinLista.reduce((s, c) => s + (Number(c.valor) || 0), 0);
  detalhes.assinaturas = { titulo: "Assinaturas em " + mesBR(mesRef),
    itens: assinLista.slice().sort((a, b) => (Number(b.valor) || 0) - (Number(a.valor) || 0)).map(c => ({ nome: c.nome,
      detalhe: (c.dia ? "cobra dia " + c.dia + " · " : "") + (c.onde === "embutido" ? "embutido em " + (c.embutidoEm || "outra fatura") + " (já dentro dela, não soma de novo no previsto)" : c.onde === "cartao" ? "no cartão " + ((cartaoPorId(c.cartaoId) || {}).nome || "") : "conta " + ((contaPorId(c.contaId) || {}).nome || "")),
      valor: Number(c.valor) || 0 })),
    resumo: `Total de assinaturas em ${mesBR(mesRef)}: ${dinheiro(assin, "BRL")} por mês, incluindo as embutidas em outra fatura (essas não somam de novo nas contas previstas).`,
    vazio: "Nenhuma assinatura valendo neste mês. Cadastre na aba Compromissos." };
  html += card("assinaturas", "Assinaturas por mês (R$)", dinheiro(assin, "BRL"), barraDeItens(detalhes.assinaturas.itens));
  const mesDiv = periodoPainel.fim.slice(0, 7); const div = dividasEContasDoMes(mesDiv, visao, fimPainel);
  detalhes.dividas = { titulo: "Boletos",
    itens: div.itens.map(i => ({ nome: i.nome, detalhe: i.grupo + " · " + i.detalhe, valor: i.valor })),
    resumo: `Dívidas/acordos (total ainda devido): ${dinheiro(div.totalDividas, "BRL")} + boletos e contas de ${mesBR(mesRef)}: ${dinheiro(div.totalBoletos, "BRL")} = ${dinheiro(div.total, "BRL")}. Assinaturas embutidas ficam fora (já na outra fatura), Pix no crédito e faturas ficam em Faturas a pagar, e Contas previstas é o mês seguinte — nada contado duas vezes.`,
    vazio: "Nenhuma dívida nem boleto valendo neste mês. Cadastre na aba Compromissos." };
  html += card("dividas", "Boletos (R$)", `<span class="negativo">${dinheiro(div.total, "BRL")}</span>`,
    (()=>{ const assinMes=div.itens.filter(i=>/^Assinaturas de /.test(i.grupo)).reduce((s2,i)=>s2+i.valor,0); const boletosPuros=Math.max(0,div.totalBoletos-assinMes);
      return `Acordos ${dinheiro(div.totalDividas, "BRL")} · Boletos ${dinheiro(boletosPuros, "BRL")}${assinMes>0.004?" · Assinaturas "+dinheiro(assinMes,"BRL"):""}` + miniBarra([{nome:"Acordos",valor:div.totalDividas,cor:"#06b6d4"},{nome:"Boletos",valor:boletosPuros,cor:"#eab308"},{nome:"Assinaturas",valor:assinMes,cor:"#a855f7"}]); })());
  const totalContasMes = div.total + totalFaturasMes;
  detalhes["contas-mes"] = { titulo: "Contas do mês em " + mesBR(mesDiv), itens: [...div.itens.map(i => ({ nome: i.nome, detalhe: i.grupo, valor: i.valor })), ...detalhes.faturas.itens], resumo: `Boletos/acordos ${dinheiro(div.total, "BRL")} + cartões ${dinheiro(totalFaturasMes, "BRL")} = ${dinheiro(totalContasMes, "BRL")}.` };
  html += card("contas-mes", `Contas do mês em ${mesBR(mesDiv)} (R$)`, `<span class="negativo">${dinheiro(totalContasMes, "BRL")}</span>`, `Boletos ${dinheiro(div.total, "BRL")} · Cartões ${dinheiro(totalFaturasMes, "BRL")}` + miniBarra([{nome:"Boletos",valor:div.total,cor:"#06b6d4"},{nome:"Cartões",valor:totalFaturasMes,cor:"#b3261e"}]));
  detalhesPainelAtual = detalhes;
  $("resumo-cards").innerHTML = html;
  const caixaCards = $("resumo-cards");
  if (caixaCards.children) [...caixaCards.children].forEach(c => {
    if (c.dataset && c.dataset.detalhe) c.onclick = () => clicarQuadrante(c.dataset.detalhe);
  });
  aplicarOrdemPainel();
  graficoCartoes(visao, periodoPainel.fim);
  renderCategorias();
}

// ---- Contas ----
function listaContas() {
  const contas = dados().contas;
  $("nova-conta").disabled = !podeEditarSecao("contas");
  $("novo-cambio").disabled = !podeEditarSecao("contas") || !dados().contas.some(c => moedasDaConta(c).length > 1);
  if (!contas.length) {
    $("lista-contas").innerHTML = `<p class="vazio">Nenhuma conta ainda. Comece pelas principais: Santander, Nubank, Nomad e Sodexo — e depois as outras.</p>`;
    return;
  }
  $("lista-contas").innerHTML = contas.map(c => `
    <div class="item conta-linha">
      <span class="bolinha" style="background:${corDoNome(c.nome)}" aria-hidden="true"></span>
      <div>
        <span class="nome">${esc(c.nome)}</span><span class="chip">${esc(nomeDoDono(c.dono))}</span>${c.reservado ? `<span class="chip">reservado${c.reservadoPara ? " · " + esc(c.reservadoPara) : ""}</span>` : ""}
        <small>${esc(TIPOS[c.tipo] || c.tipo)} · saldo de ${dataBR(c.dataSaldo)}${c.obs ? " · " + esc(c.obs) : ""}</small>
      </div>
      <div class="direita">
        ${saldosDaConta(c).map(s => `<span class="saldo">${dinheiro(saldoAtual(c, s.moeda), s.moeda)}</span><small>atual em ${esc(s.moeda)} · inicial ${dinheiro(s.saldoInicial, s.moeda)}</small>`).join("")}${Number(c.investido) > 0.004 ? `<small>investido (não disponível): ${dinheiro(c.investido, "BRL")}</small>` : ""}
        <button class="editar" data-conta="${esc(c.id)}" ${podeEditarSecao("contas") ? "" : "disabled"}>Editar</button>
      </div>
    </div>`).join("");
  document.querySelectorAll("[data-conta]").forEach(b => b.onclick = () => abrirConta(b.dataset.conta));
}


function linhaSaldoConta(s) {
  return `<div class="grade2 dc-saldo-linha">
    <label>Moeda <select class="dc-saldo-moeda">
      <option value="BRL" ${s.moeda === "BRL" ? "selected" : ""}>Real (R$)</option>
      <option value="USD" ${s.moeda === "USD" ? "selected" : ""}>Dólar (US$)</option>
      <option value="EUR" ${s.moeda === "EUR" ? "selected" : ""}>Euro (€)</option>
      <option value="GBP" ${s.moeda === "GBP" ? "selected" : ""}>Libra (£)</option>
    </select></label>
    <label>Saldo inicial <input class="dc-saldo-valor" type="number" step="0.01" inputmode="decimal" placeholder="0,00" value="${s.saldoInicial ?? ""}"></label>
  </div>`;
}
function montarSaldosConta(saldos) {
  $("dc-saldos").innerHTML = saldos.map(linhaSaldoConta).join("");
}
$("dc-add-moeda").onclick = () => {
  const atuais = [...document.querySelectorAll(".dc-saldo-linha")].map(l => ({
    moeda: l.querySelector(".dc-saldo-moeda").value,
    saldoInicial: l.querySelector(".dc-saldo-valor").value
  }));
  const livres = ["USD", "EUR", "GBP", "BRL"].filter(m => !atuais.some(s => s.moeda === m));
  atuais.push({ moeda: livres[0] || "USD", saldoInicial: "" });
  montarSaldosConta(atuais);
};
let contaEditando = null;
function abrirConta(id) {
  contaEditando = id || null;
  const c = dados().contas.find(x => x.id === id) || {};
  $("dc-titulo").textContent = id ? "Editar conta" : "Nova conta";
  $("dc-nome").value = c.nome || "";
  $("dc-tipo").value = c.tipo || "corrente";
  montarSaldosConta(saldosDaConta(c));
  $("dc-investido").value = c.investido ?? "";
  $("dc-sodexo-refeicao").value = c.sodexoRefeicao == null || c.sodexoRefeicao === "" ? "" : String(valorBR(c.sodexoRefeicao)).replace(".", ",");
  $("dc-sodexo-alimentacao").value = c.sodexoAlimentacao == null || c.sodexoAlimentacao === "" ? "" : String(valorBR(c.sodexoAlimentacao)).replace(".", ",");
  ajustarContaVale();
  $("dc-data").value = c.dataSaldo || hoje();
  preencherDonos(); $("dc-dono").value = donoNormalizado(c.dono);
  $("dc-reservado").checked = !!c.reservado;
  $("dc-reservado-para").value = c.reservadoPara || "";
  $("dc-obs").value = c.obs || "";
  $("dc-excluir").hidden = !id;
  $("dlg-conta").showModal();
}
$("nova-conta").onclick = () => abrirConta(null);
$("dc-cancelar").onclick = () => $("dlg-conta").close();
$("dc-salvar").onclick = () => {
  const nome = $("dc-nome").value.trim();
  if (!nome) { alert("Dê um nome para a conta (ex.: Santander)."); return; }
  const saldos = [...document.querySelectorAll(".dc-saldo-linha")].map(l => ({
    moeda: l.querySelector(".dc-saldo-moeda").value,
    saldoInicial: Number(l.querySelector(".dc-saldo-valor").value) || 0
  })).filter((s, i, a) => a.findIndex(x => x.moeda === s.moeda) === i);
  if (!saldos.length) saldos.push({ moeda: "BRL", saldoInicial: 0 });
  // Vale (Sodexo): o saldo total e a soma dos dois bolsos, sem preencher somado
  const refeicao = valorBR($("dc-sodexo-refeicao").value);
  const alimentacao = valorBR($("dc-sodexo-alimentacao").value);
  if ($("dc-tipo").value === "beneficio") {
    saldos.length = 0;
    saldos.push({ moeda: "BRL", saldoInicial: Math.round((refeicao + alimentacao) * 100) / 100 });
  }
  const conta = {
    id: contaEditando || uid(), nome,
    tipo: $("dc-tipo").value, moeda: saldos[0].moeda, saldos,
    saldoInicial: saldos[0].saldoInicial,
    investido: Number($("dc-investido").value) || 0,
    sodexoRefeicao: refeicao, sodexoAlimentacao: alimentacao,
    dataSaldo: $("dc-data").value || hoje(),
    reservado: $("dc-reservado").checked, reservadoPara: $("dc-reservado").checked ? $("dc-reservado-para").value.trim() : "",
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
// Lancamentos que compoem uma fatura (v89): compras/parcelas, Pix no
// credito vinculado e estornos. A soma dos itens e o total bruto da
// fatura; pagamento e credito extra abatido vao no resumo, nao como
// item, pra nao parecer compra nova.
function itensDaFatura(cartao, mes) {
  const itens = [];
  lancamentos().filter(l => l.tipo === "saida" && l.forma === "credito" && l.cartaoId === cartao.id)
    .forEach(l => parcelasDoLancamento(l).filter(p => p.mes === mes).forEach(p => {
      itens.push({ nome: l.descricao || "Compra no crédito", data: l.data || "", criadoEm: l.criadoEm || 0,
        detalhe: dataBR(l.data) + (l.categoria ? " · " + l.categoria : "")
          + (p.total > 1 ? " · parcela " + p.numero + "/" + p.total + " de " + dinheiro(l.valor, "BRL") : " · à vista"),
        valor: p.valor });
    }));
  lancamentos().filter(l => l.tipo === "pix_credito" && l.cartaoId === cartao.id)
    .forEach(l => {
      const n = Math.max(1, Number(l.parcelas) || 1);
      for (let i = 0; i < n; i++) if (somarMes(l.faturaInicio || mesAtual(), i) === mes) {
        itens.push({ nome: l.descricao || "Pix no crédito", data: l.data || "", criadoEm: l.criadoEm || 0,
          detalhe: dataBR(l.data) + " · Pix no crédito" + (n > 1 ? " · parcela " + (i + 1) + "/" + n : ""),
          valor: Number(l.valorParcela) || 0 });
      }
    });
  lancamentos().filter(l => l.tipo === "estorno" && l.cartaoId === cartao.id && l.faturaMes === mes)
    .forEach(l => itens.push({ nome: l.descricao || "Estorno", data: l.data || "", criadoEm: l.criadoEm || 0,
      detalhe: dataBR(l.data) + " · estorno (abate a fatura)", valor: -(Number(l.valor) || 0) }));
  itens.sort((a, b) => a.data.localeCompare(b.data) || a.criadoEm - b.criadoEm || b.valor - a.valor);
  return itens;
}
function detalheFatura(cartaoId, mes, opcoes) {
  const cartao = cartaoPorId(cartaoId);
  if (!cartao) return;
  const itens = itensDaFatura(cartao, mes);
  const soma = itens.reduce((s, i) => s + i.valor, 0);
  const f = faturasDoCartao(cartao).find(x => x.mes === mes) || { pago: 0, abatido: 0, falta: Math.max(0, soma) };
  const partes = ["Lançamentos: " + dinheiro(soma, "BRL")];
  if (f.pago > 0.004) partes.push("pago " + dinheiro(f.pago, "BRL"));
  if (f.abatido > 0.004) partes.push("crédito extra abatido " + dinheiro(f.abatido, "BRL"));
  partes.push("falta " + dinheiro(f.falta, "BRL"));
  abrirDetalhePainel("Fatura " + cartao.nome + " · " + mesBR(mes), itens,
    partes.join(" · ") + " · vence dia " + (cartao.vencimento || "?"),
    "Nenhum lançamento previsto nesta fatura.", opcoes);
}
function listaCartoes() {
  const cartoes = dados().cartoes;
  $("novo-cartao").disabled = !podeEditarSecao("cartoes") || !dados().contas.length;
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
    const faturas = faturasDoCartao(k).filter(f => f.falta > 0.004 || f.mes >= mesAtual());
    const linhas = faturas.map(f => `
      <div class="fatura-linha clicavel" data-fatura="${esc(k.id)}|${esc(f.mes)}" tabindex="0" role="button" title="Clique para ver os lançamentos desta fatura">
        <span class="fatura-mes">${mesBR(f.mes)}</span>
        <span class="fatura-info">vence dia ${esc(k.vencimento)}${f.pago ? " · pago " + dinheiro(f.pago, "BRL") : ""}${f.abatido ? " · crédito extra" : ""}</span>
        <span class="fatura-valor ${f.falta > 0.004 ? "negativo" : "positivo"}">${f.falta > 0.004 ? dinheiro(f.falta, "BRL") : "paga ✓"}</span>
        ${f.falta > 0.004 ? `<button class="editar" data-pagar="${esc(k.id)}|${esc(f.mes)}|${f.falta}" ${podeEditarSecao("cartoes") ? "" : "disabled"}>Pagar</button>` : "<span></span>"}
      </div>`).join("");
    return `
    <div class="coluna-cartao"><div class="item cartao-cabeca" style="background:linear-gradient(135deg,${esc(k.cor || corDoNome(k.nome))},${esc(corDoNome(k.nome))})">
      <div>
        <span class="nome">${esc(k.nome)}</span><span class="chip">${esc(nomeDoDono(k.dono))}</span>
        <small>Ligado a ${esc(conta ? conta.nome : "conta removida")} · fecha dia ${esc(k.fechamento)} · vence dia ${esc(k.vencimento)}${k.obs ? " · " + esc(k.obs) : ""}</small>
      </div>
      <div class="direita">
        <span class="saldo negativo">${dinheiro(saldoDevedor(k), "BRL")}</span><small>saldo devedor${k.limite ? " · limite total " + dinheiro(k.limite, "BRL") : ""}${textoDisponivel(k)}${creditoExtraRestante(k) > 0.004 ? " · crédito extra restante " + dinheiro(creditoExtraRestante(k), "BRL") : ""}</small>
        <button class="editar" data-cartao="${esc(k.id)}" ${podeEditarSecao("cartoes") ? "" : "disabled"}>Editar</button>
      </div>
    </div><div class="faturas-cartao">${linhas || `<p class="vazio">Sem faturas futuras.</p>`}</div></div>`;
  }).join("");
  document.querySelectorAll("[data-cartao]").forEach(b => b.onclick = () => abrirCartao(b.dataset.cartao));
  document.querySelectorAll("[data-pagar]").forEach(b => b.onclick = () => {
    const [cartaoId, mes, falta] = b.dataset.pagar.split("|");
    abrirPagamento(cartaoId, mes, Number(falta));
  });
  document.querySelectorAll("[data-fatura]").forEach(elF => {
    const abrir = ev => {
      if (ev && ev.target && ev.target.closest && ev.target.closest("[data-pagar]")) return;
      const [cartaoId, mes] = elF.dataset.fatura.split("|");
      detalheFatura(cartaoId, mes);
    };
    elF.onclick = abrir;
    elF.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); abrir(ev); } };
  });
}

let cartaoEditando = null;
let disponivelEditado = false;
function abrirCartao(id) {
  disponivelEditado = false;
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
  $("dk-extra").value = k.creditoExtra ?? "";
  $("dk-cor").value = k.cor || corSugerida(k.nome);
  $("dk-disponivel").value = k.limiteDisponivel == null ? "" : (Number(k.limiteDisponivel) || 0).toFixed(2);
  $("dk-disponivel").oninput = () => { disponivelEditado = true; };
  preencherDonos(); $("dk-dono").value = donoNormalizado(k.dono);
  $("dk-obs").value = k.obs || "";
  $("dk-excluir").hidden = !id;
  $("dlg-cartao").showModal();
}
function ajustarContaVale() {
  const vale = $("dc-tipo").value === "beneficio";
  $("dc-sodexo-box").hidden = !vale;
  // Vale so tem os dois bolsos: some saldo por moeda, investimento e reservado
  ["dc-saldos-ajuda", "dc-saldos", "dc-add-moeda", "dc-investido-box", "dc-reservado-box", "dc-reservado-para-box"]
    .forEach(id => { const e = $(id); if (e) e.hidden = vale; });
}
$("dc-tipo").onchange = ajustarContaVale;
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
    limite: Number($("dk-limite").value) || 0, cor: $("dk-cor").value || corSugerida($("dk-nome").value), creditoExtra: Number($("dk-extra").value) || 0, limiteDisponivel: $("dk-disponivel").value === "" ? null : Number($("dk-disponivel").value),
    dono: $("dk-dono").value, obs: $("dk-obs").value.trim()
  };
  const anteriorCartao = dados().cartoes.find(x => x.id === cartao.id) || {};
  // Recalibra a base quando o disponivel do app e informado de novo (campo
  // editado) OU quando a base guardada esta inconsistente (disponivel
  // calculado negativo: lancamento antigo ja refletido no app descontando
  // de novo, caso Nomad). Recalibrar grava devedorBase/extraBase de agora,
  // entao o disponivel exibido passa a ser exatamente o informado e so
  // compras/pagamentos posteriores mexem nele. Edicao comum com base
  // consistente nao recalibra, pra nao perder os ajustes acumulados.
  const baseInconsistente = anteriorCartao.limiteDisponivel != null && limiteDisponivelAtual(anteriorCartao) < -0.004;
  if (cartao.limiteDisponivel != null && (disponivelEditado || baseInconsistente)) {
    cartao.limiteDisponivelData = hoje();
    cartao.devedorBase = saldoDevedor(cartao);
    cartao.extraBase = creditoExtraRestante(cartao);
  } else if (cartao.limiteDisponivel != null) {
    cartao.limiteDisponivelData = anteriorCartao.limiteDisponivelData || hoje();
    cartao.devedorBase = anteriorCartao.devedorBase;
    cartao.extraBase = anteriorCartao.extraBase;
    if (cartao.devedorBase == null) {
      cartao.devedorBase = saldoDevedor(cartao);
      cartao.extraBase = creditoExtraRestante(cartao);
    }
  }
  const i = dados().cartoes.findIndex(x => x.id === cartao.id);
  if (i >= 0) dados().cartoes[i] = cartao; else dados().cartoes.push(cartao);
  window.fb.salvarDados();
  $("dlg-cartao").close();
  redesenhar();
};
$("dk-excluir").onclick = () => {
  if (lancamentos().some(l => l.cartaoId === cartaoEditando)) {
    alert("Este cartão tem compras ou pagamentos lançados. Exclua esses lançamentos antes.");
    return;
  }
  const k = dados().cartoes.find(x => x.id === cartaoEditando);
  if (!k || !confirm("Excluir o cartão " + k.nome + "?")) return;
  dados().cartoes = dados().cartoes.filter(x => x.id !== k.id);
  window.fb.salvarDados();
  $("dlg-cartao").close();
  redesenhar();
};



// ---- Pagamento de fatura ----
let pagAtual = null;
function abrirPagamento(cartaoId, mes, falta) {
  pagAtual = { cartaoId, faturaMes: mes, falta: Number(falta) || 0 };
  const cartao = cartaoPorId(cartaoId);
  $("dp-titulo").textContent = `Pagar fatura de ${mesBR(mes)} — ${cartao ? cartao.nome : ""}`;
  $("dp-data").value = hoje();
  $("dp-valor").value = falta ? falta.toFixed(2) : "";
  $("dp-conta").innerHTML = dados().contas.map(c =>
    `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(c.moeda)})</option>`).join("");
  if (cartao && cartao.contaId) $("dp-conta").value = cartao.contaId;
  $("dlg-pagamento").showModal();
}
$("dp-cancelar").onclick = () => $("dlg-pagamento").close();
$("dp-salvar").onclick = () => {
  const valor = Number($("dp-valor").value);
  if (!(valor > 0) || !pagAtual) { alert("Informe o valor pago."); return; }
  if (valor > pagAtual.falta + 0.004) {
    const sobra = valor - pagAtual.falta;
    if (!confirm(`Você está pagando ${dinheiro(sobra, "BRL")} a mais que a fatura. Essa sobra vira crédito extra automaticamente, abate as próximas faturas e soma no limite disponível. Confirmar?`)) return;
  }
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  dados().lancamentos.push({
    id: uid(), tipo: "pagamento", data: $("dp-data").value || hoje(),
    descricao: "Pagamento de fatura " + mesBR(pagAtual.faturaMes), valor,
    contaId: $("dp-conta").value, cartaoId: pagAtual.cartaoId,
    faturaMes: pagAtual.faturaMes, dono: donoNormalizado((cartaoPorId(pagAtual.cartaoId) || {}).dono)
  });
  window.fb.salvarDados();
  $("dlg-pagamento").close();
  redesenhar();
};

// ---- Lançamentos ----
const CATEGORIAS = {
  saida: ["Mercado", "Alimentação", "Moradia", "Contas e boletos", "Transporte", "Saúde", "Lazer", "Viagem", "Assinaturas", "Compras", "Educação", "Outros"],
  entrada: ["Salário", "Pagamento", "Bônus", "PPR", "Férias / 13º", "Vale / benefício", "Extra", "Reembolso", "Venda", "Outros"],
  pagamento: ["Pagamento de fatura"],
  detalhe: ["Assinaturas"],
  transporte_compra: ["Transporte"],
  transporte_uso: ["Transporte"],
  pix_credito: ["Pix no crédito"],
  pagamento_pix: ["Pix no crédito"],
  cambio: ["Conversão de moeda"]
};
const FORMAS = { pix: "Pix", debito: "Débito", dinheiro: "Dinheiro", beneficio: "Vale / benefício", transporte: "Transporte (Urbs)", credito: "Crédito", saque: "Saque", outro: "Outro" };
if (!$("filtro-mes").value) $("filtro-mes").value = mesAtual();
function periodoLancamentos() {
  const tipo = $("lanc-periodo-tipo").value;
  $("lanc-mes-box").hidden = tipo !== "mes-especifico";
  $("lanc-ano-box").hidden = tipo !== "ano";
  $("lanc-inicio-box").hidden = tipo !== "intervalo";
  $("lanc-fim-box").hidden = tipo !== "intervalo";
  if (!$("lanc-ano").value) $("lanc-ano").value = hoje().slice(0, 4);
  if (!$("lanc-inicio").value) $("lanc-inicio").value = mesAtual() + "-01";
  if (!$("lanc-fim").value) $("lanc-fim").value = hoje();
  if (tipo === "mes") return { inicio: mesAtual() + "-01", fim: "9999-12-31", rotulo: "em " + mesBR(mesAtual()) };
  if (tipo === "mes-especifico") { const m = $("filtro-mes").value || mesAtual(); return { inicio: m + "-01", fim: m + "-31", rotulo: "em " + mesBR(m) }; }
  if (tipo === "ano") { const a = $("lanc-ano").value || hoje().slice(0, 4); return { inicio: a + "-01-01", fim: a + "-12-31", rotulo: "em " + a }; }
  if (tipo === "intervalo") return { inicio: $("lanc-inicio").value || "0000-01-01", fim: $("lanc-fim").value || "9999-12-31", rotulo: "no intervalo" };
  return { inicio: "0000-01-01", fim: "9999-12-31", rotulo: "em todo o histórico" };
}
["lanc-periodo-tipo", "filtro-mes", "lanc-ano", "lanc-inicio", "lanc-fim"].forEach(id => { $(id).onchange = () => listaLancamentos(); });


function renderPlanejamento() {
  const caixa = $("planejamento"); if (!caixa) return;
  const previstas = lancamentos().filter(l => l.tipo === "entrada_prevista").sort((x,y)=>String(x.data).localeCompare(String(y.data)));
  const livres = dados().contas.filter(c => !contaReservada(c) && !contaVale(c));
  const disponivel = livres.reduce((s,c)=>s+(moedasDaConta(c).includes("BRL")?saldoAtual(c,"BRL"):0),0);
  const mesLanc = ($("filtro-mes") && $("filtro-mes").value) || hoje().slice(0,7);
  const proxMes = somarMes(mesLanc,1);
  const previsto = previstoMes(proxMes,"Todos",hoje());
  const entradasPrevistas = receitasPrevistasAte(proxMes, "Todos").total;
  const falta = previsto.total - disponivel - entradasPrevistas;
  let html = previstas.length ? previstas.map(l=>`<div class="item"><div><span class="nome">${esc(l.descricao)}</span><small>previsto ${dataBR(l.data)} · conta ${esc((contaPorId(l.contaId)||{}).nome||"?")} · ainda não entra no saldo</small></div><div class="direita"><span class="saldo">${dinheiro(l.valor,"BRL")}</span><button class="editar" data-confirmar-prevista="${esc(l.id)}" ${podeEditarSecao("lancamentos") ? "" : "disabled"}>Confirmar recebimento</button><button class="editar" data-excluir-prevista="${esc(l.id)}" ${podeEditarSecao("lancamentos") ? "" : "disabled"}>Excluir</button></div></div>`).join("")
    : '<p class="vazio">Nenhuma receita prevista. Use "+ Receita prevista" quando souber o salário que vai cair.</p>';
  html += `<p>Saldo livre hoje <strong>${dinheiro(disponivel,"BRL")}</strong> + entradas previstas <strong>${dinheiro(entradasPrevistas,"BRL")}</strong> − contas previstas de ${mesBR(proxMes)} <strong>${dinheiro(previsto.total,"BRL")}</strong> = <strong class="${falta>0?"negativo":"positivo"}">${falta>0?"faltam "+dinheiro(falta,"BRL"):"sobram "+dinheiro(-falta,"BRL")}</strong>.</p>`;
  caixa.innerHTML = html;
  if (caixa.querySelectorAll) {
    caixa.querySelectorAll("[data-confirmar-prevista]").forEach(b=>b.onclick=()=>{
      const l = lancamentos().find(x=>x.id===b.dataset.confirmarPrevista); if(!l) return;
      l.tipo="entrada"; l.data=hoje(); l.criadoEm=Date.now(); l.categoria=l.categoria||"Salário"; l.moeda=l.moeda||"BRL";
      window.fb.salvarDados(); redesenhar();
    });
    caixa.querySelectorAll("[data-excluir-prevista]").forEach(b=>b.onclick=()=>{
      dados().lancamentos = lancamentos().filter(x=>x.id!==b.dataset.excluirPrevista);
      window.fb.salvarDados(); redesenhar();
    });
  }
}
if ($("lanc-busca")) $("lanc-busca").oninput = () => listaLancamentos();
function listaLancamentos() {
  navMes("lanc", () => listaLancamentos());
  renderPlanejamento(); renderCasa();
  const semConta = !podeEditarSecao("lancamentos") || !dados().contas.length;
  $("nova-prevista").disabled = semConta;
  $("novo-lancamento").disabled = semConta;
  $("nova-receita").disabled = semConta;
  $("nova-transferencia").disabled = semConta || dados().contas.length < 2;
  $("novo-pix-credito").disabled = semConta;
  const periodoL = periodoLancamentos();
  const tm = totaisPeriodo({ rotulo: periodoL.rotulo, fim: periodoL.fim > hoje() ? hoje() : periodoL.fim, teste: d => d >= periodoL.inicio && d <= periodoL.fim }, "Todos");
  $("resumo-mes").textContent = dados().contas.length
    ? `Entrou ${dinheiro(tm.entrou, "BRL")} · Saiu ${dinheiro(tm.saiu, "BRL")} · Crédito ${dinheiro(tm.credito, "BRL")}`
    : "Cadastre uma conta primeiro para lançar.";
  const busca = ($("lanc-busca") && $("lanc-busca").value || "").toLowerCase().trim();
  const lista = lancamentos()
    .map((l, i) => ({ ...l, _idx: i }))
    .filter(l => l.tipo !== "entrada_prevista" && (busca || ((l.data || "") >= periodoL.inicio && (l.data || "") <= periodoL.fim)))
    .filter(l => !busca || [l.descricao, l.categoria, l.obs, (cartaoPorId(l.cartaoId) || {}).nome, (contaPorId(l.contaId) || {}).nome].join(" ").toLowerCase().includes(busca))
    .sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.criadoEm || 0) - (a.criadoEm || 0) || b._idx - a._idx);
  if (!lista.length) {
    $("lista-lancamentos").innerHTML = `<p class="vazio">Nenhum lançamento neste mês.</p>`;
    return;
  }
  $("lista-lancamentos").innerHTML = lista.map(l => {
    const conta = contaPorId(l.contaId);
    const destino = contaPorId(l.destinoId);
    const moeda = l.moeda || (conta ? conta.moeda : "BRL");
    const sinal = (l.tipo === "entrada" || pixParaMinhaConta(l) || l.tipo === "estorno") ? "+" : (l.tipo === "saida" || l.tipo === "pagamento" || l.tipo === "pagamento_pix" || l.tipo === "transporte_compra" || l.tipo === "transporte_uso") ? "−" : l.tipo === "detalhe" ? "=" : "⇄";
    const classe = (l.tipo === "entrada" || pixParaMinhaConta(l) || l.tipo === "estorno") ? "positivo" : (l.tipo === "saida" || l.tipo === "pagamento_pix") ? "negativo" : "";
    const detalhe = l.tipo === "cambio" ? `conversão na ${esc(conta ? conta.nome : "?")}: saiu ${dinheiro(l.valorOrigem, l.moedaOrigem || "BRL")} (câmbio ${esc(l.cambio)} + taxa ${esc(l.taxaPct)}%) e entrou ${dinheiro(l.valor, l.moedaDestino)}` : l.tipo === "transporte_compra"
      ? `saldo Urbs ${dinheiro(l.valorSaldo, "BRL")} + taxa ${dinheiro(l.taxa, "BRL")} · ${esc(l.modalidade || "")} · saiu de ${esc(conta ? conta.nome : "?")}`
      : l.tipo === "transporte_uso" ? "uso do cartão Urbs"
      : l.tipo === "pix_credito"
      ? pixParaMinhaConta(l)
        ? `entrou na conta ${esc(conta ? conta.nome : "?")} · deve ${dinheiro(l.totalPagar, "BRL")} em ${esc(l.parcelas)}x`
        : `foi para ${esc(l.destinatario || "terceiros")} · deve ${dinheiro(l.totalPagar, "BRL")} em ${esc(l.parcelas)}x`
      : l.tipo === "pagamento_pix"
      ? `parcela do Pix no crédito · saiu de ${esc(conta ? conta.nome : "?")}`
      : l.tipo === "estorno" ? `estorno no cartão ${esc((cartaoPorId(l.cartaoId) || {}).nome || "")} · abate na fatura de ${mesBR(l.faturaMes)}`
      : l.tipo === "pagamento"
      ? `fatura de ${mesBR(l.faturaMes)} · saiu de ${esc(conta ? conta.nome : "?")}`
      : l.tipo === "detalhe"
      ? `${esc(l.categoria || "Assinatura")} · já dentro de outra fatura (só detalhe)`
      : l.forma === "credito"
      ? `${esc(l.categoria || "")} · crédito ${esc((cartaoPorId(l.cartaoId) || {}).nome || "")}${Number(l.parcelas) > 1 ? ` · ${esc(l.parcelas)}x de ${dinheiro(l.valorParcela, "BRL")}` : ""} · fatura de ${mesBR(parcelasDoLancamento(l)[0]?.mes || "")}`
      : l.tipo === "transferencia"
      ? `${esc(conta ? conta.nome : "?")} → ${esc(destino ? destino.nome : "?")}`
      : `${esc(l.categoria || "")} · ${esc(conta ? conta.nome : "?")}${l.tipo === "saida" && l.forma ? " · " + esc(FORMAS[l.forma] || l.forma) : ""}${l.tipo === "entrada" && l.origem ? " · origem: " + esc(l.origem) : ""}`;
    return `
    <div class="lanc-linha"><div class="item">
      <div>
        <span class="nome">${esc(l.descricao)}</span><span class="chip">${esc(nomeDoDono(l.dono))}</span>
        <small>${dataBR(l.data)}${l.criadoEm ? " às " + new Date(l.criadoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""} · ${detalhe}${l.obs ? " · " + esc(l.obs) : ""}</small>
      </div>
      <div class="direita">
        <span class="saldo ${classe}">${sinal} ${dinheiro(l.valor, moeda)}</span>
        <button class="editar" data-lanc="${esc(l.id)}" ${podeEditarSecao("lancamentos") ? "" : "disabled"}>Editar</button>
        ${l.tipo === "saida" && l.forma === "credito" ? `<button class="editar" data-estornar="${esc(l.id)}" ${podeEditarSecao("lancamentos") ? "" : "disabled"}>Estornar</button>` : ""}
      </div>
    </div></div>`;
  }).join("");
  document.querySelectorAll("[data-lanc]").forEach(b => b.onclick = () => abrirLancamento(b.dataset.lanc));
  document.querySelectorAll("[data-estornar]").forEach(b => b.onclick = () => abrirEstorno(b.dataset.estornar));
}

let lancEditando = null;
let lancCompromissoId = "";
function recalcularParcela() {
  const n = Math.max(1, Number($("dl-parcelas").value) || 1);
  const total = Number($("dl-valor").value) || 0;
  if (total > 0) $("dl-valor-parcela").value = (total / n).toFixed(2);
}
function ajustarFormularioLanc() {
  const tipo = $("dl-tipo").value;
  const forma = $("dl-forma").value;
  const credito = tipo === "saida" && forma === "credito";
  const pix = tipo === "saida" && forma === "pix";
  const saque = tipo === "saida" && forma === "saque";
  const urbs = tipo === "saida" && forma === "transporte";
  const especial = ["detalhe", "transporte_uso"].includes(tipo);
  $("dl-categoria-box").hidden = tipo === "transferencia" || saque || tipo === "estorno" || (tipo === "entrada" && $("dl-eh-estorno").checked);
  $("dl-forma-box").hidden = tipo !== "saida";
  const ehEstorno = tipo === "estorno" || (tipo === "entrada" && $("dl-eh-estorno").checked);
  $("dl-estorno-check-box").hidden = tipo !== "entrada";
  $("dl-estorno-box").hidden = !ehEstorno;
  if (ehEstorno) {
    $("dl-estorno-cartao").innerHTML = dados().cartoes.map(k => `<option value="${esc(k.id)}">${esc(k.nome)}</option>`).join("");
    if (!$("dl-estorno-fatura").value) $("dl-estorno-fatura").value = somarMes(mesAtual(), 1);
  }
  $("dl-origem-box").hidden = tipo !== "entrada" || ehEstorno;
  // Conta de origem: some no credito (quem paga e o cartao) e nos detalhes
  $("dl-conta-box").hidden = credito || especial || ehEstorno || urbs;
  $("dl-moeda-box").hidden = credito || especial || ehEstorno || urbs;
  if (!credito && !especial && !ehEstorno && !urbs) atualizarMoedasLanc($("dl-moeda").value);
  // Destino: transferencia sempre; Pix so se for pra minha conta; saque se houver conta de dinheiro
  const pixMinha = pix && $("dl-destino-tipo").value === "minha";
  $("dl-destino-tipo-box").hidden = !pix;
  $("dl-destinatario-box").hidden = !(pix && !pixMinha);
  $("dl-destino-box").hidden = !(tipo === "transferencia" || pixMinha || saque);
  const contaSel = contaPorId($("dl-conta").value);
  $("dl-bolso-box").hidden = ehEstorno || urbs || !(contaVale(contaSel) && (forma === "beneficio" || tipo === "entrada"));
  $("dl-credito-box").hidden = !(credito || tipo === "pix_credito");
  $("dl-conta-rotulo").textContent = tipo === "transferencia" ? "Conta de origem"
    : tipo === "entrada" ? "Entrou em qual conta"
    : saque ? "Saque de qual conta"
    : pix ? "Pix saiu de qual conta"
    : "Saiu de qual conta";
  if (tipo !== "transferencia" && (CATEGORIAS[tipo] || CATEGORIAS.entrada)) {
    const atual = $("dl-categoria").value;
    $("dl-categoria").innerHTML = (CATEGORIAS[tipo] || CATEGORIAS.entrada).map(c => `<option>${esc(c)}</option>`).join("");
    if ((CATEGORIAS[tipo] || CATEGORIAS.entrada).includes(atual)) $("dl-categoria").value = atual;
  }
  if (urbs) $("dl-categoria").value = "Transporte";
}
$("dl-tipo").onchange = ajustarFormularioLanc;
$("dl-forma").onchange = ajustarFormularioLanc;
$("dl-destino-tipo").onchange = ajustarFormularioLanc;
$("dl-eh-estorno").onchange = ajustarFormularioLanc;

function atualizarMoedasLanc(moedaPreferida) {
  const conta = contaPorId($("dl-conta").value);
  const moedas = conta ? moedasDaConta(conta) : ["BRL"];
  $("dl-moeda").innerHTML = moedas.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join("");
  $("dl-moeda").value = moedas.includes(moedaPreferida) ? moedaPreferida : moedas[0];
  $("dl-moeda-box").hidden = moedas.length < 2;
}
$("dl-conta").onchange = () => { atualizarMoedasLanc(); ajustarFormularioLanc(); };
function abrirLancamento(id, tipoInicial) {
  lancEditando = id || null;
  const l = lancamentos().find(x => x.id === id) || {};
  $("dl-titulo").textContent = id ? "Editar lançamento" : tipoInicial === "entrada" ? "Nova receita" : tipoInicial === "transferencia" ? "Transferência entre contas" : "Novo gasto";
  $("dl-tipo").value = l.tipo === "transporte_uso" ? "saida" : (l.tipo || tipoInicial || "saida");
  $("dl-data").value = l.data || hoje();
  $("dl-descricao").value = l.descricao || "";
  $("dl-valor").value = l.valor ?? "";
  const opcoes = dados().contas.map(c => `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(moedasDaConta(c).join("/"))})</option>`).join("");
  $("dl-conta").innerHTML = opcoes;
  $("dl-destino").innerHTML = opcoes;
  if (l.contaId) $("dl-conta").value = l.contaId;
  if (l.destinoId) $("dl-destino").value = l.destinoId;
  $("dl-forma").value = l.tipo === "transporte_uso" ? "transporte" : (l.forma || "pix");
  $("dl-cartao").innerHTML = dados().cartoes.map(k =>
    `<option value="${esc(k.id)}">${esc(k.nome)}</option>`).join("");
  if (l.cartaoId) $("dl-cartao").value = l.cartaoId;
  $("dl-parcelas").value = l.parcelas || 1;
  $("dl-valor-parcela").value = l.valorParcela ?? "";
  $("dl-fatura-inicio").value = l.faturaInicio || "";
  $("dl-valor").oninput = recalcularParcela;
  $("dl-parcelas").oninput = recalcularParcela;
  preencherDonos(); $("dl-dono").value = donoNormalizado(l.dono);
  $("dl-origem").value = l.origem || "";
  $("dl-eh-estorno").checked = l.tipo === "estorno";
  if (l.tipo === "estorno") { ajustarFormularioLanc(); $("dl-estorno-cartao").value = l.cartaoId || ""; $("dl-estorno-fatura").value = l.faturaMes || ""; }
  $("dl-bolso").value = l.bolso || "refeicao";
  $("dl-destinatario").value = l.destinatario || "";
  $("dl-destino-tipo").value = l.destinoId ? "minha" : "terceiros";
  $("dl-obs").value = l.obs || "";
  ajustarFormularioLanc();
  atualizarMoedasLanc(l.moeda);
  if (l.categoria) {
    // Categoria antiga fora da lista atual nao pode sumir ao editar.
    if (![...$("dl-categoria").options].some(o => o.value === l.categoria)) {
      $("dl-categoria").innerHTML += `<option>${esc(l.categoria)}</option>`;
    }
    $("dl-categoria").value = l.categoria;
  }
  $("dl-excluir").hidden = !id;
  $("dlg-lancamento").showModal();
}
$("novo-lancamento").onclick = () => abrirLancamento(null, "saida");
$("salvar-casa").onclick = () => {
  dados().casa = [...document.querySelectorAll("[data-casa]")].map(inp => ({ nome: inp.dataset.casa, mensal: Number(inp.value) || 0 }));
  window.fb.salvarDados(); redesenhar();
};
$("nova-receita").onclick = () => abrirLancamento(null, "entrada");
$("nova-prevista").onclick = () => { $("dpv-conta").innerHTML = dados().contas.filter(c=>!contaVale(c)).map(c=>`<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join(""); $("dpv-data").value = hoje(); $("dlg-prevista").showModal(); };
$("dpv-cancelar").onclick = () => $("dlg-prevista").close();
$("dpv-salvar").onclick = () => {
  const valor = Number($("dpv-valor").value) || 0;
  if (!(valor > 0)) { alert("Informe o valor previsto."); return; }
  const conta = contaPorId($("dpv-conta").value);
  dados().lancamentos.push({ id: uid(), tipo: "entrada_prevista", data: $("dpv-data").value || hoje(), descricao: $("dpv-descricao").value.trim() || "Receita prevista", valor, categoria: "Salário", moeda: "BRL", contaId: conta ? conta.id : "", dono: donoNormalizado(conta ? conta.dono : ""), criadoEm: Date.now() });
  window.fb.salvarDados(); $("dlg-prevista").close(); redesenhar();
};
$("nova-transferencia").onclick = () => abrirLancamento(null, "transferencia");
$("dl-cancelar").onclick = () => { lancCompromissoId = ""; $("dlg-lancamento").close(); };
$("dl-salvar").onclick = () => {
  const descricao = $("dl-descricao").value.trim();
  const valor = Number($("dl-valor").value);
  const tipo = $("dl-tipo").value;
  if (!descricao) { alert("Descreva o lançamento."); return; }
  if (!(valor > 0)) { alert("Informe um valor maior que zero."); return; }
  if (tipo === "transferencia" && $("dl-conta").value === $("dl-destino").value) {
    alert("A conta de destino precisa ser diferente da de origem."); return;
  }
  if (tipo === "saida" && $("dl-forma").value === "credito" && !$("dl-cartao").value) {
    alert("Cadastre um cartão primeiro para lançar no crédito."); return;
  }
  const anterior = lancamentos().find(x => x.id === lancEditando) || {};
  const formaEscolhida = $("dl-forma").value;
  const viraTransferencia = tipo === "saida" && ((formaEscolhida === "pix" && $("dl-destino-tipo").value === "minha")
    || (formaEscolhida === "saque" && $("dl-destino").value && $("dl-destino").value !== $("dl-conta").value));
  const ehEstornoSalvar = tipo === "estorno" || (tipo === "entrada" && $("dl-eh-estorno").checked);
  if (ehEstornoSalvar && (!$("dl-estorno-cartao").value || !$("dl-estorno-fatura").value)) {
    alert("Escolha o cartão e a fatura que o estorno abate."); return;
  }
  const ehUrbs = tipo === "saida" && formaEscolhida === "transporte";
  if (ehUrbs) {
    const saldoDisp = saldoTransporte() + (anterior.tipo === "transporte_uso" ? (Number(anterior.valor) || 0) : 0);
    if (valor > saldoDisp + 0.004 && !confirm(`O saldo do cartão Urbs é ${dinheiro(saldoDisp, "BRL")} e o gasto é ${dinheiro(valor, "BRL")}: o saldo vai ficar negativo. Salvar mesmo assim?`)) return;
  }
  const tipoFinal = ehEstornoSalvar ? "estorno" : ehUrbs ? "transporte_uso" : viraTransferencia ? "transferencia" : tipo;
  const taxaTransporte = tipo === "transporte_compra" ? (Number(anterior.taxa) || 0) : 0;
  if (tipo === "transporte_compra" && valor <= taxaTransporte) {
    alert("O total pago precisa ser maior que a taxa (" + dinheiro(taxaTransporte, "BRL") + "), pois a diferença é o saldo que entrou no cartão Urbs.");
    return;
  }
  const lanc = {
    id: lancEditando || uid(), tipo: tipoFinal, criadoEm: anterior.criadoEm || Date.now(),
    data: $("dl-data").value || hoje(), descricao, valor,
    categoria: tipoFinal === "estorno" ? "Estorno" : tipoFinal === "transporte_uso" ? "Transporte" : tipoFinal === "transferencia" ? "" : formaEscolhida === "saque" && tipo === "saida" ? "Saque" : $("dl-categoria").value,
    contaId: (tipo === "detalhe" || tipo === "transporte_uso" || ehUrbs || ehEstornoSalvar) ? "" : $("dl-conta").value,
    destinoId: tipoFinal === "transferencia" ? $("dl-destino").value : "",
    bolso: !ehEstornoSalvar && !ehUrbs && contaVale(contaPorId($("dl-conta").value)) ? $("dl-bolso").value : "",
    destinatario: tipo === "saida" && formaEscolhida === "pix" && $("dl-destino-tipo").value === "terceiros" ? $("dl-destinatario").value.trim() : (anterior.destinatario || ""),
    destinoTipo: anterior.destinoTipo || "",
    forma: ehUrbs ? "" : tipo === "saida" ? formaEscolhida : "",
    cartaoId: tipoFinal === "estorno" ? $("dl-estorno-cartao").value : tipo === "pagamento" ? (anterior.cartaoId || "") : (tipo === "saida" && $("dl-forma").value === "credito") || tipo === "pix_credito" ? $("dl-cartao").value : "",
    faturaMes: tipoFinal === "estorno" ? $("dl-estorno-fatura").value : (anterior.faturaMes || ""),
    parcelas: tipo === "saida" && $("dl-forma").value === "credito" ? Math.max(1, Number($("dl-parcelas").value) || 1) : (anterior.parcelas || 1),
    valorParcela: tipo === "saida" && $("dl-forma").value === "credito"
      ? (Number($("dl-valor-parcela").value) || valor / Math.max(1, Number($("dl-parcelas").value) || 1)) : (anterior.valorParcela || 0),
    faturaInicio: tipo === "saida" && $("dl-forma").value === "credito" ? $("dl-fatura-inicio").value : (anterior.faturaInicio || ""),
    totalPagar: anterior.totalPagar || 0,
    pixId: anterior.pixId || "",
    valorOrigem: anterior.valorOrigem || 0,
    moedaOrigem: anterior.moedaOrigem || "",
    moedaDestino: anterior.moedaDestino || "",
    cambio: anterior.cambio || 0,
    taxaPct: anterior.taxaPct || 0,
    taxaValor: anterior.taxaValor || 0,
    compromissoId: lancCompromissoId || anterior.compromissoId || "",
    valorSaldo: tipo === "transporte_compra" ? valor - taxaTransporte : 0,
    taxa: taxaTransporte,
    modalidade: tipo === "transporte_compra" ? (anterior.modalidade || "") : "",
    origem: tipo === "entrada" && !ehEstornoSalvar ? $("dl-origem").value.trim() : "",
    moeda: ehEstornoSalvar || ehUrbs || (tipo === "saida" && $("dl-forma").value === "credito") || tipo === "detalhe" || tipo.startsWith("transporte") ? "BRL" : ($("dl-moeda").value || "BRL"),
    dono: $("dl-dono").value, obs: $("dl-obs").value.trim()
  };
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  const i = dados().lancamentos.findIndex(x => x.id === lanc.id);
  if (i >= 0) dados().lancamentos[i] = lanc; else dados().lancamentos.push(lanc);
  if (lanc.compromissoId && !lancEditando) {
    const comp = compromissos().find(c => c.id === lanc.compromissoId);
    if (comp) {
      if (comp.tipo === "divida") comp.totalDevido = Math.max(0, (Number(comp.totalDevido) || 0) - valor);
      comp.ultimoPagamento = lanc.data;
    }
  } else if (lanc.compromissoId && lancEditando && anterior.compromissoId === lanc.compromissoId) {
    const comp = compromissos().find(c => c.id === lanc.compromissoId);
    if (comp && comp.tipo === "divida") {
      comp.totalDevido = Math.max(0, (Number(comp.totalDevido) || 0) + (Number(anterior.valor) || 0) - valor);
    }
  }
  lancCompromissoId = "";
  window.fb.salvarDados();
  $("dlg-lancamento").close();
  redesenhar();
};
$("dl-excluir").onclick = () => {
  const l = lancamentos().find(x => x.id === lancEditando);
  if (!l || !confirm("Excluir o lançamento " + l.descricao + "?")) return;
  if (l.compromissoId) {
    const comp = compromissos().find(c => c.id === l.compromissoId);
    if (comp && comp.tipo === "divida") comp.totalDevido = (Number(comp.totalDevido) || 0) + (Number(l.valor) || 0);
  }
  dados().lancamentos = lancamentos().filter(x => x.id !== l.id && !(l.tipo === "pix_credito" && x.pixId === l.id));
  if (l.tipo === "cambio" && l.viagemConversaoId && window.fb && typeof window.fb.removerConversaoViagem === "function"
      && configIntegracaoViagem().viagemId)
    window.fb.removerConversaoViagem(configIntegracaoViagem().viagemId, l.viagemConversaoId).catch(() => {});
  window.fb.salvarDados();
  $("dlg-lancamento").close();
  redesenhar();
};


// ---- Boletos, dívidas e assinaturas ----
const TIPOS_COMP = { boleto: "Boleto / conta", divida: "Dívida / acordo", assinatura: "Assinatura" };

function listaPixCredito() {
  const lista = pixCreditos();
  if (!lista.length) {
    $("lista-pix-credito").innerHTML = `<p class="vazio">Nenhum Pix no crédito lançado. Use o botão na aba Lançamentos quando parcelar um Pix (ex.: ShopeePay).</p>`;
    return;
  }
  $("lista-pix-credito").innerHTML = lista.map(l => {
    const restante = pixRestante(l);
    const prox = pixParcelaNoMes(l, somarMes(mesAtual(), 1));
    return `<div class="item">
      <div>
        <span class="nome">${esc(l.descricao)}</span><span class="chip">${esc(nomeDoDono(l.dono))}</span>
        <small>${pixParaMinhaConta(l) ? "entrou " + dinheiro(l.valor, "BRL") + " na conta " + esc((contaPorId(l.contaId) || {}).nome || "?") : dinheiro(l.valor, "BRL") + " para " + esc(l.destinatario || "terceiros")} · total a pagar ${dinheiro(l.totalPagar, "BRL")} em ${esc(l.parcelas)}x de ${dinheiro(l.valorParcela, "BRL")} a partir de ${mesBR(l.faturaInicio)}${prox > 0.004 ? " · mês que vem " + dinheiro(prox, "BRL") : ""}</small>
      </div>
      <div class="direita">
        <span class="saldo">${restante > 0.004 ? dinheiro(restante, "BRL") : "quitado ✓"}</span><small>ainda deve</small>
        ${restante > 0.004 ? `<button class="editar" data-pix-pagar="${esc(l.id)}" ${podeEditarSecao("compromissos") ? "" : "disabled"}>Pagar parcela</button>` : ""}
      </div>
    </div>`;
  }).join("");
  document.querySelectorAll("[data-pix-pagar]").forEach(b => b.onclick = () => pagarParcelaPix(b.dataset.pixPagar));
}
function pagarParcelaPix(id) {
  const l = pixCreditos().find(x => x.id === id);
  if (!l) return;
  const sugestao = Math.min(Number(l.valorParcela) || 0, pixRestante(l));
  const texto = prompt(`Pagar parcela do Pix no crédito "${l.descricao}".\nValor pago (sai da conta ${((contaPorId(l.contaId) || {}).nome || "")}):`, sugestao.toFixed(2).replace(".", ","));
  if (texto == null) return;
  const valor = parseValorBR(texto);
  if (!(valor > 0)) { alert("Informe um valor maior que zero."); return; }
  dados().lancamentos.push({
    id: uid(), tipo: "pagamento_pix", pixId: l.id, data: hoje(),
    descricao: "Parcela Pix no crédito — " + l.descricao, valor,
    contaId: l.contaId, moeda: "BRL", categoria: "Pix no crédito", dono: donoNormalizado(l.dono)
  });
  window.fb.salvarDados();
  redesenhar();
}
function ajustarDestinoPix() {
  const terceiros = $("dpx-destino-tipo") && $("dpx-destino-tipo").value === "terceiros";
  if ($("dpx-destinatario-box")) $("dpx-destinatario-box").hidden = !terceiros;
  if ($("dpx-conta-rotulo")) $("dpx-conta-rotulo").textContent = terceiros ? "Parcelas saem de qual conta" : "Entrou em qual conta";
  if ($("dpx-recebido-rotulo")) $("dpx-recebido-rotulo").textContent = terceiros ? "Valor do Pix (R$)" : "Saldo que entra na conta (R$)";
  atualizarResumoPix();
}
function atualizarResumoPix() {
  const recebido = Number($("dpx-recebido").value) || 0;
  const total = Number($("dpx-total").value) || 0;
  const n = Math.max(1, Number($("dpx-parcelas").value) || 1);
  const terceiros = $("dpx-destino-tipo") && $("dpx-destino-tipo").value === "terceiros";
  $("dpx-resumo").textContent = recebido > 0 && total > 0
    ? terceiros
      ? `Vai ${dinheiro(recebido, "BRL")} para ${($("dpx-destinatario") && $("dpx-destinatario").value.trim()) || "terceiros"} e você paga ${dinheiro(total, "BRL")} em ${n}x de ${dinheiro(total / n, "BRL")}${total > recebido ? " (juros de " + dinheiro(total - recebido, "BRL") + ")" : ""}.`
      : `Entra ${dinheiro(recebido, "BRL")} na conta e você paga ${dinheiro(total, "BRL")} em ${n}x de ${dinheiro(total / n, "BRL")}${total > recebido ? " (juros de " + dinheiro(total - recebido, "BRL") + ")" : ""}.`
    : "";
}
$("novo-pix-credito").onclick = () => {
  $("dpx-conta").innerHTML = dados().contas.filter(c => !contaReservada(c))
    .map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join("");
  $("dpx-cartao").innerHTML = '<option value="">Sem cartão (dívida separada)</option>' + dados().cartoes.map(k=>`<option value="${esc(k.id)}">${esc(k.nome)}</option>`).join("");
  $("dpx-data").value = hoje();
  $("dpx-inicio").value = somarMes(mesAtual(), 1);
  if ($("dpx-destino-tipo")) $("dpx-destino-tipo").value = "minha";
  if ($("dpx-destinatario")) $("dpx-destinatario").value = "";
  ajustarDestinoPix();
  $("dlg-pix-credito").showModal();
};
$("dpx-cancelar").onclick = () => $("dlg-pix-credito").close();
["dpx-recebido", "dpx-total", "dpx-parcelas", "dpx-destinatario"].forEach(id => { if ($(id)) $(id).oninput = atualizarResumoPix; });
if ($("dpx-destino-tipo")) $("dpx-destino-tipo").onchange = ajustarDestinoPix;
$("dpx-salvar").onclick = () => {
  const recebido = Number($("dpx-recebido").value) || 0;
  const total = Number($("dpx-total").value) || 0;
  const n = Math.max(1, Number($("dpx-parcelas").value) || 1);
  const terceiros = $("dpx-destino-tipo") && $("dpx-destino-tipo").value === "terceiros";
  if (!$("dpx-conta").value) { alert("Cadastre uma conta livre primeiro (ex.: Santander ou Nubank)."); return; }
  if (terceiros && !($("dpx-destinatario") && $("dpx-destinatario").value.trim())) { alert("Informe quem recebeu o Pix."); return; }
  if (!(recebido > 0) || !(total > 0)) { alert(terceiros ? "Informe o valor do Pix e o total que você vai pagar." : "Informe o saldo que entra e o total que você vai pagar."); return; }
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  dados().lancamentos.push({
    id: uid(), tipo: "pix_credito", data: $("dpx-data").value || hoje(),
    descricao: $("dpx-descricao").value.trim() || "Pix no crédito",
    valor: recebido, totalPagar: total, parcelas: n,
    valorParcela: Math.round(total / n * 100) / 100,
    faturaInicio: $("dpx-inicio").value || somarMes(mesAtual(), 1),
    contaId: $("dpx-conta").value, cartaoId: $("dpx-cartao").value || "", moeda: "BRL", categoria: "Pix no crédito",
    destinoTipo: terceiros ? "terceiros" : "minha",
    destinatario: terceiros ? $("dpx-destinatario").value.trim() : "",
    dono: donoNormalizado((contaPorId($("dpx-conta").value) || {}).dono)
  });
  window.fb.salvarDados();
  $("dlg-pix-credito").close();
  redesenhar();
};
function periodoCompromissos() {
  const tipo = $("comp-periodo-tipo") ? $("comp-periodo-tipo").value : "mes";
  $("comp-mes-box").hidden = tipo !== "mes-especifico";
  $("comp-ano-box").hidden = tipo !== "ano";
  $("comp-inicio-box").hidden = tipo !== "intervalo";
  $("comp-fim-box").hidden = tipo !== "intervalo";
  if (!$("comp-mes").value) $("comp-mes").value = mesAtual();
  if (!$("comp-ano").value) $("comp-ano").value = hoje().slice(0, 4);
  if (!$("comp-inicio").value) $("comp-inicio").value = mesAtual() + "-01";
  if (!$("comp-fim").value) $("comp-fim").value = hoje();
  // meses cobertos pelo periodo (compromisso mensal cai uma vez por mes)
  if (tipo === "ano") return { meses: 12, ini: $("comp-ano").value + "-01-01", fim: $("comp-ano").value + "-12-31", rotulo: "em " + $("comp-ano").value };
  if (tipo === "intervalo") {
    const ini = $("comp-inicio").value, fim = $("comp-fim").value;
    const meses = Math.max(1, (Number(fim.slice(0, 4)) - Number(ini.slice(0, 4))) * 12 + Number(fim.slice(5, 7)) - Number(ini.slice(5, 7)) + 1);
    return { meses, ini, fim, rotulo: `de ${dataBR(ini)} a ${dataBR(fim)}` };
  }
  if (tipo === "todos") return { meses: 1, rotulo: "por mês (cadastro atual)" };
  const m = tipo === "mes-especifico" ? $("comp-mes").value : mesAtual();
  return { meses: 1, ini: m + "-01", fim: m + "-31", rotulo: "em " + mesBR(m) };
}
function compMesAtualSel() { return $("comp-periodo-tipo").value === "mes-especifico" && $("comp-mes").value ? $("comp-mes").value : mesAtual(); }
function atualizarRotuloCompMes() { const e = $("comp-mes-rotulo"); if (e) e.textContent = mesBR(compMesAtualSel()); }
$("comp-mes-ant").onclick = () => { $("comp-periodo-tipo").value = "mes-especifico"; $("comp-mes").value = somarMes(compMesAtualSel(), -1); listaCompromissos(); };
$("comp-mes-prox").onclick = () => { $("comp-periodo-tipo").value = "mes-especifico"; $("comp-mes").value = somarMes(compMesAtualSel(), 1); listaCompromissos(); };
["comp-periodo-tipo", "comp-mes", "comp-ano", "comp-inicio", "comp-fim"].forEach(id => {
  const e = $(id); if (e) e.onchange = () => listaCompromissos();
});
function listaCompromissos() {
  atualizarRotuloCompMes();
  $("novo-compromisso").disabled = !podeEditarSecao("compromissos");
  const assin = compromissos().filter(c => c.tipo === "assinatura" && c.ativo !== false && compromissoValeNoMes(c, mesAtual()));
  $("resumo-assinaturas").textContent = assin.length
    ? `Assinaturas ativas: ${assin.length} · ${dinheiro(assin.reduce((s, c) => s + (Number(c.valor) || 0), 0), "BRL")} por mês no total (inclui as embutidas em outra fatura). Cartão de crédito não entra aqui: ele tem a aba Cartões.`
    : "Nada cadastrado.";
  listaPixCredito();
  const periodoC = periodoCompromissos();
  const secoes = [
    ["boleto", "Contas e boletos (água, luz, telefone, faculdade…)"],
    ["divida", "Dívidas e acordos"],
    ["assinatura", "Assinaturas e streamings"]
  ];
  let totalPeriodo = 0;
  const html = secoes.map(([tipo, titulo]) => {
    const itens = compromissos().filter(c => c.tipo === tipo)
      .sort((a, b) => (Number(a.dia) || 99) - (Number(b.dia) || 99) || String(a.nome).localeCompare(String(b.nome)));
    // Valor no periodo sem dupla contagem: embutido ja esta na outra fatura
    // (o total de assinaturas, com embutidas, fica no resumo acima) e divida
    // nunca soma alem do total ainda devido, nem depois de quitada.
    const valorPeriodo = c => {
      if (c.onde === "embutido" || c.ativo === false) return 0;
      // Meses do periodo em que o compromisso ja vale (mesInicio respeitado:
      // Luz a partir de jan/2027 nao soma em dez/2026, soma de jan em diante)
      let mesesLista;
      if (periodoC.ini && periodoC.fim) {
        mesesLista = [];
        let mes = periodoC.ini.slice(0, 7);
        while (mes <= periodoC.fim.slice(0, 7)) {
          const dia = Math.min(Number(c.dia) || 1, 28);
          const data = mes + "-" + String(dia).padStart(2, "0");
          if (periodoC.meses === 1 || (data >= periodoC.ini && data <= periodoC.fim)) mesesLista.push(mes);
          mes = somarMes(mes, 1);
        }
      } else mesesLista = [mesAtual()]; // todo o historico: valor por mes atual
      const ocorrencias = mesesLista.filter(m => compromissoValeNoMes(c, m)).length;
      const bruto = (Number(c.valor) || 0) * ocorrencias;
      return c.tipo === "divida" ? Math.min(bruto, Math.max(0, Number(c.totalDevido) || 0)) : bruto;
    };
    const valeNoPeriodo = c => {
      if (!periodoC.ini || !periodoC.fim) return true;
      let mes = periodoC.ini.slice(0, 7);
      while (mes <= periodoC.fim.slice(0, 7)) { if (compromissoValeNoMes(c, mes)) return true; mes = somarMes(mes, 1); }
      return false;
    };
    const itensPeriodo = itens.filter(valeNoPeriodo);
    const subtotal = itensPeriodo.reduce((s, c) => s + valorPeriodo(c), 0);
    const subtotalComEmbutidos = itensPeriodo.reduce((s, c) => s + (c.onde === "embutido" ? (Number(c.valor) || 0) : valorPeriodo(c)), 0);
    totalPeriodo += subtotal;
    const linhas = itensPeriodo.length ? itensPeriodo.map(c => {
      const onde = c.onde === "cartao" ? "cobra no cartão " + ((cartaoPorId(c.cartaoId) || {}).nome || "")
        : c.onde === "embutido" ? "embutido em " + (c.embutidoEm || "outra fatura")
        : "conta " + ((contaPorId(c.contaId) || {}).nome || "");
      return `<div class="lanc-linha"><div class="item">
        <div>
          <span class="nome">${esc(c.nome)}</span><span class="chip">${esc(nomeDoDono(c.dono))}</span>
          <small>${c.dia ? "vence dia " + esc(c.dia) + " · " : ""}${c.mesInicio ? "a partir de " + mesBR(c.mesInicio) + " · " : ""}${c.mesFim ? "até " + mesBR(c.mesFim) + " · " : ""}${esc(onde)}${c.tipo === "divida" ? " · ainda deve " + dinheiro(c.totalDevido, "BRL") : ""}${c.onde === "embutido" ? " · não soma no total previsto (já está na outra fatura)" : ""}${c.ultimoPagamento ? " · último pagamento " + dataBR(c.ultimoPagamento) : ""}${c.obs ? " · " + esc(c.obs) : ""}</small>
        </div>
        <div class="direita">
          <span class="saldo">${dinheiro(c.valor, "BRL")}<small>/mês</small></span>
          <button class="editar" data-comp-pagar="${esc(c.id)}" ${podeEditarSecao("compromissos") ? "" : "disabled"}>${c.onde === "embutido" ? "Detalhar" : "Registrar pagamento"}</button>
          <button class="editar" data-comp="${esc(c.id)}" ${podeEditarSecao("compromissos") ? "" : "disabled"}>Editar</button>
        </div>
      </div></div>`;
    }).join("") : `<p class="vazio">Nada nesta seção neste período.</p>`;
    return `<h3 class="secao-comp">${titulo} · ${dinheiro(subtotalComEmbutidos, "BRL")} ${esc(periodoC.rotulo)}${subtotalComEmbutidos !== subtotal ? " (previsto " + dinheiro(subtotal, "BRL") + ", resto embutido)" : ""}</h3>${linhas}`;
  }).join("");
  $("lista-compromissos").innerHTML = html;
  $("comp-resumo-periodo").textContent = `Total previsto ${periodoC.rotulo}: ${dinheiro(totalPeriodo, "BRL")}`;
  document.querySelectorAll("[data-comp]").forEach(b => b.onclick = () => abrirCompromisso(b.dataset.comp));
  document.querySelectorAll("[data-comp-pagar]").forEach(b => b.onclick = () => registrarCompromisso(b.dataset.compPagar));
}
function registrarCompromisso(id) {
  const c = compromissos().find(x => x.id === id);
  if (!c) return;
  if (c.onde === "embutido") {
    if (!confirm(`Detalhar ${c.nome} (${dinheiro(c.valor, "BRL")}) como já dentro de outra fatura? Não mexe no saldo nem conta como gasto novo.`)) return;
    if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
    dados().lancamentos.push({
      id: uid(), tipo: "detalhe", data: hoje(), descricao: c.nome, valor: Number(c.valor) || 0,
      categoria: "Assinaturas", contaId: "", dono: donoNormalizado(c.dono), compromissoId: c.id,
      obs: c.obs || ("embutido em " + (c.embutidoEm || "outra fatura"))
    });
    c.ultimoPagamento = hoje();
    window.fb.salvarDados(); redesenhar(); return;
  }
  lancCompromissoId = c.id;
  abrirLancamento(null);
  $("dl-descricao").value = c.nome;
  $("dl-valor").value = c.valor ?? "";
  $("dl-categoria").value = c.tipo === "assinatura" ? "Assinaturas" : c.tipo === "divida" ? "Outros" : "Contas e boletos";
  preencherDonos(); $("dl-dono").value = donoNormalizado(c.dono);
  if (c.onde === "cartao") {
    $("dl-forma").value = "credito";
    if (c.cartaoId) $("dl-cartao").value = c.cartaoId;
    $("dl-parcelas").value = 1; recalcularParcela();
  } else {
    $("dl-forma").value = "pix";
    if (c.contaId) $("dl-conta").value = c.contaId;
  }
  ajustarFormularioLanc();
}
let compEditando = null;
function ajustarFormularioComp() {
  $("dcomp-total-box").hidden = $("dcomp-tipo").value !== "divida";
  $("dcomp-conta-box").hidden = $("dcomp-onde").value !== "conta";
  $("dcomp-cartao-box").hidden = $("dcomp-onde").value !== "cartao";
  $("dcomp-embutido-box").hidden = $("dcomp-onde").value !== "embutido";
}
$("dcomp-tipo").onchange = ajustarFormularioComp;
$("dcomp-onde").onchange = ajustarFormularioComp;
function abrirCompromisso(id) {
  compEditando = id || null;
  const c = compromissos().find(x => x.id === id) || {};
  $("dcomp-titulo").textContent = id ? "Editar" : "Novo boleto, dívida ou assinatura";
  $("dcomp-tipo").value = c.tipo || "boleto";
  $("dcomp-nome").value = c.nome || "";
  $("dcomp-valor").value = c.valor ?? "";
  $("dcomp-dia").value = c.dia ?? "";
  $("dcomp-mes-inicio").value = c.mesInicio || "";
  $("dcomp-mes-fim").value = c.mesFim || "";
  $("dcomp-onde").value = c.onde || "conta";
  $("dcomp-conta").innerHTML = dados().contas.map(x => `<option value="${esc(x.id)}">${esc(x.nome)}</option>`).join("");
  $("dcomp-cartao").innerHTML = dados().cartoes.map(x => `<option value="${esc(x.id)}">${esc(x.nome)}</option>`).join("");
  if (c.contaId) $("dcomp-conta").value = c.contaId;
  if (c.cartaoId) $("dcomp-cartao").value = c.cartaoId;
  $("dcomp-total").value = c.totalDevido ?? "";
  preencherDonos(); $("dcomp-dono").value = donoNormalizado(c.dono);
  $("dcomp-embutido-em").value = c.embutidoEm || "";
  $("dcomp-obs").value = c.obs || "";
  ajustarFormularioComp();
  $("dcomp-excluir").hidden = !id;
  $("dlg-compromisso").showModal();
}
$("novo-compromisso").onclick = () => abrirCompromisso(null);
$("dcomp-cancelar").onclick = () => $("dlg-compromisso").close();
$("dcomp-salvar").onclick = () => {
  const nome = $("dcomp-nome").value.trim();
  if (!nome) { alert("Dê um nome."); return; }
  const anterior = compromissos().find(x => x.id === compEditando) || {};
  const c = {
    ...anterior, id: compEditando || uid(), tipo: $("dcomp-tipo").value, nome,
    valor: Number($("dcomp-valor").value) || 0, dia: Number($("dcomp-dia").value) || "",
    mesInicio: $("dcomp-mes-inicio").value || "",
    mesFim: $("dcomp-mes-fim").value || "",
    onde: $("dcomp-onde").value, contaId: $("dcomp-conta").value || "", cartaoId: $("dcomp-cartao").value || "",
    totalDevido: Number($("dcomp-total").value) || 0, dono: $("dcomp-dono").value,
    embutidoEm: $("dcomp-embutido-em").value.trim(), obs: $("dcomp-obs").value.trim(), ativo: true
  };
  if (!Array.isArray(dados().compromissos)) dados().compromissos = [];
  const i = dados().compromissos.findIndex(x => x.id === c.id);
  if (i >= 0) dados().compromissos[i] = c; else dados().compromissos.push(c);
  window.fb.salvarDados();
  $("dlg-compromisso").close();
  redesenhar();
};
$("dcomp-excluir").onclick = () => {
  const c = compromissos().find(x => x.id === compEditando);
  if (!c || !confirm("Excluir " + c.nome + "? Os lançamentos já feitos continuam.")) return;
  dados().compromissos = compromissos().filter(x => x.id !== c.id);
  window.fb.salvarDados();
  $("dlg-compromisso").close();
  redesenhar();
};


// ---- Transporte (cartão Urbs) ----
function valorBR(v) {
  if (typeof v === "number") return v;
  const s = String(v || "").trim().replace(/\s/g, "");
  if (!s) return 0;
  // 1.234,56 (BR) ou 14.23 (ponto decimal) ou 14,23 (virgula)
  const norm = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  return Number(norm) || 0;
}
function contaVale(c) { return c && c.tipo === "beneficio"; }
function saldoBolso(conta, bolso, fim) {
  let s = valorBR(bolso === "alimentacao" ? conta.sodexoAlimentacao : conta.sodexoRefeicao);
  lancamentos().forEach(l => {
    if (l.contaId !== conta.id || l.bolso !== bolso) return;
    if (fim && (l.data || "") > fim) return;
    if (l.tipo === "entrada") s += Number(l.valor) || 0;
    if (l.tipo === "saida" && l.forma !== "credito") s -= Number(l.valor) || 0;
  });
  return s;
}
function saldoTransporte() {
  let s = Number((dados().transporte || {}).saldoInicial) || 0;
  lancamentos().forEach(l => {
    if (l.tipo === "transporte_compra") s += Number(l.valorSaldo) || 0;
    if (l.tipo === "transporte_uso") s -= Number(l.valor) || 0;
  });
  return s;
}
function listaTransporte() {
  const semConta = !podeEditarSecao("transporte") || !dados().contas.length;
  $("transporte-comprar").disabled = semConta;
  $("transporte-usar").disabled = !podeEditarSecao("transporte");
  $("transporte-saldo-inicial").disabled = !podeEditarSecao("transporte");
  const compras = lancamentos().filter(l => l.tipo === "transporte_compra");
  const taxas = compras.reduce((s, l) => s + (Number(l.taxa) || 0), 0);
  $("transporte-resumo").innerHTML =
    `<div class="resumo"><div class="rotulo">Saldo no cartão Urbs</div><div class="valor positivo">${dinheiro(saldoTransporte(), "BRL")}</div><div class="detalhe">Saldo inicial + compras − usos</div></div>` +
    `<div class="resumo"><div class="rotulo">Taxas já pagas</div><div class="valor negativo">${dinheiro(taxas, "BRL")}</div><div class="detalhe">Taxa não vira saldo</div></div>`;
  const movs = lancamentos().filter(l => l.tipo === "transporte_compra" || l.tipo === "transporte_uso")
    .sort((a, b) => (b.data || "").localeCompare(a.data || "") || (b.criadoEm || 0) - (a.criadoEm || 0));
  $("lista-transporte").innerHTML = movs.length ? movs.map(l => `
    <div class="item">
      <div><span class="nome">${l.tipo === "transporte_compra" ? "Compra de saldo" : "Uso"}</span>
      <small>${dataBR(l.data)}${l.tipo === "transporte_compra" ? ` · ${esc(l.modalidade || "")} · saldo ${dinheiro(l.valorSaldo, "BRL")} + taxa ${dinheiro(l.taxa, "BRL")} · saiu de ${esc((contaPorId(l.contaId) || {}).nome || "?")}` : ""}${l.obs ? " · " + esc(l.obs) : ""}</small></div>
      <div class="direita"><span class="saldo ${l.tipo === "transporte_compra" ? "positivo" : "negativo"}">${l.tipo === "transporte_compra" ? "+" + dinheiro(l.valorSaldo, "BRL") : "−" + dinheiro(l.valor, "BRL")}</span>
      <button class="editar" data-transp-excluir="${esc(l.id)}" ${podeEditarSecao("transporte") ? "" : "disabled"}>Excluir</button></div>
    </div>`).join("")
    : `<p class="vazio">Nenhuma compra de saldo ainda.</p>`;
  document.querySelectorAll("[data-transp-excluir]").forEach(b => b.onclick = () => {
    if (!confirm("Excluir este movimento de transporte?")) return;
    dados().lancamentos = lancamentos().filter(x => x.id !== b.dataset.transpExcluir);
    window.fb.salvarDados(); redesenhar();
  });
}
function atualizarTotalTransporte() {
  const saldo = Number($("dt-valor-saldo").value) || 0;
  const taxa = Number($("dt-taxa").value) || 0;
  $("dt-total").textContent = `Total que sai da conta: ${dinheiro(saldo + taxa, "BRL")} — entram ${dinheiro(saldo, "BRL")} de saldo no cartão e ${dinheiro(taxa, "BRL")} de taxa não viram saldo.`;
}
$("transporte-comprar").onclick = () => {
  $("dt-data").value = hoje();
  $("dt-valor-saldo").value = ""; $("dt-taxa").value = ""; $("dt-obs").value = "";
  $("dt-conta").innerHTML = dados().contas.map(c =>
    `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(c.moeda)})</option>`).join("");
  const bb = dados().contas.find(c => /brasil/i.test(c.nome));
  if (bb) $("dt-conta").value = bb.id;
  $("dt-valor-saldo").oninput = atualizarTotalTransporte;
  $("dt-taxa").oninput = atualizarTotalTransporte;
  atualizarTotalTransporte();
  $("dlg-transporte").showModal();
};
$("dt-cancelar").onclick = () => $("dlg-transporte").close();
$("dt-salvar").onclick = () => {
  const valorSaldo = Number($("dt-valor-saldo").value) || 0;
  const taxa = Number($("dt-taxa").value) || 0;
  if (!(valorSaldo > 0)) { alert("Informe o valor do saldo que entra no cartão."); return; }
  if (!$("dt-conta").value) { alert("Cadastre a conta de onde você paga (ex.: Banco do Brasil) na aba Contas."); return; }
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  dados().lancamentos.push({
    id: uid(), tipo: "transporte_compra", data: $("dt-data").value || hoje(),
    descricao: "Saldo Urbs", valor: valorSaldo + taxa, valorSaldo, taxa,
    modalidade: $("dt-modalidade").value, contaId: $("dt-conta").value,
    categoria: "Transporte", dono: meuEmail(), obs: $("dt-obs").value.trim()
  });
  window.fb.salvarDados();
  $("dlg-transporte").close();
  redesenhar();
};
$("transporte-usar").onclick = () => {
  $("dtu-data").value = hoje(); $("dtu-valor").value = ""; $("dtu-obs").value = "";
  $("dlg-transporte-uso").showModal();
};
$("dtu-cancelar").onclick = () => $("dlg-transporte-uso").close();
$("dtu-salvar").onclick = () => {
  const valor = Number($("dtu-valor").value) || 0;
  if (!(valor > 0)) { alert("Informe o valor usado."); return; }
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  dados().lancamentos.push({
    id: uid(), tipo: "transporte_uso", data: $("dtu-data").value || hoje(),
    descricao: "Uso Urbs", valor, categoria: "Transporte", dono: meuEmail(), obs: $("dtu-obs").value.trim()
  });
  window.fb.salvarDados();
  $("dlg-transporte-uso").close();
  redesenhar();
};
$("transporte-saldo-inicial").onclick = () => {
  const atual = Number((dados().transporte || {}).saldoInicial) || 0;
  const v = prompt("Saldo que já existe hoje no cartão Urbs (R$):", String(atual).replace(".", ","));
  if (v === null) return;
  const n = Number(String(v).replace(/\./g, "").replace(",", "."));
  if (isNaN(n)) { alert("Valor inválido."); return; }
  dados().transporte = { saldoInicial: n };
  window.fb.salvarDados(); redesenhar();
};

// ---- Compartilhar com outra pessoa (permissões por seção) ----
// Controles de edição de cada seção: em "Só ver" eles desligam, mas navegação
// de mês, filtros, busca e cliques de detalhe continuam funcionando.
const CONTROLES_EDICAO = {
  painel: ["organizar-painel"],
  contas: ["nova-conta", "novo-cambio"],
  lancamentos: ["nova-receita", "novo-lancamento", "nova-transferencia", "novo-pix-credito", "nova-prevista"],
  cartoes: ["novo-cartao"],
  compromissos: ["novo-compromisso"],
  transporte: ["transporte-comprar", "transporte-usar", "transporte-saldo-inicial"],
  casa: ["salvar-casa"],
  dados: ["convidar", "convite-email"]
};
// Roda DEPOIS de renderizar as listas (ver redesenhar), pra pegar também os
// botões dinâmicos (editar/excluir/pagar/estornar/confirmar) recém-criados.
function aplicarPermissoes() {
  const espaco = window.fb.espaco; if (!espaco) return;
  const botoes = [...document.querySelectorAll(".abas button")];
  botoes.forEach(b => { b.hidden = !podeVerSecao(b.dataset.aba); });
  const visiveis = botoes.filter(b => !b.hidden);
  const ativa = botoes.find(b => b.classList.contains("ativa") && !b.hidden);
  const alvo = ativa || visiveis[0] || null;
  botoes.forEach(b => b.classList.toggle("ativa", !!alvo && b === alvo));
  SECOES.forEach(([secao]) => {
    const el = $("aba-" + secao); if (!el) return;
    el.hidden = !alvo || alvo.dataset.aba !== secao || !podeVerSecao(secao);
  });
  // Módulos: se perdeu o acesso ao módulo aberto, volta pra tela inicial.
  if (moduloAtual === "financas" && !temAcessoFinancas()) moduloAtual = "inicio";
  if (moduloAtual === "lista" && !temAcessoLista()) moduloAtual = "inicio";
  const inicio = $("modulo-inicio"), modFin = $("modulo-financas"), modLista = $("modulo-lista");
  if (inicio) inicio.hidden = moduloAtual !== "inicio";
  if (modFin) modFin.hidden = moduloAtual !== "financas";
  if (modLista) modLista.hidden = moduloAtual !== "lista";
  const btnFin = $("entrar-financas"), btnLista = $("entrar-lista");
  if (btnFin) btnFin.disabled = !temAcessoFinancas();
  if (btnLista) btnLista.disabled = !temAcessoLista();
  const acFin = $("acesso-financas"), acLista = $("acesso-lista");
  if (acFin) acFin.textContent = temAcessoFinancas() ? "Entrar →" : "Sem acesso";
  if (acLista) acLista.textContent = temAcessoLista() ? "Entrar →" : "Sem acesso";
  const carregando = $("carregando");
  if (carregando) {
    if (!alvo && !temAcessoLista()) {
      carregando.hidden = false;
      carregando.textContent = "Sem acesso. Peça liberação ao dono.";
    } else if (String(carregando.textContent || "").startsWith("Você ainda não tem acesso")) {
      carregando.hidden = true;
    }
  }
  if (!podeEditarSecao("painel") && organizandoPainel) {
    organizandoPainel = false;
    document.body.classList.remove("organizando");
    const btn = $("organizar-painel"); if (btn) btn.textContent = "Organizar quadrantes";
    const ajuda = $("organizar-ajuda"); if (ajuda) ajuda.hidden = true;
  }
  SECOES.forEach(([secao]) => {
    // Convidar e mudar permissões é só do dono, mesmo com "editar" em Dados.
    const pode = secao === "dados" ? ehDonoEspaco() : podeEditarSecao(secao);
    if (pode) return;
    (CONTROLES_EDICAO[secao] || []).forEach(id => { const el = $(id); if (el) el.disabled = true; });
    const caixa = $("aba-" + secao);
    if (caixa && caixa.querySelectorAll)
      caixa.querySelectorAll("button.editar, [data-casa], .olho, .mover").forEach(el => { el.disabled = true; });
  });
  // Lista de compras em "Só ver": navegação e comparação continuam, edição não.
  const controlesLista = ["lista-avulsa", "lista-criar", "lista-excluir", "lista-nova-nome", "lista-mercado", "item-nome", "item-qtd",
     "item-preco", "item-codigo", "item-camera", "item-salvar", "planejamento-nome", "planejamento-qtd", "planejamento-adicionar", "nota-chave", "nota-qr", "nota-anexar", "nota-anexo-arquivo", "nota-sefaz", "nota-abrir-oficial", "nota-colar", "nota-itens", "nota-desconto", "nota-valor-pago", "nota-limpar", "nota-descricao", "nota-data", "nota-categoria", "nota-dividir", "nota-parte", "nota-pagamento-adicionar", "nota-lancar",
     "notaav-chave", "notaav-qr", "notaav-anexar", "notaav-anexo-arquivo", "notaav-sefaz", "notaav-abrir-oficial", "notaav-colar", "notaav-itens", "notaav-descricao", "notaav-valor", "notaav-data",
     "notaav-total-itens", "notaav-desconto", "notaav-dividir", "notaav-parte", "notaav-categoria", "notaav-pagamento-adicionar", "notaav-lancar", "notaav-limpar"];
  controlesLista.forEach(id => { const el = $(id); if (el) el.disabled = !podeEditarSecao("lista"); });
  if (compraListaLancada())
    ["nota-descricao", "nota-data", "nota-categoria", "nota-dividir", "nota-parte", "nota-pagamento-adicionar", "nota-lancar"]
      .forEach(id => { const el = $(id); if (el) el.disabled = true; });
  if (!podeEditarSecao("lista")) {
    const caixaLista = $("modulo-lista");
    if (caixaLista && caixaLista.querySelectorAll)
      caixaLista.querySelectorAll("[data-item-pego], [data-item-editar], [data-item-excluir], [data-pag-campo], [data-pag-remover]")
        .forEach(el => { el.disabled = true; });
  }
  const fab = $("fab-novo");
  if (fab) fab.hidden = moduloAtual !== "financas" || !podeEditarSecao("lancamentos");
  const rotuloPermLista = $("lista-permissao");
  if (rotuloPermLista) rotuloPermLista.textContent = ehDonoEspaco() ? "acesso total"
    : podeEditarSecao("lista") ? "pode editar" : "só ver";
}

// Grade do dono: permissões atuais de cada membro, carregadas do Firestore.
let permissoesMembros = null;      // { email: { secao: "sem"|"ver"|"editar" } }
let permissoesCarregando = false;
let permissoesErro = "";
function opcoesPermissao(atual) {
  return [["sem", "Sem acesso"], ["ver", "Só ver"], ["editar", "Pode editar"]]
    .map(([v, rotulo]) => `<option value="${v}"${v === atual ? " selected" : ""}>${rotulo}</option>`).join("");
}
function gradePermissoes(email) {
  const atuais = (permissoesMembros || {})[email] || {};
  const campos = PERMISSOES_GRADE.map(([secao, rotulo]) => {
    const v = ["ver", "editar"].includes(atuais[secao]) ? atuais[secao] : "sem";
    return `<label class="perm-campo"><span class="perm-rotulo">${esc(rotulo)}</span><select data-perm="${secao}" data-email="${esc(email)}" aria-label="Permissão de ${esc(nomeDaPessoa(email))} em ${esc(rotulo)}">${opcoesPermissao(v)}</select></label>`;
  }).join("");
  return `<div class="grade-permissoes">${campos}</div>
    <div class="acoes perm-acoes"><button class="btn sec" data-perm-salvar="${esc(email)}">Salvar permissões</button><span class="perm-status" data-perm-status="${esc(email)}" role="status"></span></div>`;
}
function listaMembros() {
  const espaco = window.fb.espaco;
  const membros = (espaco && espaco.membrosEmails) || [];
  const dono = ehDonoEspaco();
  if (dono && permissoesMembros === null && !permissoesCarregando
      && typeof window.fb.listarPermissoesMembros === "function") {
    permissoesCarregando = true;
    window.fb.listarPermissoesMembros()
      .then(mapa => { permissoesMembros = mapa || {}; permissoesErro = ""; })
      .catch(e => { permissoesMembros = {}; permissoesErro = (e && e.message) || "erro ao carregar"; })
      .then(() => { permissoesCarregando = false; listaMembros(); });
  }
  $("lista-membros").innerHTML = membros.map(e => {
    const ehDono = e === ((espaco && espaco.donoEmail) || "");
    const cabeca = `<div><span class="nome">${esc(nomeDaPessoa(e))}</span><small>${esc(e)} · ${ehDono ? "dono do espaço · acesso total" : dono ? "ajuste o acesso por seção abaixo" : "membro do espaço"}</small></div>`;
    if (!dono || ehDono) return `<div class="item">${cabeca}</div>`;
    const corpo = permissoesMembros === null
      ? `<p class="vazio">Carregando permissões…</p>`
      : gradePermissoes(e);
    return `<div class="membro-permissoes">${cabeca}${corpo}</div>`;
  }).join("") + (dono && permissoesErro
    ? `<p class="vazio">Permissões não carregaram (${esc(permissoesErro)}). Recarregue a página.</p>` : "");
  $("convidar").disabled = !dono;
  $("convidar").hidden = !dono;
  const campoConvite = $("convite-email");
  if (campoConvite) { campoConvite.disabled = !dono; campoConvite.hidden = !dono; }
  if (!dono) return;
  // Mexer num select já guarda no cache: redesenhar (snapshot) não perde a escolha.
  document.querySelectorAll("[data-perm]").forEach(sel => {
    sel.onchange = () => {
      if (!permissoesMembros) permissoesMembros = {};
      const email = sel.dataset.email;
      permissoesMembros[email] = permissoesMembros[email] || {};
      permissoesMembros[email][sel.dataset.perm] = sel.value;
    };
  });
  document.querySelectorAll("[data-perm-salvar]").forEach(btn => {
    if (permissoesErro) btn.disabled = true; // sem carregar o atual, não sobrescreve
    btn.onclick = async () => {
      const email = btn.dataset.permSalvar;
      const mapa = {};
      PERMISSOES_GRADE.forEach(([secao]) => { mapa[secao] = "sem"; });
      document.querySelectorAll("[data-perm]").forEach(sel => {
        if (sel.dataset.email === email) mapa[sel.dataset.perm] = sel.value;
      });
      const status = [...document.querySelectorAll("[data-perm-status]")]
        .find(el => el.dataset.permStatus === email);
      if (typeof window.fb.salvarPermissoesMembro !== "function") {
        alert("Não consegui salvar: recarregue a página e tente de novo."); return;
      }
      btn.disabled = true; btn.textContent = "Salvando…";
      if (status) status.textContent = "";
      try {
        const salvo = await window.fb.salvarPermissoesMembro(email, mapa);
        if (!permissoesMembros) permissoesMembros = {};
        permissoesMembros[email] = salvo || mapa;
        btn.textContent = "Salvar permissões";
        if (status) status.textContent = "Permissões salvas ✓";
      } catch (e) {
        btn.textContent = "Salvar permissões";
        alert("Não consegui salvar as permissões: " + ((e && e.message) || e));
      } finally {
        btn.disabled = false;
      }
    };
  });
}
$("convidar").onclick = async () => {
  const email = $("convite-email").value.trim();
  if (!email) { alert("Informe o e-mail."); return; }
  try {
    await window.fb.convidar(email);
    $("convite-email").value = "";
    permissoesMembros = null;
    listaMembros();
    alert("Convite registrado.");
  } catch (e) { alert("Não consegui convidar: " + e.message); }
};

// ---- Módulo Lista de compras (v90) ----
// Dados em documento separado (dados/lista no Firestore, ver firebase.js):
// mexer na lista nunca reescreve o documento principal das finanças.
function listaComprasDados() {
  if (!window.fb.listaDados || typeof window.fb.listaDados !== "object")
    window.fb.listaDados = { listas: [] };
  if (!Array.isArray(window.fb.listaDados.listas)) window.fb.listaDados.listas = [];
  // v93: código→nome aprendido, compartilhado no espaço (Lucas e Emily reaproveitam)
  if (!window.fb.listaDados.produtosAprendidos || typeof window.fb.listaDados.produtosAprendidos !== "object")
    window.fb.listaDados.produtosAprendidos = {};
  if (!Array.isArray(window.fb.listaDados.notasAvulsas)) window.fb.listaDados.notasAvulsas = [];
  return window.fb.listaDados;
}
function produtoAprendidoCompartilhado(codigo) {
  codigo = soDigitos(codigo);
  const mapa = listaComprasDados().produtosAprendidos;
  if (mapa[codigo]) return mapa[codigo];
  // Aproveita também itens já registrados em qualquer lista do espaço.
  for (const l of listasCompras())
    for (const i of (l.itens || []))
      if (soDigitos(i.codigo) === codigo && i.nome && !String(i.nome).startsWith("Produto ")) return i.nome;
  return "";
}
function aprenderProdutoCompartilhado(codigo, nome) {
  codigo = soDigitos(codigo); nome = String(nome || "").trim();
  if (!codigo || !nome || nome.startsWith("Produto ")) return;
  const mapa = listaComprasDados().produtosAprendidos;
  if (mapa[codigo] === nome) return;
  mapa[codigo] = nome;
  if (podeEditarSecao("lista")) salvarListaCompras();
}
const listasCompras = () => listaComprasDados().listas;
let listaAtualId = "";
let itemEditandoId = "";
function ehCompraAvulsa(l) { return !!l && l.tipo === "avulsa"; }
// v100: lista criada em "+ Nova lista" nasce de planejamento: inclusao simples
// (so nome/quantidade) no topo; bipar codigo, preco e nota ficam abaixo.
// Compra avulsa e listas antigas nao mostram o bloco de planejamento.
function ehListaPlanejamento(l) { return !!l && !ehCompraAvulsa(l) && l.planejamento === true; }
function listaAtual() {
  const listas = listasCompras();
  return listas.find(l => l.id === listaAtualId) || listas[0] || null;
}
function salvarListaCompras() {
  if (typeof window.fb.salvarLista === "function") window.fb.salvarLista();
}
const arred2 = v => Math.round((Number(v) || 0) * 100) / 100;
function totalItensLista(itens, soPegos) {
  return arred2((itens || []).filter(i => !soPegos || i.pego)
    .reduce((s, i) => s + (Number(i.qtd) || 0) * (Number(i.preco) || 0), 0));
}
function normalizarNomeProduto(nome) {
  return String(nome || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}
const soDigitos = v => String(v || "").replace(/\D/g, "");
function extrairChaveNFCe(texto) {
  const digitos = soDigitos(texto);
  const m = digitos.match(/\d{44}/);
  return m ? m[0] : "";
}
// v101: o campo da nota mostra SO a chave de 44 digitos. A URL completa do
// QR (fazenda.pr.gov.br/...?p=CHAVE|2|1|1|HASH) fica guardada internamente,
// por campo, porque e ela que "Abrir nota oficial" e a busca na SEFAZ usam.
const urlsNotaQR = { "nota-chave": "", "notaav-chave": "" };
function guardarUrlNotaQR(campoId, texto) {
  const bruto = String(texto || "").trim();
  if (!campoId || !/fazenda\.pr\.gov\.br/i.test(bruto) || !extrairChaveNFCe(bruto)) return "";
  urlsNotaQR[campoId] = bruto.replace(/^http:/i, "https:");
  return urlsNotaQR[campoId];
}
function urlNotaQRGuardada(campo) {
  if (!campo) return "";
  const url = urlsNotaQR[campo.id] || "";
  // So vale se for da mesma nota que esta no campo (trocar a chave invalida).
  return url && extrairChaveNFCe(url) === extrairChaveNFCe(campo.value) ? url : "";
}
// Colar/ler a URL do QR vira so a chave no campo; a URL fica guardada acima.
function normalizarCampoChaveNota(campo) {
  if (!campo) return "";
  const texto = String(campo.value || "").trim();
  const chave = extrairChaveNFCe(texto);
  if (!chave) return "";
  guardarUrlNotaQR(campo.id, texto);
  if (texto !== chave) campo.value = chave;
  return chave;
}
// Itens da nota colados: "nome; quantidade; preço unitário; código" por linha.
// Aceita ; | ou tab como separador e vírgula brasileira nos números.
// v103: texto com cara de pagina da SEFAZ (selecionar tudo e copiar) vai
// PRIMEIRO para o parser da SEFAZ; antes ele caia no formato manual e
// gerava itens errados (codigo virando nome etc.), sem nunca tentar o outro.
function parseItensNota(texto) {
  const bruto = String(texto || "");
  const pareceSefaz = /qtde|qtd\.?\s*:|(?:vl|vi|v1)\.?\s*unit|valor\s+unit|c[óoe]d[i1l]go\s*:|danfe|documento\s+auxiliar|chave\s+de\s+acesso|qtd\.?\s*total\s+de\s+itens/i.test(bruto)
    || /\t/.test(bruto);
  if (pareceSefaz) {
    const sefaz = parseTextoNotaSefaz(bruto);
    return sefaz.length ? sefaz : parseItensNotaColados(bruto);
  }
  const colados = parseItensNotaColados(bruto);
  return colados.length ? colados : parseTextoNotaSefaz(bruto);
}
const RE_NUM_NOTA = /^-?\d{1,3}(?:\.\d{3})*,\d+$|^-?\d+\.\d+$|^-?\d+$/;
function ehNumeroNota(texto) {
  return RE_NUM_NOTA.test(String(texto || "").trim().replace(/^R\$\s*/i, ""));
}
function nomeItemNotaValido(nome) {
  const n = String(nome || "").trim();
  if (n.length < 2 || !/[a-zA-ZÀ-ÿ]{2,}/.test(n)) return false;
  if (/^(un|und|kg|g|lt|l|ml|pc|pct|cx|fd|mt|m|dz|par|kit)$/i.test(n)) return false;
  if (/^(total|subtotal|desconto|descontos|acrescimo|acréscimo|valor|forma|pagamento|troco|tributo|tributos|quantidade|descricao|descrição|codigo|código|qtd|qtde|unidade|item|itens)$/i.test(n)) return false;
  if (/qtd\.?\s*total\s+de\s+itens|valor\s+(total|a\s+pagar)|forma\s+de\s+pagamento|chave\s+de\s+acesso|documento\s+auxiliar|nota\s+fiscal\s+de\s+consumidor|^(?:vl|vi|v1|valor)\.?\s*(?:total|unit)/i.test(n)) return false;
  return true;
}
function parseItensNotaColados(texto) {
  return String(texto || "").split(/\r?\n/).map(linha => linha.trim()).filter(Boolean)
    .map(linha => {
      const partes = linha.split(/[;|\t]/).map(x => x.trim());
      if (partes.length < 3) return null;
      const nome = partes[0];
      // Formato manual exige nome de verdade e qtd/preco numericos; linha de
      // tabela da SEFAZ (codigo primeiro) nao pode virar item errado aqui.
      if (!nomeItemNotaValido(nome) || !ehNumeroNota(partes[1]) || !ehNumeroNota(partes[2])) return null;
      const qtd = parseValorBR(partes[1]);
      const preco = parseValorBR(partes[2]);
      const codigo = soDigitos(partes[3] || "");
      if (!(qtd > 0) || qtd > 100000 || !(preco >= 0)) return null;
      return { id: uid(), nome, qtd, preco, codigo };
    }).filter(Boolean);
}
// v112: codigo de barras compara so digitos dos dois lados; EAN-13 e o
// mesmo codigo sem o zero a esquerda (UPC) tambem casam.
function codigosProdutoIguais(a, b) {
  a = soDigitos(a); b = soDigitos(b);
  if (!a || !b) return false;
  if (a === b) return true;
  const sa = a.replace(/^0+/, ""), sb = b.replace(/^0+/, "");
  return sa.length >= 8 && sa === sb;
}
// Compara prateleira × nota: casa por código de barras e, sem código,
// pelo nome normalizado. Diferença a mais = (nota - prateleira) × qtd da nota.
function compararNota(itensLista, itensNota, opcoes) {
  const usados = new Set();
  const linhas = (itensNota || []).map(nota => {
    let item = null;
    // Codigo pode ter ficado grudado no nome (OCR): aproveita mesmo assim.
    const codNota = soDigitos(nota.codigo)
      || (String(nota.nome || "").match(/\d{8,14}/) || [""])[0];
    if (codNota) item = (itensLista || []).find(i => !usados.has(i.id)
      && codigosProdutoIguais(i.codigo, codNota)) || null;
    if (!item) item = (itensLista || []).find(i => !usados.has(i.id)
      && normalizarNomeProduto(i.nome) === normalizarNomeProduto(nota.nome)) || null;
    if (item) usados.add(item.id);
    const precoPrateleira = item ? Number(item.preco) || 0 : null;
    const diferencaUnitaria = item ? arred2((Number(nota.preco) || 0) - precoPrateleira) : null;
    return { nota, item, precoPrateleira, diferencaUnitaria,
      diferencaTotal: item ? arred2(diferencaUnitaria * (Number(nota.qtd) || 0)) : null };
  });
  const foraDaNota = (itensLista || []).filter(i => !usados.has(i.id));
  // v105: desconto da nota abate do total; o que vale como pago e
  // total dos itens - desconto (+ acrescimo, se houver).
  const totalItensNota = totalItensLista(itensNota);
  const descontoBruto = typeof opcoes === "number" ? opcoes : Number(opcoes && opcoes.desconto) || 0;
  const acrescimoNota = arred2(Math.max(0, Number(opcoes && opcoes.acrescimo) || 0));
  const descontoNota = arred2(Math.min(Math.max(0, descontoBruto), totalItensNota + acrescimoNota));
  const valorPagoNota = arred2(Math.max(0, totalItensNota - descontoNota + acrescimoNota));
  const totalAMaisBruto = arred2(linhas.reduce((s, l) => s + Math.max(0, l.diferencaTotal || 0), 0));
  return {
    linhas, foraDaNota,
    totalItensNota, totalNotaBruto: totalItensNota, descontoNota, acrescimoNota,
    valorPagoNota, totalNota: valorPagoNota,
    totalAMaisLiquido: arred2(Math.max(0, totalAMaisBruto - descontoNota)),
    totalPrateleiraCasados: arred2(linhas.filter(l => l.item)
      .reduce((s, l) => s + l.precoPrateleira * (Number(l.nota.qtd) || 0), 0)),
    totalAMais: arred2(linhas.reduce((s, l) => s + Math.max(0, l.diferencaTotal || 0), 0)),
    totalAMenos: arred2(linhas.reduce((s, l) => s + Math.min(0, l.diferencaTotal || 0), 0))
  };
}
function ultimoPrecoProduto(item, listaId) {
  // Histórico simples: último preço do mesmo produto em outra lista.
  let achado = null;
  listasCompras().forEach(l => {
    if (l.id === listaId) return;
    (l.itens || []).forEach(i => {
      const mesmo = (item.codigo && codigosProdutoIguais(i.codigo, item.codigo))
        || normalizarNomeProduto(i.nome) === normalizarNomeProduto(item.nome);
      if (mesmo && Number(i.preco) > 0) achado = { preco: Number(i.preco), mercado: l.mercado || l.nome || "" };
    });
  });
  return achado;
}
function renderListaCompras() {
  const sel = $("lista-atual"); if (!sel) return;
  const listas = listasCompras();
  const atual = listaAtual();
  if (atual) listaAtualId = atual.id;
  sel.innerHTML = listas.length
    ? listas.map(l => `<option value="${esc(l.id)}">${ehCompraAvulsa(l) ? "🛒 " : ""}${esc(l.nome || "Lista")}${l.mercado ? " · " + esc(l.mercado) : ""}</option>`).join("")
    : `<option value="">Nenhuma lista ainda</option>`;
  sel.value = atual ? atual.id : "";
  const mercado = $("lista-mercado");
  if (mercado && document.activeElement !== mercado) mercado.value = atual ? (atual.mercado || "") : "";
  const itens = atual && Array.isArray(atual.itens) ? atual.itens : [];
  const total = totalItensLista(itens), pegos = totalItensLista(itens, true);
  const qtdPegos = itens.filter(i => i.pego).length;
  const avulsa = ehCompraAvulsa(atual);
  const planejamento = ehListaPlanejamento(atual);
  if ($("planejamento-lista")) $("planejamento-lista").hidden = !planejamento;
  // Na lista de planejamento, os itens ficam logo abaixo do bloco simples e
  // as opcoes de bipar/preco/nota vem depois; nas demais, ordem de sempre.
  const caixaItens = $("lista-itens");
  if (planejamento && $("planejamento-lista") && typeof $("planejamento-lista").after === "function" && caixaItens)
    $("planejamento-lista").after(caixaItens);
  else if (!planejamento && $("item-codigo-status") && typeof $("item-codigo-status").after === "function" && caixaItens)
    $("item-codigo-status").after(caixaItens);
  const unidadesCarrinho = itens.filter(i => i.pego).reduce((s, i) => s + (Number(i.qtd) || 0), 0);
  $("lista-totais").innerHTML = (avulsa ? [
    ["Total da compra", dinheiro(pegos, "BRL"), "somando pelo preço de prateleira"],
    ["No carrinho", String(unidadesCarrinho).replace(".", ",") + " un.", qtdPegos + " produto(s) registrado(s)"],
    ["Fora do carrinho", dinheiro(arred2(total - pegos), "BRL"), "desmarcado = devolvido à prateleira"]
  ] : [
    ["Total da lista", dinheiro(total, "BRL"), itens.length + " item(ns)"],
    ["Já peguei", dinheiro(pegos, "BRL"), qtdPegos + " de " + itens.length + " item(ns)"],
    ["Falta pegar", dinheiro(arred2(total - pegos), "BRL"), "pelo preço de prateleira"]
  ]).map(([rotulo, valor, detalhe], idx) =>
    `<div class="resumo${idx === 0 ? " principal" : ""}"><span class="rotulo">${rotulo}</span><span class="valor">${valor}</span><span class="detalhe">${detalhe}</span></div>`).join("");
  // Barra fixa de total (v93): valor final sempre visível enquanto bipa.
  if ($("lista-total-fixo-valor")) {
    $("lista-total-fixo-rotulo").textContent = avulsa ? "Total da compra" : "Total da lista";
    $("lista-total-fixo-valor").textContent = dinheiro(avulsa ? pegos : total, "BRL");
    $("lista-total-fixo-detalhe").textContent = avulsa
      ? unidadesCarrinho + " un. no carrinho · " + qtdPegos + " produto(s)"
      : "já peguei " + dinheiro(pegos, "BRL") + " · falta " + dinheiro(arred2(total - pegos), "BRL");
  }
  if (!itemEditandoId && $("lista-item-titulo"))
    $("lista-item-titulo").textContent = avulsa ? "Registrar produto que pegou" : "Adicionar item";
  $("lista-itens").innerHTML = !atual
    ? `<p class="vazio">Nenhuma lista ainda.</p>`
    : !itens.length
      ? `<p class="vazio">${avulsa ? "Carrinho vazio." : planejamento ? "Nenhum item planejado." : "Lista vazia."}</p>`
      : itens.map(i => {
          const hist = ultimoPrecoProduto(i, atual.id);
          return `<div class="lista-item${(avulsa ? !i.pego : i.pego) ? " riscado" : ""}">
            <input class="pego-check" type="checkbox" data-item-pego="${esc(i.id)}"${i.pego ? " checked" : ""} aria-label="Marcar ${esc(i.nome)} como pego">
            <div><span class="nome">${esc(i.nome)}</span>
              <small>${Number(i.preco) > 0 ? esc(String(i.qtd).replace(".", ",")) + " × " + dinheiro(i.preco, "BRL") : esc(String(i.qtd).replace(".", ",")) + " un. · planejado, sem preço ainda"}${i.codigo ? " · código " + esc(i.codigo) : ""}${hist ? " · última vez " + dinheiro(hist.preco, "BRL") + (hist.mercado ? " em " + esc(hist.mercado) : "") : ""}</small></div>
            <div class="direita"><span class="subtotal">${Number(i.preco) > 0 ? dinheiro((Number(i.qtd) || 0) * (Number(i.preco) || 0), "BRL") : "—"}</span>
              <span class="acoes-item"><button class="editar" data-item-editar="${esc(i.id)}" type="button">Editar</button><button class="editar" data-item-excluir="${esc(i.id)}" type="button">Excluir</button></span></div>
          </div>`;
        }).join("");
  const nota = atual && atual.nota ? atual.nota : { chave: "", itens: [] };
  const campoChave = $("nota-chave"), campoItens = $("nota-itens");
  if (nota.url && extrairChaveNFCe(nota.url) === extrairChaveNFCe(nota.chave))
    guardarUrlNotaQR("nota-chave", nota.url);
  else if (urlsNotaQR["nota-chave"] && extrairChaveNFCe(urlsNotaQR["nota-chave"]) !== extrairChaveNFCe(nota.chave)
      && document.activeElement !== campoChave) urlsNotaQR["nota-chave"] = "";
  if (campoChave && document.activeElement !== campoChave) campoChave.value = extrairChaveNFCe(nota.chave) || "";
  if (campoItens && document.activeElement !== campoItens)
    campoItens.value = Array.isArray(nota.itens)
      ? nota.itens.map(i => [i.nome, String(i.qtd).replace(".", ","), String(i.preco).replace(".", ","), i.codigo || ""].join("; ")).join("\n") : "";
  // v105: desconto/valor pago salvos voltam p/ os campos e a previa item a item.
  const resumoSalvo = resumoNotaDeItens(nota.itens || [], Number(nota.desconto) || 0, Number(nota.acrescimo) || 0);
  if ($("nota-desconto") && document.activeElement !== $("nota-desconto"))
    $("nota-desconto").value = resumoSalvo.desconto > 0 ? String(resumoSalvo.desconto).replace(".", ",") : "";
  if ($("nota-valor-pago") && document.activeElement !== $("nota-valor-pago"))
    $("nota-valor-pago").value = (nota.itens || []).length ? String(resumoSalvo.valorPago).replace(".", ",") : "";
  if ((nota.itens || []).length && document.activeElement !== campoItens)
    mostrarPreviaItensNota("nota-previa", nota.itens, resumoSalvo);
  atualizarStatusChave();
  prepararLancamentoLista();
  const caixa = $("lista-itens");
  if (caixa.querySelectorAll) {
    caixa.querySelectorAll("[data-item-pego]").forEach(el => { el.onchange = () => alternarItemPego(el.dataset.itemPego, el.checked); });
    caixa.querySelectorAll("[data-item-editar]").forEach(el => { el.onclick = () => editarItemLista(el.dataset.itemEditar); });
    caixa.querySelectorAll("[data-item-excluir]").forEach(el => { el.onclick = () => excluirItemLista(el.dataset.itemExcluir); });
  }
}
function atualizarStatusChave() {
  const campo = $("nota-chave"), status = $("nota-chave-status");
  if (!campo || !status) return;
  normalizarCampoChaveNota(campo);
  const texto = campo.value.trim();
  if (!texto) { status.textContent = ""; return; }
  const chave = extrairChaveNFCe(texto);
  status.textContent = chave ? "Chave reconhecida." : "Chave inválida.";
}
function limparFormularioItem() {
  itemEditandoId = "";
  ["item-nome", "item-preco", "item-codigo"].forEach(id => { if ($(id)) $(id).value = ""; });
  if ($("item-qtd")) $("item-qtd").value = "1";
  if ($("item-salvar")) $("item-salvar").textContent = "Adicionar";
  if ($("item-cancelar-edicao")) $("item-cancelar-edicao").hidden = true;
  if ($("lista-item-titulo")) $("lista-item-titulo").textContent = "Adicionar item";
  definirStatusCodigo("");
  ultimoNomeAutomatico = "";
}
function alternarItemPego(id, pego) {
  const atual = listaAtual(); if (!atual) return;
  const item = (atual.itens || []).find(i => i.id === id); if (!item) return;
  item.pego = !!pego;
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
}
function editarItemLista(id) {
  const atual = listaAtual(); if (!atual) return;
  const item = (atual.itens || []).find(i => i.id === id); if (!item) return;
  itemEditandoId = id;
  $("item-nome").value = item.nome || "";
  $("item-qtd").value = String(item.qtd ?? 1).replace(".", ",");
  $("item-preco").value = String(item.preco ?? "").replace(".", ",");
  $("item-codigo").value = item.codigo || "";
  $("item-salvar").textContent = "Salvar item";
  $("item-cancelar-edicao").hidden = false;
  $("lista-item-titulo").textContent = "Editar item";
  if ($("item-nome").focus) $("item-nome").focus();
}
function excluirItemLista(id) {
  const atual = listaAtual(); if (!atual) return;
  const item = (atual.itens || []).find(i => i.id === id);
  if (!confirm("Excluir " + (item ? item.nome : "este item") + " da lista?")) return;
  atual.itens = (atual.itens || []).filter(i => i.id !== id);
  if (itemEditandoId === id) limparFormularioItem();
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
}
function renderComparacaoNota(resultado) {
  const caixa = $("nota-resultado"); if (!caixa) return;
  if (!resultado.linhas.length) {
    caixa.innerHTML = `<p class="vazio">Sem itens da nota.</p>`;
    return;
  }
  const linhas = resultado.linhas.map(l => {
    if (!l.item) return `<div class="nota-linha"><div><span class="nome">${esc(l.nota.nome)}</span>
      <small>Na nota: ${esc(String(l.nota.qtd).replace(".", ","))} × ${dinheiro(l.nota.preco, "BRL")} · não estava na lista (ou o nome/código não bateu)</small></div>
      <span class="diferenca">${dinheiro((Number(l.nota.qtd) || 0) * (Number(l.nota.preco) || 0), "BRL")}</span></div>`;
    const dif = l.diferencaTotal;
    const classe = dif > 0.004 ? "diferenca-mais" : dif < -0.004 ? "diferenca-menos" : "";
    const textoDif = dif > 0.004 ? "+" + dinheiro(dif, "BRL") + " a mais"
      : dif < -0.004 ? dinheiro(dif, "BRL") + " a menos" : "preço igual ✓";
    return `<div class="nota-linha"><div><span class="nome">${esc(l.item.nome)}</span>
      <small>Prateleira ${dinheiro(l.precoPrateleira, "BRL")} · nota ${dinheiro(l.nota.preco, "BRL")} · qtd na nota ${esc(String(l.nota.qtd).replace(".", ","))}${l.diferencaUnitaria ? " · diferença de " + dinheiro(Math.abs(l.diferencaUnitaria), "BRL") + " por unidade" : ""}</small></div>
      <span class="diferenca ${classe}">${textoDif}</span></div>`;
  }).join("");
  const fora = resultado.foraDaNota.length
    ? `<p class="vazio">Na lista e fora da nota: ${resultado.foraDaNota.map(i => esc(i.nome)).join(", ")}.</p>` : "";
  caixa.innerHTML = `<h3>Resultado da conferência</h3>
    <p>Total dos itens da nota: <strong>${dinheiro(resultado.totalItensNota ?? resultado.totalNota, "BRL")}</strong>${resultado.descontoNota > 0.004 ? " · desconto: <strong>−" + dinheiro(resultado.descontoNota, "BRL") + "</strong>" : ""}${resultado.acrescimoNota > 0.004 ? " · acréscimo: <strong>" + dinheiro(resultado.acrescimoNota, "BRL") + "</strong>" : ""} · valor pago: <strong>${dinheiro(resultado.valorPagoNota ?? resultado.totalNota, "BRL")}</strong> · pelos preços de prateleira dos itens casados: <strong>${dinheiro(resultado.totalPrateleiraCasados, "BRL")}</strong>.</p>
    ${resultado.totalAMais > 0.004
      ? `<p class="diferenca-mais"><strong>Itens saíram ${dinheiro(resultado.totalAMais, "BRL")} a mais</strong> do que os preços de prateleira nos itens destacados${resultado.descontoNota > 0.004 ? "; a mais líquido: <strong>" + dinheiro(resultado.totalAMaisLiquido, "BRL") + "</strong>" : ""}.</p>`
      : `<p class="diferenca-menos"><strong>Nada mais caro que a prateleira.</strong></p>`}
    ${resultado.totalAMenos < -0.004 ? `<p>Itens mais baratos na nota somaram ${dinheiro(-resultado.totalAMenos, "BRL")} a menos.</p>` : ""}
    ${linhas}${fora}`;
}

// ---- SEFAZ / NFC-e (v99, busca automatica v102) ----
// O QR Code da NFC-e NAO carrega os itens: so a URL de consulta da SEFAZ
// com chave|versao|ambiente|idCSC|hash (contingencia offline soma data,
// valor e digest, ainda sem itens). Os itens ficam no XML/pagina da SEFAZ,
// entao consultar la e obrigatorio para preencher automaticamente.
// Evidencia de 21/12/2026 (requisicoes reais, Origin do GitHub Pages):
// - GET na URL do QR responde 200 com a pagina da nota, SEM captcha (o hash
//   valida) e SEM Access-Control-Allow-Origin: o navegador barra a leitura
//   direta de outro site (CORS). So a chave, sem hash, cai na consulta
//   completa com captcha. API/WebService oficial exige certificado.
// - Proxies CORS publicos testados: allorigins 522, codetabs 521,
//   corsproxy.io/cors.lol 401, jina/cors.eu.org/test.cors.workers.dev 429,
//   corsfix 403; corsproxy.link respondeu 200 com ACAO * e a pagina da
//   SEFAZ. Ou seja: automatico so via intermediario (ou backend proprio).
// Privacidade: o intermediario ve o link completo da nota e pode ver itens
// e CPF se houver. Por isso so usa com autorizacao explicita da pessoa
// (confirmacao na primeira vez, guardada neste aparelho). Sem autorizar,
// o caminho e abrir a nota oficial, copiar e "Colar itens copiados".
const PROXIES_SEFAZ = [
  { nome: "corsproxy.link", montar: url => "https://corsproxy.link/?" + encodeURIComponent(url) },
  { nome: "allorigins.win", montar: url => "https://api.allorigins.win/raw?url=" + encodeURIComponent(url) }
];
function proxySefazAutorizado() {
  try { return typeof localStorage !== "undefined" && localStorage.getItem("sefaz-proxy-autorizado") === "1"; }
  catch (e) { return false; }
}
function autorizarProxySefaz() {
  if (proxySefazAutorizado()) return true;
  const ok = typeof confirm !== "undefined" && confirm(
    "Buscar via intermediário público (corsproxy.link)? Ele verá o link e poderá ver itens/CPF da nota.");
  if (ok) { try { if (typeof localStorage !== "undefined") localStorage.setItem("sefaz-proxy-autorizado", "1"); } catch (e) {} }
  return !!ok;
}
function urlOficialNota(texto) {
  const bruto = String(texto || "").trim();
  if (/fazenda\.pr\.gov\.br/i.test(bruto)) return bruto.replace(/^http:/i, "https:");
  const chave = extrairChaveNFCe(bruto);
  // Sem o hash do QR, o caminho oficial e a consulta pela chave (com captcha).
  return chave ? "https://www.fazenda.pr.gov.br/nfce/consulta" : "";
}
function textoDaPaginaNota(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(tr|p|div|li|h\d)>/gi, "\n").replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ; ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/[ \t]+/g, " ");
}
// Interpreta o texto da pagina da NFC-e (SEFAZ-PR) copiado com "selecionar
// tudo" ou buscado. A pagina real (tabResult) mostra cada item como:
//   CEBOLA KG
//   (Codigo: 3355)
//   Qtde.:0,79 UN: Kg Vl. Unit.: 2,98
//   2,35
// cercado de loja/CNPJ no topo e totais/pagamento/tributos/chave embaixo.
// v103 reconhece, ignorando todo o resto e devolvendo so produto, codigo,
// quantidade e valor unitario:
// 1) blocos com rotulos Qtde/Qtd/Quantidade + Vl. Unit (nome e codigo nas
//    linhas anteriores, rotulos e valores podendo estar em linhas separadas);
// 2) tabela com celulas separadas por tab/;/| (codigo, descricao, qtd, un,
//    vl unit, vl total em qualquer ordem usual);
// 3) DANFE numerico em uma ou duas linhas ("267 BUFFET QUILO" /
//    "0,444 KG 45,00 19,98"; "001 14343 BUFFET" / "1 und X 43,900 43,90");
// 4) celulas uma por linha (codigo/nome/qtd/unidade/preco/total em sequencia).
// Quando ha valor total do item, confere qtd x unitario ~= total.
const UNIDADES_NOTA = "UN|UND|UNID|KG|G|LT|L|ML|PC|PCT|CX|FD|MT|M|DZ|PAR|KIT|SC|BD|FR|AMP|TB";
const RE_UNIDADE_NOTA = new RegExp("^(?:" + UNIDADES_NOTA + ")\\.?$", "i");
function numeroNota(texto) {
  // OCR troca virgula por barra ("0/06", "0,/06") e enfia espaco no valor
  // ("1 4,49", "14, 49"): normaliza antes de converter.
  let t = String(texto || "").trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (t.includes("/")) t = t.replace(/[.,/]+/g, ",");
  return parseValorBR(t);
}
function totalConfereNota(qtd, preco, total) {
  if (!(total > 0)) return true;
  return Math.abs(qtd * preco - total) <= Math.max(0.03, total * 0.01);
}
function limparNomeItemNota(nome) {
  return String(nome || "")
    // v112: print Nota Parana quebra "(Codigo: Vl. Total / 8852008303155)"
    // em duas linhas; o nome nao pode ficar com "(Codigo:" pendurado.
    .replace(/\(\s*c[óoe]d[i1l]go\b[^)]*\)/gi, " ")
    .replace(/\(\s*c[óoe]d[i1l]go\b.*$/i, " ")
    .replace(/\bc[óoe]d[i1l]go\s*:?\s*\d[\d ]{2,20}\d\b/gi, " ")
    .replace(/\bc[óoe]d[i1l]go\s*:?\s*$/i, " ")
    // v110: print do Nota Parana poe o cabecalho da coluna do total na
    // mesma linha do produto ("REFRI... VI. Total" no OCR) ou sozinho na
    // linha seguinte; nao e parte do nome.
    .replace(/\b(?:vl|vi|v1|valor)\.?\s*(?:total|unit(?:[áa]rio)?)\.?\b/gi, " ")
    .replace(/\s+/g, " ").replace(/^[-–—:;|(]+|[-–—:;|(]+$/g, "").trim();
}
function ehLinhaCabecalhoNota(linha) {
  return /cnpj|danfe|documento\s+auxiliar|nota\s+fiscal|consumidor|descri[cç][aã]o|quantidade|forma\s+de\s+pagamento|chave\s+de\s+acesso|protocolo|emiss[aã]o|s[ée]rie|tributo|desconto|acr[ée]scimo|troco|valor\s+(total|a\s+pagar|pago)|qtd\.?\s*total|total\s+de\s+itens|inscri[cç][aã]o|telefone|cep\b|endere[cç]o|consulte|qr\s*code|via\s+consumidor|nfc-?e\s*n|^(?:vl|vi|v1|valor)\.?\s*(?:total|unit)/i.test(linha);
}
// v112: codigo do item mesmo com o rotulo quebrado pelo layout/OCR:
// "(Codigo: Vl. Total\n8852008303155)", codigo agrupado com espacos ou
// sozinho na linha. Vale o ultimo rotulo do trecho (o do item atual).
function extrairCodigoItemNota(trecho) {
  const t = String(trecho || "");
  let codigo = "";
  for (const m of t.matchAll(/(?:c[óoe]d[i1l]go|cod\.?|ean|gtin)\s*:?[^\d]{0,40}?(\d(?:[ ]?\d){3,20})/gi)) {
    const digitos = soDigitos(m[1]);
    if (digitos.length >= 4 && digitos.length <= 14) codigo = digitos;
  }
  if (codigo) return codigo;
  for (const m of t.matchAll(/^\s*\(?(\d{8,14})\)?\s*$/gm)) codigo = m[1];
  if (codigo) return codigo;
  const mParen = t.match(/\((\d{4,14})\)/);
  return mParen ? mParen[1] : "";
}
// 1) Blocos com rotulos: acha "Qtde.: qtd UN: un Vl. Unit.: preco" no texto
// inteiro (rotulo e valor podem estar em linhas diferentes) e volta nas
// linhas anteriores para pegar nome e codigo do item.
function parseNotaRotulos(limpo) {
  const itens = [];
  // v110 (OCR real do print Nota Parana, 21/12/2026): "VI. Unit" (I maiusculo
  // no lugar do l), "Qtde:1 — UNtun VI. Unit:2,99", "Qtde.:0/06 UN:kg
  // VI. Unit.:39,9" e quantidade com 3 casas ("0,114"). Por isso o numero
  // aceita barra como decimal e espaco depois da virgula, o rotulo aceita
  // vl/vi/v1 e entre a quantidade e o Vl. Unit cabem ate 4 tokens curtos
  // sem digito (unidade grudada/lixo de OCR).
  const num = "\\d{1,3}(?:\\.\\d{3})*,\\s?\\d+|\\d+(?:[.,/]+\\d+)|\\d+";
  const re = new RegExp(
    "(?:qtde|qtd|quantidade)\\.?\\s*:?\\s*(" + num + ")" +
    "(?:\\s*(?:un|unidade)?\\.?\\s*:?\\s*(?:" + UNIDADES_NOTA + ")?\\.?\\s*|(?:\\s*[^\\d\\s]{1,8}){1,4}\\s*)" +
    "(?:vl\\.?|vi\\.?|v1\\.?|valor|vlr\\.?|v\\.)\\s*un[i1l]t(?:[áa]rio)?\\.?\\s*:?\\s*(?:R\\$\\s*)?(" + num + ")" +
    "(?:\\s*(?:vl\\.?|vi\\.?|v1\\.?|valor|vlr\\.?)\\s*total\\.?\\s*:?\\s*(?:R\\$\\s*)?(" + num + "))?",
    "gi");
  let m, fimAnterior = 0;
  while ((m = re.exec(limpo)) !== null) {
    const qtd = numeroNota(m[1]), preco = numeroNota(m[2]);
    const trecho = limpo.slice(fimAnterior, m.index);
    fimAnterior = re.lastIndex;
    if (!(qtd > 0) || !(preco >= 0)) continue;
    let codigo = extrairCodigoItemNota(trecho);
    const linhas = trecho.split(/\r?\n|\t/).map(l => l.trim()).filter(Boolean);
    let nome = "";
    for (let i = linhas.length - 1; i >= 0 && !nome; i--) {
      let linha = limparNomeItemNota(linhas[i]);
      if (!linha || ehNumeroNota(linha) || ehLinhaCabecalhoNota(linha)) continue;
      // "001 14343 BUFFET" (sequencia + codigo + nome) e "3355 CEBOLA KG"
      let mm = linha.match(/^(\d{1,3})\s+(\d{4,14})\s+(.+)$/);
      if (mm) { if (!codigo) codigo = mm[2]; linha = mm[3].trim(); }
      else if ((mm = linha.match(/^(\d{4,14})\s*[-–]\s*(.+)$/))) { if (!codigo) codigo = mm[1]; linha = mm[2].trim(); }
      if (nomeItemNotaValido(linha)) nome = linha;
    }
    if (!nome) continue;
    itens.push({ id: uid(), nome, qtd, preco, codigo });
  }
  return itens;
}
// 2) Tabela: celulas separadas por tab, ; ou |.
function parseNotaTabela(limpo) {
  const itens = [];
  limpo.split(/\r?\n/).forEach(linha => {
    if (!/[\t;|]/.test(linha)) return;
    const partes = linha.split(/[\t;|]/).map(x => x.trim()).filter(Boolean);
    if (partes.length < 4) return;
    if (/descri[cç][aã]o|quantidade/i.test(linha) && /qtd|qtde|vl|valor/i.test(linha)) return;
    const idxNome = partes.reduce((melhor, parte, i) =>
      (nomeItemNotaValido(limparNomeItemNota(parte)) && !ehLinhaCabecalhoNota(parte)
        && parte.length > (partes[melhor] || "").length) ? i : melhor, -1);
    if (idxNome < 0) return;
    const nome = limparNomeItemNota(partes[idxNome]);
    let codigo = extrairCodigoItemNota(partes[idxNome]);
    if (!codigo && idxNome > 0 && /^\d{1,14}$/.test(partes[idxNome - 1])) codigo = partes[idxNome - 1];
    let resto = partes.slice(idxNome + 1);
    // nome ; codigo ; qtd ; un ; preco ; total
    if (resto.length >= 3 && /^\d{4,14}$/.test(resto[0])) { codigo = codigo || resto[0]; resto = resto.slice(1); }
    const nums = resto.filter(p => ehNumeroNota(p)).map(numeroNota);
    if (nums.length < 2) return;
    const qtd = nums[0], preco = nums[1], total = nums.length >= 3 ? nums[2] : 0;
    if (!(qtd > 0) || !(preco >= 0) || !totalConfereNota(qtd, preco, total)) return;
    itens.push({ id: uid(), nome, qtd, preco, codigo });
  });
  return itens;
}
// 3) DANFE numerico, uma ou duas linhas, validando qtd x unitario = total.
function parseNotaDanfe(limpo) {
  const itens = [];
  const linhas = limpo.split(/\r?\n/).map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const num = "\\d{1,3}(?:\\.\\d{3})*,\\d+|\\d+\\.\\d+|\\d+";
  const reValores = new RegExp("^(" + num + ")\\s*(?:" + UNIDADES_NOTA + ")?\\.?\\s*(?:x|X)?\\s*(" + num + ")\\s+(" + num + ")$", "i");
  const reLinha = new RegExp("^(.+?)\\s+(" + num + ")\\s+(?:" + UNIDADES_NOTA + ")\\.?\\s*(?:x|X)?\\s*(" + num + ")\\s+(" + num + ")$", "i");
  const reLinhaSemUn = new RegExp("^(\\d{1,14})\\s+(.+?)\\s+(" + num + ")\\s+(" + num + ")\\s+(" + num + ")$", "i");
  const separarCodigo = texto => {
    let codigo = extrairCodigoItemNota(texto), nome = limparNomeItemNota(texto);
    let mm = nome.match(/^(\d{1,3})\s+(\d{4,14})\s+(.+)$/);
    if (mm) { if (!codigo) codigo = mm[2]; nome = mm[3].trim(); }
    else if ((mm = nome.match(/^(\d{1,14})\s*[-–]\s*(.+)$/))) { if (!codigo) codigo = mm[1]; nome = mm[2].trim(); }
    else if ((mm = nome.match(/^(\d{1,14})\s+(.+)$/)) && nomeItemNotaValido(mm[2])) { if (!codigo) codigo = mm[1]; nome = mm[2].trim(); }
    return { codigo, nome };
  };
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i];
    if (ehLinhaCabecalhoNota(linha)) continue;
    // duas linhas: nome (com codigo) em cima, valores embaixo
    const mv = i + 1 < linhas.length ? linhas[i + 1].match(reValores) : null;
    if (mv && !ehNumeroNota(linha)) {
      const { codigo, nome } = separarCodigo(linha);
      const qtd = numeroNota(mv[1]), preco = numeroNota(mv[2]), total = numeroNota(mv[3]);
      if (nomeItemNotaValido(nome) && qtd > 0 && totalConfereNota(qtd, preco, total)) {
        itens.push({ id: uid(), nome, qtd, preco, codigo });
        i++;
        continue;
      }
    }
    const m1 = linha.match(reLinha) || linha.match(reLinhaSemUn);
    if (m1) {
      const bruto = m1.length === 6 ? m1[1] + " " + m1[2] : m1[1];
      const { codigo, nome } = separarCodigo(bruto);
      const qtd = numeroNota(m1[m1.length - 3]), preco = numeroNota(m1[m1.length - 2]), total = numeroNota(m1[m1.length - 1]);
      if (nomeItemNotaValido(nome) && qtd > 0 && totalConfereNota(qtd, preco, total))
        itens.push({ id: uid(), nome, qtd, preco, codigo });
    }
  }
  return itens;
}
// 4) Celulas uma por linha, em sequencia repetida.
function parseNotaCelulasPorLinha(limpo) {
  const linhas = limpo.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const itens = [];
  const ehCodigo = l => /^\d{1,14}$/.test(l || "");
  for (let i = 0; i < linhas.length; i++) {
    const janelas = [
      { tam: 6, codigo: linhas[i], nome: linhas[i + 1], qtd: linhas[i + 2], un: linhas[i + 3], preco: linhas[i + 4], total: linhas[i + 5], ok: ehCodigo(linhas[i]) },
      { tam: 6, codigo: linhas[i + 1], nome: linhas[i], qtd: linhas[i + 2], un: linhas[i + 3], preco: linhas[i + 4], total: linhas[i + 5], ok: ehCodigo(linhas[i + 1]) },
      { tam: 5, codigo: "", nome: linhas[i], qtd: linhas[i + 1], un: linhas[i + 2], preco: linhas[i + 3], total: linhas[i + 4], ok: true }
    ];
    for (const j of janelas) {
      if (!j.ok || !j.nome || !RE_UNIDADE_NOTA.test(j.un || "")) continue;
      if (!nomeItemNotaValido(limparNomeItemNota(j.nome)) || ehLinhaCabecalhoNota(j.nome)) continue;
      if (!ehNumeroNota(j.qtd) || !ehNumeroNota(j.preco) || !ehNumeroNota(j.total)) continue;
      const qtd = numeroNota(j.qtd), preco = numeroNota(j.preco), total = numeroNota(j.total);
      if (!(qtd > 0) || !totalConfereNota(qtd, preco, total)) continue;
      itens.push({ id: uid(), nome: limparNomeItemNota(j.nome), qtd, preco,
        codigo: soDigitos(j.codigo || "") || extrairCodigoItemNota(j.nome) });
      i += j.tam - 1;
      break;
    }
  }
  return itens;
}
function parseTextoNotaSefaz(texto) {
  const limpo = (/<[a-z][\s\S]*>/i.test(String(texto || "")) ? textoDaPaginaNota(texto) : String(texto || ""))
    .replace(/\u00a0/g, " ").replace(/\r/g, "");
  const candidatos = [parseNotaRotulos(limpo), parseNotaTabela(limpo),
    parseNotaDanfe(limpo), parseNotaCelulasPorLinha(limpo)];
  // Vale a estrategia que reconheceu mais itens (empate: a primeira).
  return candidatos.reduce((melhor, atual) => atual.length > melhor.length ? atual : melhor, []);
}
// v105/v106: resumo da nota (total dos itens, desconto, acrescimo, valor
// pago). O que abate nas Financas e SO o valor pago: total - desconto
// (+ acrescimo). v106: a pagina/copia real da NFC-e SEFAZ-PR escreve os
// totais como "Descontos R$: 6,08" / "Valor a pagar R$: 50,00" (dois-pontos
// DEPOIS do R$), celulas HTML viram "Descontos R$ ; 6,08", o valor pode vir
// na linha/celula seguinte, negativo, entre parenteses ou com %; desconto
// pode vir item a item (soma), e sem linha de desconto ele sai da diferenca
// para "Valor a pagar"/"Valor pago"/forma de pagamento (menos troco).
function resumoNotaDeItens(itens, desconto, acrescimo) {
  const totalItens = totalItensLista(itens || []);
  const acr = arred2(Math.max(0, Number(acrescimo) || 0));
  const desc = arred2(Math.min(Math.max(0, Number(desconto) || 0), totalItens + acr));
  return { totalItens, desconto: desc, acrescimo: acr,
    valorPago: arred2(Math.max(0, totalItens - desc + acr)) };
}
function parseResumoNota(texto, itens) {
  const limpo = (/<[a-z][\s\S]*>/i.test(String(texto || "")) ? textoDaPaginaNota(texto) : String(texto || ""))
    .replace(/\u00a0/g, " ").replace(/\u2212/g, "-");
  // OCR enfia espaco no valor ("Valor a pagar R$: 1 4,49", "14, 49").
  const num = "\\d{1,3}(?:\\.\\d{3})*,\\s?\\d+|\\d(?:\\s\\d)+,\\s?\\d+|\\d+\\.\\d+|\\d+";
  // Separadores entre rotulo e valor na copia real: espacos/tabs/quebras,
  // ":", ";", "|" (celulas), "R$" em qualquer posicao ("Descontos R$: 6,08",
  // "Descontos: R$ 6,08", "Descontos R$ ; 6,08"), "(-)" e percentual
  // ("Desconto 10%: -6,08"). Nao atravessa palavra: rotulo sem valor
  // (ex.: cabecalho "Valor pago R$:" seguido da forma de pagamento) nao casa.
  const sep = "(?:\\s|:|;|\\||\\(|\\)|R\\$|\\d+(?:[.,]\\d+)?\\s*%)*";
  const valoresApos = rotulos => {
    const re = new RegExp("(?:" + rotulos + ")" + sep + "(\\(?\\s*-?\\s*(?:" + num + ")\\s*\\)?)(?!\\s*%)", "gi");
    const valores = [];
    let m;
    while ((m = re.exec(limpo)) !== null)
      valores.push({ valor: Math.abs(numeroNota(m[1].replace(/[()\s]/g, ""))), indice: m.index });
    return valores;
  };
  const primeiro = rotulos => { const v = valoresApos(rotulos); return v.length ? v[0].valor : null; };
  const ultimo = rotulos => { const v = valoresApos(rotulos); return v.length ? v[v.length - 1].valor : null; };
  const soma = rotulos => valoresApos(rotulos).reduce((s, v) => s + v.valor, 0);
  // Desconto/acrescimo item a item: soma as ocorrencias; se a ultima for o
  // total das anteriores (linha de total no singular, "valor economizado"
  // repetindo o desconto), vale so ela, sem contar duas vezes.
  const somaItens = rotulos => {
    const valores = valoresApos(rotulos).map(v => v.valor).filter(v => v > 0);
    if (valores.length >= 2) {
      const anteriores = valores.slice(0, -1).reduce((s, v) => s + v, 0);
      if (Math.abs(valores[valores.length - 1] - anteriores) <= 0.02)
        return valores[valores.length - 1];
    }
    return valores.reduce((s, v) => s + v, 0);
  };
  // Desconto TOTAL da nota (plural/total) manda; sem ele, soma o desconto
  // item a item ("Desconto: -1,50" embaixo de cada item) e variantes.
  let descontoTotalInf = ultimo("descontos|total\\s+(?:de\\s+)?descontos?|desconto\\s+total|valor\\s+total\\s+(?:do\\s+)?desconto|vl\\.?\\s*total\\s+(?:do\\s+)?desconto");
  const descontoItensInf = somaItens("desconto(?!s\\b)(?!\\s+total\\b)|vl\\.?\\s*desconto(?!\\s+total\\b)|valor\\s+(?:do\\s+)?desconto(?!\\s+total\\b)|abatimento|valor\\s+economizado|economia");
  const acrescimoTotalInf = ultimo("acréscimos|acrescimos|total\\s+(?:de\\s+)?acréscimos?|acréscimo\\s+total|acrescimo\\s+total|valor\\s+total\\s+(?:do\\s+)?acréscimo");
  const acrescimoItensInf = somaItens("acréscimo(?!s\\b)(?!\\s+total\\b)|acrescimo(?!s\\b)(?!\\s+total\\b)|vl\\.?\\s*acréscimo|valor\\s+(?:do\\s+)?acréscimo");
  let totalInf = primeiro("valor\\s+total(?:\\s+(?:da\\s+nota|dos\\s+produtos|geral))?|total\\s+geral|total\\s+da\\s+nota|subtotal|valor\\s+dos\\s+produtos");
  let pagarInf = primeiro("valor\\s+a\\s+pagar|total\\s+a\\s+pagar|valor\\s+l[ií]quido|total\\s+l[ií]quido|a\\s+pagar");
  const pagoInf = primeiro("valor\\s+pago|total\\s+pago");
  if (pagarInf == null) pagarInf = pagoInf;
  const trocoInf = primeiro("troco") || 0;
  // Forma de pagamento com valor menor que o total tambem revela o pago:
  // soma as formas (Pix + cartao etc.) e tira o troco (dinheiro a maior).
  // v110: no Nota Parana a linha e "Cartao de Debito 2 14,49" — o "2" e
  // codigo/terminal, NAO o valor; pegar o primeiro numero depois do rotulo
  // inventava desconto de R$ 12,49. Vale o valor com centavos da linha
  // (o ultimo, se houver codigo antes), ou o da linha seguinte se ela for
  // so o valor. Inteiro solto sem centavos nao conta como pagamento.
  const pagamentosInf = (() => {
    const reForma = /(dinheiro|cart[aã]o\s+de\s+cr[eé]dito|cart[aã]o\s+de\s+d[eé]bito|cart[aã]o\s+cr[eé]dito|cart[aã]o\s+d[eé]bito|pagamento\s+instant[aâ]neo|\bpix\b|vale[- ]?(?:alimenta[cç][aã]o|refei[cç][aã]o|presente|combust[ií]vel)|cr[eé]dito\s+loja|boleto|transfer[eê]ncia|dep[oó]sito|cheque)/gi;
    const reValor = new RegExp("-?(?:" + num + ")", "g");
    const linhas = limpo.split(/\r?\n/);
    let totalPagamentos = 0;
    linhas.forEach((linha, idx) => {
      let m;
      reForma.lastIndex = 0;
      while ((m = reForma.exec(linha)) !== null) {
        // trecho ate a proxima forma na mesma linha (pagamento dividido)
        const resto = linha.slice(reForma.lastIndex);
        const prox = resto.search(/(dinheiro|cart[aã]o|\bpix\b|vale[- ]|boleto|troco)/i);
        const trecho = prox >= 0 ? resto.slice(0, prox) : resto;
        const valores = (trecho.match(reValor) || [])
          .filter(v => /[.,]\s?\d/.test(v)).map(v => Math.abs(numeroNota(v)));
        if (valores.length) { totalPagamentos += valores[valores.length - 1]; continue; }
        const seguinte = (linhas[idx + 1] || "").trim();
        if (/^(?:R\$\s*)?-?\d{1,3}(?:\.\d{3})*,\s?\d+$/.test(seguinte))
          totalPagamentos += Math.abs(numeroNota(seguinte));
      }
    });
    return totalPagamentos;
  })();
  const pagoPagamentos = pagamentosInf > 0 ? arred2(Math.max(0, pagamentosInf - trocoInf)) : null;
  // Rotulos agrupados e valores agrupados depois (copia de divs flutuantes):
  // "Valor total R$ / Descontos R$ / Valor a pagar R$ / 56,08 / 6,08 / 50,00".
  // Sem isso, o ultimo rotulo capturaria o primeiro valor como se fosse dele.
  let descontoAgrupado = null, pagarAgrupado = null, totalAgrupado = null;
  {
    const rotulos = [];
    const reRot = /(valor\s+total|descontos?|valor\s+a\s+pagar|valor\s+pago)(?:\s|:|;|\||R\$)*/gi;
    let mr;
    while ((mr = reRot.exec(limpo)) !== null)
      rotulos.push({ nome: mr[1].toLowerCase(), inicio: mr.index, fim: reRot.lastIndex });
    // Agrupado de verdade: rotulos colados um no outro (sem valor entre
    // eles), com desconto no meio, e os valores logo depois do ultimo.
    // "Valor pago R$: Pix 20,00 Cartao 30,00" nao e agrupado: quem revela
    // o pago ali e a soma das formas de pagamento.
    const colados = rotulos.length >= 2
      && rotulos.some(r => /desconto/.test(r.nome))
      && rotulos.every((r, i) => i === 0
        || /^[\s:;|]*$/.test(limpo.slice(rotulos[i - 1].fim, r.inicio)));
    if (colados) {
      const resto = limpo.slice(rotulos[rotulos.length - 1].fim);
      const valores = (/^\s*-?\d/.test(resto)
        ? (resto.match(new RegExp("-?(?:" + num + ")", "g")) || []) : [])
        .map(v => Math.abs(numeroNota(v))).filter(v => v > 0);
      if (valores.length >= rotulos.length) {
        rotulos.forEach((r, i) => {
          if (/desconto/.test(r.nome)) descontoAgrupado = valores[i];
          else if (/pagar|pago/.test(r.nome)) pagarAgrupado = valores[i];
          else totalAgrupado = valores[i];
        });
        if (descontoAgrupado != null) descontoTotalInf = descontoAgrupado;
        if (totalAgrupado != null) totalInf = totalAgrupado;
      }
    }
  }
  if (pagarAgrupado != null) pagarInf = pagarAgrupado;
  const totalItensCalc = totalItensLista(itens || []);
  let desconto = descontoTotalInf != null ? descontoTotalInf
    : (descontoItensInf > 0 ? arred2(descontoItensInf) : descontoAgrupado);
  let acrescimo = acrescimoTotalInf != null ? acrescimoTotalInf
    : (acrescimoItensInf > 0 ? arred2(acrescimoItensInf) : null);
  // Total informado manda como base quando os itens somam outra coisa e a
  // conta fecha com ele (ex.: preco do item ja liquido, total bruto no rodape).
  let totalItens = totalItensCalc || (totalInf > 0 ? arred2(totalInf) : (totalAgrupado || 0));
  if (totalItensCalc > 0 && totalInf > 0 && Math.abs(totalInf - totalItensCalc) > 0.02
      && desconto != null && pagarInf != null
      && Math.abs(totalInf - desconto + (acrescimo || 0) - pagarInf) <= 0.02)
    totalItens = arred2(totalInf);
  // Pago pelas formas de pagamento so vale se nao passar do total
  // (dinheiro a maior sem troco nao vira desconto negativo).
  if (pagarInf == null && pagoPagamentos != null && totalItens > 0
      && pagoPagamentos <= totalItens + (acrescimo || 0) + 0.01)
    pagarInf = pagoPagamentos;
  // Reconcilia: com valor a pagar/pago conhecido, desconto e a diferenca
  // (cobre desconto zerado no rotulo, ja embutido no preco e arredondamento),
  // para total - desconto + acrescimo = pago sempre fechar nos campos.
  if (pagarInf != null && totalItens > 0) {
    const derivado = arred2(totalItens + (acrescimo || 0) - pagarInf);
    if (derivado >= 0) desconto = derivado;
    else if (desconto == null) { acrescimo = arred2(-derivado); desconto = 0; }
  }
  if (desconto == null) desconto = 0;
  if (acrescimo == null) acrescimo = 0;
  const resumo = resumoNotaDeItens(itens || [], desconto, acrescimo);
  resumo.totalItens = arred2(totalItens);
  resumo.desconto = arred2(Math.min(desconto, totalItens + acrescimo));
  resumo.valorPago = pagarInf != null && pagarInf >= 0 ? arred2(pagarInf)
    : arred2(Math.max(0, totalItens - resumo.desconto + acrescimo));
  // Valor pago informado tambem informa o desconto (inclusive zero):
  // anexar/colar nota nova sem desconto nao pode herdar o desconto que
  // ficou digitado no campo de uma nota anterior.
  resumo.descontoInformado = descontoTotalInf != null || descontoItensInf > 0
    || descontoAgrupado != null || resumo.desconto > 0.004 || pagarInf != null;
  resumo.valorPagoInformado = pagarInf != null;
  return resumo;
}
// Se o texto nao informou desconto (ex.: itens digitados a mao), o desconto
// ja digitado no campo continua valendo, em vez de ser apagado.
function resumoEfetivoNota(resumo, itens, campoDesconto) {
  const r = { ...(resumo || resumoNotaDeItens(itens || [], 0, 0)) };
  if (!r.descontoInformado && campoDesconto) {
    const digitado = parseValorBR(campoDesconto.value);
    if (digitado > 0) {
      const base = resumoNotaDeItens(itens || [], digitado, r.acrescimo || 0);
      r.desconto = base.desconto; r.valorPago = base.valorPago;
    }
  }
  return r;
}
function preencherCamposResumoNota(ctx, resumo) {
  if (!ctx) return;
  const fmt = v => String(arred2(v)).replace(".", ",");
  if (ctx.campoTotalItens) ctx.campoTotalItens.value = resumo.totalItens > 0 ? fmt(resumo.totalItens) : "";
  if (ctx.campoDesconto) ctx.campoDesconto.value = resumo.desconto > 0 ? fmt(resumo.desconto) : "";
  if (ctx.campoValorPago) ctx.campoValorPago.value = resumo.valorPago > 0 || resumo.totalItens > 0 ? fmt(resumo.valorPago) : "";
}
function textoResumoNota(resumo) {
  if (!resumo) return "";
  return "Total dos itens " + dinheiro(resumo.totalItens, "BRL")
    + (resumo.desconto > 0.004 ? ", desconto de " + dinheiro(resumo.desconto, "BRL") : "")
    + (resumo.acrescimo > 0.004 ? ", acréscimo de " + dinheiro(resumo.acrescimo, "BRL") : "")
    + ", valor pago " + dinheiro(resumo.valorPago, "BRL") + ".";
}
// Lista otimizada reconhecida, item a item, embaixo do campo da nota:
// produto, quantidade x preco unitario = subtotal, codigo, e no fim
// total dos itens, desconto e valor pago.
function htmlPreviaItensNota(itens, resumo) {
  if (!itens || !itens.length) return "";
  const r = resumo || resumoNotaDeItens(itens, 0, 0);
  const linhas = itens.map((i, idx) => `<div class="nota-linha"><div><span class="nome">${idx + 1}. ${esc(i.nome)}</span>
      <small>Quantidade: ${esc(String(i.qtd).replace(".", ","))} × ${dinheiro(i.preco, "BRL")} (preço unitário)${i.codigo ? " · código " + esc(i.codigo) : ""}</small></div>
      <span class="diferenca">${dinheiro((Number(i.qtd) || 0) * (Number(i.preco) || 0), "BRL")}</span></div>`).join("");
  return `<div class="nota-previa"><h3>Itens da nota (${itens.length})</h3>${linhas}
    <div class="nota-resumo">
      <div class="nota-resumo-linha"><span>Total dos itens</span><strong>${dinheiro(r.totalItens, "BRL")}</strong></div>
      ${r.desconto > 0.004 ? `<div class="nota-resumo-linha"><span>Desconto</span><strong>−${dinheiro(r.desconto, "BRL")}</strong></div>` : ""}
      ${r.acrescimo > 0.004 ? `<div class="nota-resumo-linha"><span>Acréscimo</span><strong>${dinheiro(r.acrescimo, "BRL")}</strong></div>` : ""}
      <div class="nota-resumo-linha nota-resumo-pago"><span>Valor pago</span><strong>${dinheiro(r.valorPago, "BRL")}</strong></div>
    </div>
    </div>`;
}
function mostrarPreviaItensNota(caixaId, itens, resumo) {
  const caixa = caixaId && $(caixaId);
  if (caixa) caixa.innerHTML = htmlPreviaItensNota(itens, resumo);
}
async function tentarPaginaNota(buscar, url) {
  let resp;
  try {
    if (typeof AbortController !== "undefined") {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 20000);
      try { resp = await buscar(url, { signal: ctrl.signal }); } finally { clearTimeout(timer); }
    } else resp = await buscar(url);
  } catch (e) { return { ok: false, motivo: "bloqueado-navegador", itens: [] }; }
  if (!resp || !resp.ok) return { ok: false, motivo: "http-" + (resp ? resp.status : "?"), itens: [] };
  const pagina = await resp.text();
  const itens = parseTextoNotaSefaz(pagina);
  return itens.length ? { ok: true, itens, resumo: parseResumoNota(pagina, itens) }
    : { ok: false, motivo: "sem-itens-na-pagina", itens: [] };
}
// opcoes.autorizarProxy: boolean ou funcao (so chamada se a leitura direta
// falhar). Sem autorizacao, NUNCA manda o link da nota a terceiro.
async function buscarItensSefaz(texto, fetchFn, opcoes) {
  const url = urlOficialNota(texto);
  const chave = extrairChaveNFCe(texto);
  if (!chave) return { ok: false, motivo: "sem-chave", itens: [] };
  if (!/nfce\/qrcode/i.test(url)) return { ok: false, motivo: "so-chave-captcha", itens: [], url };
  const buscar = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
  if (!buscar) return { ok: false, motivo: "sem-fetch", itens: [], url };
  const direto = await tentarPaginaNota(buscar, url);
  if (direto.ok) return { ...direto, url, via: "direto" };
  const autorizar = opcoes && opcoes.autorizarProxy;
  const autorizado = typeof autorizar === "function" ? autorizar() : !!autorizar;
  if (!autorizado) return { ...direto, url, precisaAutorizarProxy: true };
  for (const proxy of PROXIES_SEFAZ) {
    const r = await tentarPaginaNota(buscar, proxy.montar(url));
    if (r.ok) return { ...r, url, via: "proxy " + proxy.nome };
  }
  return { ok: false, motivo: "proxy-nao-respondeu", itens: [], url };
}
const itensParaTextoNota = itens => (itens || [])
  .map(i => [i.nome, String(i.qtd).replace(".", ","), String(i.preco).replace(".", ","), i.codigo || ""].join("; ")).join("\n");
// contexto: { campoChave, campoItens, status, aoPreencher(itens) }
async function sincronizarItensSefaz(ctx, fetchFn, opcoes) {
  if (ctx.campoChave) normalizarCampoChaveNota(ctx.campoChave);
  const texto = ctx.campoChave ? (urlNotaQRGuardada(ctx.campoChave) || ctx.campoChave.value) : "";
  if (!extrairChaveNFCe(texto)) {
    if (ctx.status) ctx.status.textContent = "Leia o QR Code ou cole a chave de 44 dígitos primeiro.";
    return { ok: false, motivo: "sem-chave", itens: [] };
  }
  if (!/nfce\/qrcode/i.test(urlOficialNota(texto))) {
    if (ctx.status) ctx.status.textContent = "Só com a chave, a SEFAZ pede captcha. Leia o QR ou cole os itens.";
    return { ok: false, motivo: "so-chave-captcha", itens: [] };
  }
  if (ctx.status) ctx.status.textContent = "Buscando os itens da nota na SEFAZ…";
  const r = await buscarItensSefaz(texto, fetchFn,
    { autorizarProxy: (opcoes && opcoes.autorizarProxy) || (() => autorizarProxySefaz()) });
  if (r.ok) {
    const resumo = resumoEfetivoNota(r.resumo, r.itens, ctx.campoDesconto);
    if (ctx.campoItens) ctx.campoItens.value = itensParaTextoNota(r.itens);
    preencherCamposResumoNota(ctx, resumo);
    mostrarPreviaItensNota(ctx.previaId, r.itens, resumo);
    if (ctx.status) ctx.status.textContent = r.itens.length + " item(ns) da SEFAZ. " + textoResumoNota(resumo);
    if (ctx.aoPreencher) ctx.aoPreencher(r.itens, resumo);
  } else if (ctx.status) {
    ctx.status.textContent = r.precisaAutorizarProxy
      ? "Busca não autorizada. Abra a nota oficial, copie e cole."
      : "Não consegui buscar. Abra a nota oficial, copie e cole.";
  }
  return r;
}
// Um toque: le o que foi copiado da nota oficial (selecionar tudo) e ja
// interpreta so os itens. Se o navegador negar o clipboard, nao perde nada:
// instrui a colar manualmente no campo (que reconhece a nota inteira) e
// deixa o campo focado para o colar.
async function colarItensCopiados(ctx, lerClipboard) {
  const instruirColarManual = motivo => {
    if (ctx.status) ctx.status.textContent = "Cole a nota inteira no campo de itens abaixo (segurar e tocar em Colar, ou Ctrl+V).";
    if (ctx.campoItens && ctx.campoItens.focus) ctx.campoItens.focus();
    return { ok: false, motivo, itens: [] };
  };
  const ler = lerClipboard || (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.readText
    ? () => navigator.clipboard.readText() : null);
  if (!ler) return instruirColarManual("sem-clipboard");
  let texto = "";
  try { texto = await ler(); } catch (e) { return instruirColarManual("clipboard-negado"); }
  if (!String(texto || "").trim()) return instruirColarManual("clipboard-vazio");
  const itens = parseItensNota(texto);
  if (!itens.length) {
    // Preserva o texto copiado no campo para nao perder e poder ajustar.
    if (ctx.campoItens) ctx.campoItens.value = texto;
    if (ctx.status) ctx.status.textContent = "Não achei itens no texto copiado.";
    if (ctx.campoItens && ctx.campoItens.focus) ctx.campoItens.focus();
    return { ok: false, motivo: "sem-itens-colados", itens: [] };
  }
  const resumo = resumoEfetivoNota(parseResumoNota(texto, itens), itens, ctx.campoDesconto);
  if (ctx.campoItens) ctx.campoItens.value = itensParaTextoNota(itens);
  ["nota-colar", "notaav-colar"].forEach(id => { const b = $(id); if (b && b.classList) b.classList.remove("aguardando-colar"); });
  preencherCamposResumoNota(ctx, resumo);
  mostrarPreviaItensNota(ctx.previaId, itens, resumo);
  if (ctx.status) ctx.status.textContent = itens.length + " item(ns) reconhecidos. " + textoResumoNota(resumo);
  if (ctx.aoPreencher) ctx.aoPreencher(itens, resumo);
  return { ok: true, itens, resumo };
}
// Colar manualmente a nota inteira no campo tambem reconhece e otimiza:
// troca o texto colado pela lista so de itens e mostra a previa.
function reconhecerItensColadosNoCampo(campo, previaId, status, aoPreencher, opcoes) {
  if (!campo) return [];
  const textoOriginal = campo.value;
  const itens = parseItensNota(textoOriginal);
  if (!itens.length) { mostrarPreviaItensNota(previaId, []); return itens; }
  const resumo = resumoEfetivoNota(parseResumoNota(textoOriginal, itens), itens,
    opcoes && opcoes.campoDesconto);
  const otimizado = itensParaTextoNota(itens);
  if (campo.value.trim() !== otimizado) campo.value = otimizado;
  preencherCamposResumoNota(opcoes || {}, resumo);
  mostrarPreviaItensNota(previaId, itens, resumo);
  if (status) status.textContent = itens.length + " item(ns) reconhecidos. " + textoResumoNota(resumo);
  if (aoPreencher) aoPreencher(itens, resumo);
  return itens;
}
// v104: um site NAO pode copiar o conteudo de outra aba/site (seguranca do
// navegador). O mais perto possivel: abrir a nota oficial ja na pagina dos
// itens com instrucao curta, e ao voltar destacar o botao de colar, que
// reconhece a nota inteira e monta a lista otimizada com um toque.
let aguardandoColarNota = null; // { statusId, botaoColarId }
function abrirNotaOficial(texto, campo, statusId, botaoColarId) {
  if (campo) normalizarCampoChaveNota(campo);
  const url = urlOficialNota((campo && urlNotaQRGuardada(campo)) || texto);
  if (!url) { alert("Leia o QR Code ou cole a chave da nota primeiro."); return ""; }
  aguardandoColarNota = { statusId: statusId || "", botaoColarId: botaoColarId || "" };
  const status = statusId && $(statusId);
  if (status) status.textContent = "Selecione tudo e copie na nota oficial. Volte e toque em Colar.";
  if (typeof window !== "undefined" && window.open) window.open(url, "_blank", "noopener");
  return url;
}
function aoVoltarParaColarNota() {
  if (!aguardandoColarNota) return false;
  const { statusId, botaoColarId } = aguardandoColarNota;
  aguardandoColarNota = null;
  const status = statusId && $(statusId);
  if (status) status.textContent = "Toque em 📋 Colar itens copiados.";
  const botao = botaoColarId && $(botaoColarId);
  if (botao) {
    if (botao.classList) botao.classList.add("aguardando-colar");
    if (botao.focus) botao.focus();
  }
  return true;
}
if (typeof window !== "undefined" && window.addEventListener)
  window.addEventListener("focus", aoVoltarParaColarNota);

// ---- Anexo de nota (v109): foto/print/PDF da nota ----
// Alem da camera, da para anexar o arquivo que ja existe: foto da nota,
// print do app Nota Parana (sem QR na tela dos itens, mas com itens,
// numero e a chave de acesso em "Informacoes gerais da Nota", no rodape
// da tela) ou PDF.
// O que o site faz com o anexo, de verdade:
// - imagem: tenta decodificar o QR Code (BarcodeDetector) e ler o texto
//   com OCR no navegador (Tesseract.js via CDN, baixado so no 1o uso);
// - PDF: le o texto embutido (PDF.js via CDN); PDF escaneado (sem texto)
//   vira imagem das primeiras paginas e passa pelo mesmo QR + OCR;
// - texto (.txt/.csv): le direto.
// O texto extraido passa pelo mesmo parser de itens/desconto da nota
// colada. OCR pode errar digito/letra: o status diz o que foi e o que
// nao foi reconhecido, e a previa continua para conferir antes de lancar.
function tipoAnexoNota(arquivo) {
  if (!arquivo) return "";
  const tipo = String(arquivo.type || "").toLowerCase();
  const nome = String(arquivo.name || "").toLowerCase();
  if (tipo.startsWith("image/") || /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif|tiff?)$/.test(nome)) return "imagem";
  if (tipo === "application/pdf" || /\.pdf$/.test(nome)) return "pdf";
  if (tipo.startsWith("text/") || /\.(txt|csv)$/.test(nome)) return "texto";
  return "";
}
// Chave dentro de texto lido (OCR/print): procura a sequencia de 44 digitos,
// agrupada ou nao, preferindo a que vem rotulada como chave. Nao concatena
// todos os digitos do texto (CNPJ, valores etc. virariam chave errada).
function extrairChaveDeTextoNota(texto) {
  const t = String(texto || "");
  // v110: no print completo do Nota Parana a chave fica no rodape, em
  // "Informacoes gerais da Nota", depois de emissao/numero/serie/data:
  // "Chave de acesso" seguida dos 44 digitos, agrupados de 4 em 4 e
  // podendo quebrar de linha. OCR confunde 0/O, 1/I/l, 5/S, 8/B, 2/Z, 6/G
  // dentro da chave rotulada; fora do rotulo, so digito mesmo.
  const rotulada = t.match(/chave(?:\s+de\s+acesso)?[^0-9OoIl|SsBZzGg]{0,40}((?:[0-9OoIl|SsBZzGg][\s.\-]?){44})/i);
  if (rotulada) {
    const digitos = rotulada[1].replace(/[Oo]/g, "0").replace(/[Il|]/g, "1")
      .replace(/[Ss]/g, "5").replace(/B/g, "8").replace(/[Zz]/g, "2")
      .replace(/[Gg]/g, "6").replace(/\D/g, "");
    if (digitos.length === 44) return digitos;
  }
  const continua = t.match(/(?<!\d)\d{44}(?!\d)/);
  if (continua) return continua[0];
  for (const m of t.matchAll(/(?<!\d)(?:\d{4}[\s.\-]){10}\d{4}(?!\d)/g)) {
    const digitos = soDigitos(m[0]);
    if (digitos.length === 44) return digitos;
  }
  for (const m of t.matchAll(/(?<!\d)(?:\d[\s.\-]?){44}(?!\d)/g)) {
    const digitos = soDigitos(m[0]);
    if (digitos.length === 44) return digitos;
  }
  return "";
}
// Numero da nota (ex.: "Numero: 123456 Serie: 1" nas informacoes gerais
// do Nota Parana): so para informar e pre-preencher a descricao. Lancar a
// nota avulsa exige a chave de 44 digitos (que o print completo traz no
// rodape), pois e ela que impede lancar a mesma nota duas vezes.
function extrairNumeroNota(texto) {
  const t = String(texto || "");
  const num = "(\\d{1,3}(?:\\.\\d{3})+|\\d{1,9})";
  const m = t.match(new RegExp("(?:nfc-?e|nf-?e|nota\\s+fiscal(?:\\s+de\\s+consumidor)?|documento\\s+fiscal|nota)\\s*(?:n[ºo°.]?|numero|número)?\\s*[:#]?\\s*" + num + "(?!\\d)", "i"))
    || t.match(new RegExp("(?:numero|número)\\s*(?:da\\s+nota)?\\s*[:#]?\\s*" + num + "(?!\\d)", "i"));
  return m ? m[1].replace(/\./g, "").replace(/^0+(?=\d)/, "") : "";
}
// Aplica o texto extraido do anexo nos campos, igual a colar a nota:
// chave (do QR ou do texto), itens otimizados, desconto/valor pago e previa.
// Sem itens reconhecidos, nao apaga o que ja estava no campo.
function aplicarTextoNotaExtraido(ctx, texto, opcoes) {
  const qrBruto = String((opcoes && opcoes.qrBruto) || "");
  const itens = parseItensNota(texto);
  const resumo = itens.length
    ? resumoEfetivoNota(parseResumoNota(texto, itens), itens, ctx.campoDesconto) : null;
  const chave = extrairChaveNFCe(qrBruto) || extrairChaveDeTextoNota(texto);
  const numero = extrairNumeroNota(texto);
  if (chave && ctx.campoChave) {
    const estadoNota = estadoPagamentosNota(ctx.destino === "lista" ? "lista" : "avulsa");
    if (chave !== estadoNota.ultimaChave) {
      estadoNota.ultimaChave = chave; estadoNota.parteEditada = false;
    }
    ctx.campoChave.value = chave;
    guardarUrlNotaQR(ctx.campoChave.id, qrBruto);
    if (ctx.destino !== "avulsa" && typeof atualizarStatusChave === "function") atualizarStatusChave();
  }
  if (itens.length) {
    if (ctx.campoItens) ctx.campoItens.value = itensParaTextoNota(itens);
    preencherCamposResumoNota(ctx, resumo);
    mostrarPreviaItensNota(ctx.previaId, itens, resumo);
    if (ctx.aoPreencher) ctx.aoPreencher(itens, resumo);
  }
  if (numero && ctx.campoDescricao && !String(ctx.campoDescricao.value || "").trim())
    ctx.campoDescricao.value = "Nota nº " + numero;
  return { itens, resumo, chave, numero };
}
function carregarScriptExterno(src) {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined" || !document.createElement)
      return reject(new Error("sem documento para carregar o leitor"));
    const s = document.createElement("script");
    s.src = src; s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("não consegui baixar o leitor (" + src + ")"));
    (document.head || document.body).appendChild(s);
  });
}
// Recorte das bordas escuras uniformes (v110): o print real do Nota
// Parana (21/12/2026) veio com metade da imagem preta embaixo e o OCR na
// imagem inteira quase nao leu nada; recortando a faixa preta, leu os
// itens. So apara linha/coluna da borda com >=98% de pixel quase preto.
function calcularRecorteOcr(pixels, largura, altura) {
  const cheio = { x: 0, y: 0, largura, altura };
  if (!pixels || !(largura > 0) || !(altura > 0)) return cheio;
  const escuro = (x, y) => {
    const i = (y * largura + x) * 4;
    return pixels[i] < 28 && pixels[i + 1] < 28 && pixels[i + 2] < 28;
  };
  const passoX = Math.max(1, Math.floor(largura / 200));
  const passoY = Math.max(1, Math.floor(altura / 200));
  const linhaEscura = y => {
    let escuros = 0, total = 0;
    for (let x = 0; x < largura; x += passoX) { total++; if (escuro(x, y)) escuros++; }
    return total && escuros / total >= 0.98;
  };
  const colunaEscura = x => {
    let escuros = 0, total = 0;
    for (let y = 0; y < altura; y += passoY) { total++; if (escuro(x, y)) escuros++; }
    return total && escuros / total >= 0.98;
  };
  let topo = 0, base = altura - 1, esquerda = 0, direita = largura - 1;
  while (topo < base && linhaEscura(topo)) topo++;
  while (base > topo && linhaEscura(base)) base--;
  while (esquerda < direita && colunaEscura(esquerda)) esquerda++;
  while (direita > esquerda && colunaEscura(direita)) direita--;
  const margem = 6;
  const x = Math.max(0, esquerda - margem), y = Math.max(0, topo - margem);
  const recorte = { x, y,
    largura: Math.min(largura, direita + margem + 1) - x,
    altura: Math.min(altura, base + margem + 1) - y };
  // Recorte absurdo (imagem quase toda preta): mantem a original.
  if (recorte.largura < 50 || recorte.altura < 50
      || recorte.largura * recorte.altura < largura * altura * 0.05) return cheio;
  return recorte;
}
// Prepara a imagem p/ OCR: apara faixa preta, amplia print pequeno
// (texto miudo) e converte p/ cinza com contraste. Qualquer falha volta
// a fonte original, sem travar a leitura.
async function prepararImagemParaOcr(fonte) {
  if (typeof document === "undefined" || !document.createElement) return fonte;
  let imagem = fonte, urlObjeto = "";
  try {
    if (fonte && typeof Blob !== "undefined" && fonte instanceof Blob) {
      if (typeof createImageBitmap === "function") imagem = await createImageBitmap(fonte);
      else {
        urlObjeto = URL.createObjectURL(fonte);
        imagem = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = urlObjeto;
        });
      }
    }
    const largura = imagem && (imagem.width || imagem.naturalWidth);
    const altura = imagem && (imagem.height || imagem.naturalHeight);
    if (!(largura > 0) || !(altura > 0)) return fonte;
    const original = document.createElement("canvas");
    original.width = largura; original.height = altura;
    const ctxOriginal = original.getContext("2d");
    ctxOriginal.drawImage(imagem, 0, 0);
    const dados = ctxOriginal.getImageData(0, 0, largura, altura);
    const recorte = calcularRecorteOcr(dados.data, largura, altura);
    let escala = 1;
    if (recorte.largura < 1400) escala = Math.min(2, 1400 / recorte.largura);
    else if (recorte.largura > 2400) escala = 2400 / recorte.largura;
    const destino = document.createElement("canvas");
    destino.width = Math.max(1, Math.round(recorte.largura * escala));
    destino.height = Math.max(1, Math.round(recorte.altura * escala));
    const ctx = destino.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, destino.width, destino.height);
    ctx.drawImage(original, recorte.x, recorte.y, recorte.largura, recorte.altura,
      0, 0, destino.width, destino.height);
    const pixels = ctx.getImageData(0, 0, destino.width, destino.height);
    const d = pixels.data;
    for (let i = 0; i < d.length; i += 4) {
      const cinza = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const v = Math.max(0, Math.min(255, (cinza - 150) * 1.25 + 150));
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    return destino;
  } catch (e) { return fonte; }
  finally { if (urlObjeto && typeof URL !== "undefined") URL.revokeObjectURL(urlObjeto); }
}
// OCR no navegador (Tesseract.js, portugues). A biblioteca e o idioma sao
// baixados do CDN so no primeiro uso; a imagem nao sai do aparelho.
async function ocrDeImagem(fonte, aoProgresso) {
  if (typeof window === "undefined") throw new Error("OCR só funciona no navegador");
  if (!window.Tesseract)
    await carregarScriptExterno("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js");
  if (!window.Tesseract || !window.Tesseract.recognize)
    throw new Error("leitor de texto (OCR) indisponível neste navegador");
  const preparada = await prepararImagemParaOcr(fonte).catch(() => fonte);
  const r = await window.Tesseract.recognize(preparada, "por", {
    logger: m => { if (aoProgresso && m && typeof m.progress === "number") aoProgresso(m.progress); }
  });
  return (r && r.data && r.data.text) || "";
}
// QR Code dentro de foto/print (ou de pagina de PDF virada imagem).
async function detectarQRDeImagem(fonte) {
  if (typeof window === "undefined" || !("BarcodeDetector" in window)) return "";
  let imagem = fonte, urlObjeto = "";
  try {
    if (fonte && typeof Blob !== "undefined" && fonte instanceof Blob) {
      if (typeof createImageBitmap === "function") imagem = await createImageBitmap(fonte);
      else {
        urlObjeto = URL.createObjectURL(fonte);
        imagem = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = urlObjeto;
        });
      }
    }
    let detector;
    try { detector = new window.BarcodeDetector({ formats: ["qr_code"] }); }
    catch (e) { detector = new window.BarcodeDetector(); }
    const codigos = await detector.detect(imagem);
    const lidos = (codigos || []).map(c => c && c.rawValue).filter(Boolean);
    return lidos.find(v => extrairChaveNFCe(v)) || lidos[0] || "";
  } catch (e) { return ""; }
  finally { if (urlObjeto && typeof URL !== "undefined") URL.revokeObjectURL(urlObjeto); }
}
// PDF: texto embutido primeiro (PDF.js). Sem texto (escaneado), renderiza
// as primeiras paginas e passa pelo QR + OCR, igual a uma foto.
async function textoDePdf(arquivo, opcoes) {
  const aoProgresso = opcoes && opcoes.aoProgresso;
  const detectarQR = (opcoes && opcoes.detectarQRImagem) || detectarQRDeImagem;
  const ocr = (opcoes && opcoes.ocrImagem) || ocrDeImagem;
  if (typeof window === "undefined") throw new Error("leitura de PDF só funciona no navegador");
  if (!window.pdfjsLib)
    await carregarScriptExterno("https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js");
  if (!window.pdfjsLib) throw new Error("leitor de PDF indisponível neste navegador");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js";
  const dados = await arquivo.arrayBuffer();
  const doc = await window.pdfjsLib.getDocument({ data: dados }).promise;
  const paginas = Math.min(doc.numPages || 0, 10);
  const textos = [];
  for (let p = 1; p <= paginas; p++) {
    const pagina = await doc.getPage(p);
    const conteudo = await pagina.getTextContent();
    let linha = "", ultimoY = null;
    for (const item of conteudo.items || []) {
      const y = item.transform ? Math.round(item.transform[5]) : null;
      if (ultimoY !== null && y !== null && Math.abs(y - ultimoY) > 2) { textos.push(linha); linha = ""; }
      linha += (linha && !linha.endsWith(" ") ? " " : "") + (item.str || "");
      if (y !== null) ultimoY = y;
    }
    if (linha.trim()) textos.push(linha);
  }
  const textoEmbutido = textos.join("\n").trim();
  if (textoEmbutido.length >= 40)
    return { texto: textoEmbutido, qrBruto: "", paginas: doc.numPages || paginas, usouOcr: false };
  // PDF escaneado: primeiras paginas viram imagem p/ QR + OCR.
  let qrBruto = "";
  const textosOcr = [];
  for (let p = 1; p <= Math.min(doc.numPages || 0, 3); p++) {
    const pagina = await doc.getPage(p);
    const base = pagina.getViewport({ scale: 1 });
    const escala = Math.min(2.5, 2000 / Math.max(1, base.width));
    const viewport = pagina.getViewport({ scale: escala });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
    await pagina.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    if (!qrBruto) qrBruto = await detectarQR(canvas);
    textosOcr.push(await ocr(canvas, aoProgresso));
  }
  return { texto: textosOcr.join("\n"), qrBruto, paginas: doc.numPages || paginas, usouOcr: true };
}
// Processa o anexo nos dois lugares (conferencia da lista e nota avulsa).
// deps injeta leitores nos testes; no uso real usa QR/OCR/PDF do navegador.
async function processarAnexoNota(arquivo, ctx, deps) {
  deps = deps || {};
  const status = txt => { if (ctx.status) ctx.status.textContent = txt; };
  if (!arquivo) return { ok: false, motivo: "sem-arquivo", itens: [] };
  const tipo = tipoAnexoNota(arquivo);
  const nome = String(arquivo.name || "arquivo");
  if (!tipo) {
    status("Anexo não suportado: " + nome + ".");
    return { ok: false, motivo: "tipo-nao-suportado", itens: [] };
  }
  const rotuloTipo = tipo === "imagem" ? "foto/print" : tipo === "pdf" ? "PDF" : "texto";
  status("Lendo o anexo (" + rotuloTipo + ")…");
  let texto = "", qrBruto = "", erroOcr = "", usouOcr = false;
  const progressoOcr = p => status("Lendo imagem… " + Math.round(p * 100) + "%");
  try {
    if (tipo === "imagem") {
      qrBruto = await (deps.detectarQRImagem || detectarQRDeImagem)(arquivo).catch(() => "");
      try { texto = await (deps.ocrImagem || ocrDeImagem)(arquivo, progressoOcr); usouOcr = true; }
      catch (e) { erroOcr = (e && e.message) || "OCR falhou"; }
    } else if (tipo === "pdf") {
      const r = await (deps.textoPdf || textoDePdf)(arquivo,
        { aoProgresso: progressoOcr, detectarQRImagem: deps.detectarQRImagem, ocrImagem: deps.ocrImagem });
      texto = (r && r.texto) || ""; qrBruto = (r && r.qrBruto) || ""; usouOcr = !!(r && r.usouOcr);
    } else {
      texto = deps.lerTextoArquivo ? await deps.lerTextoArquivo(arquivo) : await arquivo.text();
    }
  } catch (e) {
    status("Não consegui ler o anexo (" + ((e && e.message) || e) + ").");
    return { ok: false, motivo: "falha-leitura", itens: [] };
  }
  let aplicado = aplicarTextoNotaExtraido(ctx, texto, { qrBruto });
  let buscouSefaz = false;
  // QR com link, mas sem itens no anexo: busca na SEFAZ igual a ler pela camera.
  if (!aplicado.itens.length && /fazenda\.pr\.gov\.br/i.test(qrBruto) && aplicado.chave) {
    buscouSefaz = true;
    await (deps.sincronizarSefaz || sincronizarItensSefaz)(ctx);
    const itensSefaz = parseItensNota(ctx.campoItens ? ctx.campoItens.value : "");
    if (itensSefaz.length) aplicado = { ...aplicado, itens: itensSefaz };
  }
  const partes = ["Anexo lido."];
  if (qrBruto && aplicado.chave) partes.push("QR Code reconhecido. Chave reconhecida.");
  else if (aplicado.chave) partes.push("Chave reconhecida.");
  else if (aplicado.numero) partes.push("Nota nº " + aplicado.numero + " reconhecida. Chave não reconhecida.");
  else partes.push("Chave não reconhecida.");
  if (aplicado.itens.length)
    partes.push(aplicado.itens.length + " item(ns). "
      + (aplicado.resumo ? textoResumoNota(aplicado.resumo) : "") + " Confira a prévia.");
  else
    partes.push("Itens não reconhecidos" + (erroOcr ? " (OCR falhou: " + erroOcr + ")" : "") + ".");
  status(partes.join(" "));
  return { ok: !!(aplicado.itens.length || aplicado.chave), motivo: aplicado.itens.length ? "" : "sem-itens-anexo",
    itens: aplicado.itens, resumo: aplicado.resumo, chave: aplicado.chave, numero: aplicado.numero,
    qrBruto, buscouSefaz };
}

// ---- Nota avulsa (v99): lancar a nota direto nas Financas ----
let abaListaAtual = "listas"; // listas | nota
function mostrarAbaLista(aba) {
  abaListaAtual = aba === "nota" ? "nota" : "listas";
  if ($("lista-aba-listas")) $("lista-aba-listas").hidden = abaListaAtual !== "listas";
  if ($("lista-aba-nota")) $("lista-aba-nota").hidden = abaListaAtual !== "nota";
  if ($("lista-total-fixo")) $("lista-total-fixo").hidden = abaListaAtual !== "listas";
  const bL = $("lista-aba-btn-listas"), bN = $("lista-aba-btn-nota");
  if (bL && bL.classList) { bL.classList.toggle("sec", abaListaAtual !== "listas"); }
  if (bN && bN.classList) { bN.classList.toggle("sec", abaListaAtual !== "nota"); }
  if (abaListaAtual === "nota") renderNotaAvulsa();
}
function notaJaLancada(chave) {
  chave = soDigitos(chave);
  if (chave.length !== 44) return null;
  return lancamentos().find(l => soDigitos(l.notaChave) === chave) || null;
}
// Monta o lancamento das Financas a partir da nota avulsa (testavel).
function montarLancamentoNotaAvulsa(op) {
  const valor = arred2(op.valor);
  const forma = op.forma || "debito";
  const base = { id: uid(), tipo: "saida", criadoEm: Date.now(), data: op.data || hoje(),
    descricao: op.descricao || "Nota fiscal (NFC-e)", valor, categoria: op.categoria || "Mercado",
    moeda: "BRL", notaChave: soDigitos(op.chave), obs: (soDigitos(op.chave) ? "NFC-e " + soDigitos(op.chave) : (op.obsPrefixo || "Nota fiscal")) +
      (op.qtdItens ? " · " + op.qtdItens + " item(ns)" : "") +
      (Number(op.desconto) > 0.004 ? " · total dos itens " + dinheiro(op.totalItens, "BRL") +
        ", desconto " + dinheiro(op.desconto, "BRL") + ", valor pago " + dinheiro(op.valorPagoNota ?? valor, "BRL") : "") +
      (Number(op.parte) > 0 && Number(op.valorPagoNota) > Number(op.parte) + 0.004
        ? " · sua parte " + dinheiro(op.parte, "BRL") + " de " + dinheiro(op.valorPagoNota, "BRL") : "") +
      (Number(op.qtdPagamentos) > 1 ? " · pagamento " + op.pagamentoIndice + " de " + op.qtdPagamentos : "") };
  if (forma === "credito") {
    const cartao = op.cartao;
    // v107: mesma arquitetura do Novo gasto (Lançamentos): parcelas,
    // valor de cada parcela calculado/editável e primeira fatura.
    // O total parcelado é o valor pago da nota (total - desconto).
    const parcelas = Math.min(60, Math.max(1, Math.round(Number(op.parcelas) || 1)));
    const valorParcela = Number(op.valorParcela) > 0
      ? arred2(Number(op.valorParcela)) : arred2(valor / parcelas);
    return { ...base, forma: "credito", cartaoId: cartao.id, contaId: cartao.contaId || "",
      parcelas, valorParcela,
      faturaInicio: op.fatura || faturaDaCompra(cartao, base.data),
      dono: donoNormalizado(cartao.dono) };
  }
  const conta = op.conta;
  return { ...base, forma, contaId: conta.id, cartaoId: "", parcelas: 1, valorParcela: 0,
    faturaInicio: "", bolso: forma === "beneficio" ? (op.bolso || "refeicao") : "",
    dono: donoNormalizado(conta.dono) };
}
// v108: valor da sua parte + varias formas de pagamento somando a parte.
// v111: o mesmo bloco serve a nota avulsa e o lancamento da compra da
// lista (normal ou avulsa). Um lancamento nas Financas por pagamento;
// dedupe pela chave quando houver, e a lista lancada nao lanca de novo.
const estadosPagamentosNota = {
  avulsa: { pagamentos: null, parteEditada: false, pessoas: 1, ultimaChave: "" },
  lista: { pagamentos: null, parteEditada: false, pessoas: 1, ultimaChave: "", listaId: "" }
};
function estadoPagamentosNota(destino) {
  return estadosPagamentosNota[destino === "lista" ? "lista" : "avulsa"];
}
function idsPagamentosNota(destino) {
  return destino === "lista"
    ? { parte: "nota-parte", dividir: "nota-dividir", pagamentos: "nota-pagamentos", resumo: "nota-pagamentos-resumo", data: "nota-data" }
    : { parte: "notaav-parte", dividir: "notaav-dividir", pagamentos: "notaav-pagamentos", resumo: "notaav-pagamentos-resumo", data: "notaav-data" };
}
const fmtValorCampo = v => String(arred2(v)).replace(".", ",");
function novoPagamentoNota(valor) {
  return { forma: "debito", valor: arred2(valor || 0), contaId: "", bolso: "refeicao",
    cartaoId: "", parcelas: 1, valorParcela: 0, fatura: "" };
}
function novoPagamentoNotaAvulsa(valor) { return novoPagamentoNota(valor); }
function garantirPagamentosNota(destino) {
  const estado = estadoPagamentosNota(destino);
  if (!Array.isArray(estado.pagamentos) || !estado.pagamentos.length)
    estado.pagamentos = [novoPagamentoNota(valorParteNota(destino))];
  return estado.pagamentos;
}
function garantirPagamentosNotaAvulsa() { return garantirPagamentosNota("avulsa"); }
function pagamentosNotaAvulsaAtual() { return garantirPagamentosNota("avulsa"); }
function pagamentosNotaListaAtual() { return garantirPagamentosNota("lista"); }
function definirPagamentosNota(destino, lista, parteEditada) {
  const estado = estadoPagamentosNota(destino);
  estado.pagamentos = Array.isArray(lista) && lista.length ? lista : [novoPagamentoNota(0)];
  if (parteEditada !== undefined) estado.parteEditada = !!parteEditada;
  return estado.pagamentos;
}
function definirPagamentosNotaAvulsa(lista, parteEditada) {
  return definirPagamentosNota("avulsa", lista, parteEditada);
}
function valorPagoNotaAvulsa() { return parseValorBR($("notaav-valor") && $("notaav-valor").value); }
function valorBaseNota(destino) {
  return destino === "lista" ? valorPagoCompraLista() : valorPagoNotaAvulsa();
}
function valorParteNota(destino) {
  const campo = $(idsPagamentosNota(destino).parte);
  const parte = parseValorBR(campo && campo.value);
  return parte > 0 ? arred2(parte) : arred2(valorBaseNota(destino) / pessoasDivisaoNota(destino));
}
function valorParteNotaAvulsa() { return valorParteNota("avulsa"); }
function valorParteNotaLista() { return valorParteNota("lista"); }
// v113: dividir em N pessoas calcula a parte; o valor da parte continua
// editavel direto (editar na mao manda ate mudar o numero de pessoas).
function pessoasDivisaoNota(destino) {
  const estado = estadoPagamentosNota(destino);
  const campo = $(idsPagamentosNota(destino).dividir);
  const n = Math.min(100, Math.max(1, Math.round(Number(campo && campo.value) || estado.pessoas || 1)));
  estado.pessoas = n;
  return n;
}
function definirDivisaoNota(destino, pessoas) {
  const estado = estadoPagamentosNota(destino);
  estado.pessoas = Math.min(100, Math.max(1, Math.round(Number(pessoas) || 1)));
  estado.parteEditada = false; // recalcular pela divisao
  const campo = $(idsPagamentosNota(destino).dividir);
  if (campo) campo.value = estado.pessoas;
  sincronizarParteNota(destino);
  renderPagamentosNota(destino);
  if (destino === "lista") persistirLancamentoLista();
  return estado.pessoas;
}
function resetarDivisaoNota(destino) {
  const estado = estadoPagamentosNota(destino);
  estado.pessoas = 1;
  const campo = $(idsPagamentosNota(destino).dividir);
  if (campo) campo.value = 1;
}
// Parte segue o valor pago (dividido pelas pessoas) ate editar na mao.
function sincronizarParteNota(destino) {
  const estado = estadoPagamentosNota(destino);
  const campoParte = $(idsPagamentosNota(destino).parte);
  const pago = valorBaseNota(destino);
  if (!estado.parteEditada && campoParte) {
    const parte = pago > 0 ? arred2(pago / pessoasDivisaoNota(destino)) : 0;
    campoParte.value = parte > 0 ? fmtValorCampo(parte) : "";
  }
  const pags = garantirPagamentosNota(destino);
  if (pags.length === 1) { // pagamento unico acompanha a parte
    pags[0].valor = valorParteNota(destino);
    recalcularParcelaPagamentoNota(destino, 0);
  }
  atualizarResumoPagamentosNota(destino);
}
function sincronizarParteNotaAvulsa() { sincronizarParteNota("avulsa"); }
function sincronizarParteNotaLista() { sincronizarParteNota("lista"); }
function somaPagamentosNota(destino) {
  return arred2(garantirPagamentosNota(destino).reduce((s, p) => s + (Number(p.valor) || 0), 0));
}
function somaPagamentosNotaAvulsa() { return somaPagamentosNota("avulsa"); }
function atualizarResumoPagamentosNota(destino) {
  const el = $(idsPagamentosNota(destino).resumo); if (!el) return null;
  const parte = valorParteNota(destino), soma = somaPagamentosNota(destino);
  const dif = arred2(parte - soma);
  let txt = "", classe = "";
  if (parte > 0 && Math.abs(dif) <= 0.004) {
    txt = "Pagamentos: " + dinheiro(soma, "BRL") + " — fecha com a sua parte ✓"; classe = "ok";
  } else if (parte > 0 && dif > 0) {
    txt = "Pagamentos: " + dinheiro(soma, "BRL") + " de " + dinheiro(parte, "BRL") + " — falta " + dinheiro(dif, "BRL") + "."; classe = "erro";
  } else if (parte > 0) {
    txt = "Pagamentos: " + dinheiro(soma, "BRL") + " de " + dinheiro(parte, "BRL") + " — sobra " + dinheiro(-dif, "BRL") + "."; classe = "erro";
  }
  el.textContent = txt;
  if (el.classList) { el.classList.remove("ok"); el.classList.remove("erro"); if (classe) el.classList.add(classe); }
  return { parte, soma, dif };
}
function atualizarResumoPagamentosNotaAvulsa() { return atualizarResumoPagamentosNota("avulsa"); }
function contasParaPagamentoNota(forma) {
  return dados().contas.filter(c => forma === "beneficio" ? contaVale(c)
    : !contaVale(c) && moedasDaConta(c).includes("BRL"));
}
function recalcularParcelaPagamentoNota(destino, i) {
  const p = garantirPagamentosNota(destino)[i]; if (!p) return;
  const n = Math.min(60, Math.max(1, Math.round(Number(p.parcelas) || 1)));
  p.parcelas = n;
  if (p.forma === "credito" && p.valor > 0) p.valorParcela = arred2(p.valor / n);
}
function recalcularParcelaPagamentoNotaAvulsa(i) { recalcularParcelaPagamentoNota("avulsa", i); }
function renderPagamentosNota(destino) {
  const ids = idsPagamentosNota(destino);
  const caixa = $(ids.pagamentos); if (!caixa) return;
  const pags = garantirPagamentosNota(destino);
  const pode = podeEditarSecao("lista") && !(destino === "lista" && compraListaLancada());
  const dis = pode ? "" : " disabled";
  const opcoesForma = [["debito","Débito"],["pix","Pix"],["beneficio","Sodexo / vale"],
    ["credito","Crédito"],["dinheiro","Dinheiro"],["outro","Outro"]];
  caixa.innerHTML = pags.map((p, i) => {
    const vale = p.forma === "beneficio", credito = p.forma === "credito";
    const contas = contasParaPagamentoNota(p.forma);
    if (!credito && !contas.some(c => c.id === p.contaId)) p.contaId = contas.length ? contas[0].id : "";
    if (credito && !dados().cartoes.some(k => k.id === p.cartaoId))
      p.cartaoId = dados().cartoes.length ? dados().cartoes[0].id : "";
    if (credito && !p.fatura) {
      const cartao = cartaoPorId(p.cartaoId);
      if (cartao) p.fatura = faturaDaCompra(cartao, ($(ids.data) && $(ids.data).value) || hoje());
    }
    const campo = (rotulo, interno) =>
      `<label class="campo-lista"><span>${rotulo}</span>${interno}</label>`;
    const sel = (nome, opcoes) =>
      `<select data-pag-campo="${nome}" data-pag-indice="${i}" data-pag-destino="${destino}"${dis}>${opcoes}</select>`;
    const inp = (nome, valor, extra) =>
      `<input data-pag-campo="${nome}" data-pag-indice="${i}" data-pag-destino="${destino}" value="${esc(valor)}" ${extra || ""}${dis}>`;
    let campos = campo("Forma de pagamento",
        sel("forma", opcoesForma.map(([v, r]) =>
          `<option value="${v}"${v === p.forma ? " selected" : ""}>${r}</option>`).join("")))
      + campo("Valor deste pagamento (R$)",
        inp("valor", p.valor > 0 ? fmtValorCampo(p.valor) : "", 'type="text" inputmode="decimal" placeholder="0,00"'));
    if (!credito) campos += campo(vale ? "Vale / Sodexo" : "Conta",
      sel("contaId", contas.length
        ? contas.map(c => `<option value="${esc(c.id)}"${c.id === p.contaId ? " selected" : ""}>${esc(c.nome)}</option>`).join("")
        : `<option value="">${vale ? "Nenhum vale cadastrado" : "Nenhuma conta em real cadastrada"}</option>`));
    if (vale) campos += campo("Bolso do vale",
      sel("bolso", [["refeicao","Refeição"],["alimentacao","Alimentação"]]
        .map(([v, r]) => `<option value="${v}"${v === p.bolso ? " selected" : ""}>${r}</option>`).join("")));
    if (credito) campos += campo("Cartão de crédito",
        sel("cartaoId", dados().cartoes.length
          ? dados().cartoes.map(k => `<option value="${esc(k.id)}"${k.id === p.cartaoId ? " selected" : ""}>${esc(k.nome)}</option>`).join("")
          : `<option value="">Nenhum cartão cadastrado</option>`))
      + campo("Parcelas",
        inp("parcelas", p.parcelas || 1, 'type="number" min="1" max="60" step="1" inputmode="numeric"'))
      + campo("Valor de cada parcela (R$)",
        inp("valorParcela", p.valorParcela > 0 ? fmtValorCampo(p.valorParcela) : "", 'type="text" inputmode="decimal" placeholder="0,00"'))
      + campo("Primeira parcela na fatura de",
        inp("fatura", p.fatura || "", 'type="month"'));
    return `<div class="pagamento-nota">
      <div class="pagamento-nota-titulo"><strong>Pagamento ${i + 1}</strong>
      ${pags.length > 1 ? `<button class="btn sec" type="button" data-pag-remover="${i}" data-pag-destino="${destino}"${dis}>Remover</button>` : ""}</div>
      <div class="grade-lista-topo pagamento-nota-grade">${campos}</div>
    </div>`;
  }).join("");
  if (caixa.querySelectorAll) {
    caixa.querySelectorAll("[data-pag-campo]").forEach(el => {
      const i = Number(el.dataset.pagIndice), nome = el.dataset.pagCampo;
      const evento = () => atualizarPagamentoNota(destino, i, nome, el.value, el);
      if (el.tagName === "SELECT" || nome === "fatura") el.onchange = evento; else el.oninput = evento;
    });
    caixa.querySelectorAll("[data-pag-remover]").forEach(el => {
      el.onclick = () => removerPagamentoNota(destino, Number(el.dataset.pagRemover));
    });
  }
  atualizarResumoPagamentosNota(destino);
}
function renderPagamentosNotaAvulsa() { renderPagamentosNota("avulsa"); }
function renderPagamentosNotaLista() { renderPagamentosNota("lista"); }
function atualizarPagamentoNota(destino, i, nome, valor, el) {
  const p = garantirPagamentosNota(destino)[i]; if (!p) return null;
  if (nome === "valor") p.valor = arred2(parseValorBR(valor));
  else if (nome === "parcelas") p.parcelas = Math.min(60, Math.max(1, Math.round(Number(valor) || 1)));
  else if (nome === "valorParcela") p.valorParcela = arred2(parseValorBR(valor));
  else p[nome] = valor;
  if (nome === "forma") {
    if (p.forma === "credito") { p.fatura = ""; recalcularParcelaPagamentoNota(destino, i); }
    renderPagamentosNota(destino);
  } else if (nome === "cartaoId") {
    p.fatura = ""; renderPagamentosNota(destino);
  } else if (nome === "valor" || nome === "parcelas") {
    recalcularParcelaPagamentoNota(destino, i);
    // atualiza so o campo da parcela, sem re-renderizar e perder o foco
    const caixa = $(idsPagamentosNota(destino).pagamentos);
    if (caixa && caixa.querySelectorAll && p.forma === "credito")
      caixa.querySelectorAll("[data-pag-campo]").forEach(x => {
        if (Number(x.dataset.pagIndice) === i && x.dataset.pagCampo === "valorParcela")
          x.value = p.valorParcela > 0 ? fmtValorCampo(p.valorParcela) : "";
      });
    atualizarResumoPagamentosNota(destino);
  } else atualizarResumoPagamentosNota(destino);
  if (destino === "lista") persistirLancamentoLista();
  return p;
}
function atualizarPagamentoNotaAvulsa(i, nome, valor, el) {
  return atualizarPagamentoNota("avulsa", i, nome, valor, el);
}
function atualizarPagamentoNotaLista(i, nome, valor, el) {
  return atualizarPagamentoNota("lista", i, nome, valor, el);
}
function adicionarPagamentoNota(destino, pag) {
  const pags = garantirPagamentosNota(destino);
  const falta = arred2(valorParteNota(destino) - somaPagamentosNota(destino));
  const novo = { ...novoPagamentoNota(falta > 0 ? falta : 0), ...(pag || {}) };
  pags.push(novo);
  recalcularParcelaPagamentoNota(destino, pags.length - 1);
  renderPagamentosNota(destino);
  if (destino === "lista") persistirLancamentoLista();
  return novo;
}
function adicionarPagamentoNotaAvulsa(pag) { return adicionarPagamentoNota("avulsa", pag); }
function adicionarPagamentoNotaLista(pag) { return adicionarPagamentoNota("lista", pag); }
function removerPagamentoNota(destino, i) {
  const pags = garantirPagamentosNota(destino);
  if (pags.length <= 1) return null;
  const [removido] = pags.splice(i, 1);
  if (pags.length === 1) pags[0].valor = valorParteNota(destino);
  renderPagamentosNota(destino);
  if (destino === "lista") persistirLancamentoLista();
  return removido;
}
function removerPagamentoNotaAvulsa(i) { return removerPagamentoNota("avulsa", i); }
function removerPagamentoNotaLista(i) { return removerPagamentoNota("lista", i); }
// Le os campos da tela para o estado (o estado ja e atualizado a cada tecla;
// isto cobre preenchimento sem evento, ex.: autofill).
function lerPagamentosNotaDaTela(destino) {
  const caixa = $(idsPagamentosNota(destino).pagamentos);
  if (!caixa || !caixa.querySelectorAll) return garantirPagamentosNota(destino);
  const campos = [...caixa.querySelectorAll("[data-pag-campo]")];
  if (!campos.length) return garantirPagamentosNota(destino);
  campos.forEach(el => {
    const p = garantirPagamentosNota(destino)[Number(el.dataset.pagIndice)]; if (!p) return;
    const nome = el.dataset.pagCampo;
    if (nome === "valor" || nome === "valorParcela") p[nome] = arred2(parseValorBR(el.value));
    else if (nome === "parcelas") p.parcelas = Math.min(60, Math.max(1, Math.round(Number(el.value) || 1)));
    else p[nome] = el.value;
  });
  return garantirPagamentosNota(destino);
}
function lerPagamentosNotaAvulsaDaTela() { return lerPagamentosNotaDaTela("avulsa"); }
function validarPagamentosNota(destino, parte, statusFn) {
  const pags = lerPagamentosNotaDaTela(destino);
  for (let i = 0; i < pags.length; i++) {
    const p = pags[i];
    if (!(p.valor > 0)) { statusFn("Informe o valor do pagamento " + (i + 1) + ".", "erro"); return null; }
    if (p.forma === "credito" && !cartaoPorId(p.cartaoId)) {
      statusFn("Pagamento " + (i + 1) + ": cadastre um cartão ou escolha outra forma.", "erro"); return null;
    }
    if (p.forma !== "credito" && !contaPorId(p.contaId)) {
      statusFn("Pagamento " + (i + 1) + ": " + (p.forma === "beneficio"
        ? "nenhum vale/Sodexo cadastrado nas Finanças." : "nenhuma conta em real cadastrada nas Finanças."), "erro");
      return null;
    }
  }
  const soma = somaPagamentosNota(destino), dif = arred2(parte - soma);
  if (Math.abs(dif) > 0.004) {
    atualizarResumoPagamentosNota(destino);
    statusFn(dif > 0
      ? "Os pagamentos somam " + dinheiro(soma, "BRL") + " e falta " + dinheiro(dif, "BRL") + " para fechar a sua parte (" + dinheiro(parte, "BRL") + "). Não lancei."
      : "Os pagamentos somam " + dinheiro(soma, "BRL") + " e sobra " + dinheiro(-dif, "BRL") + " além da sua parte (" + dinheiro(parte, "BRL") + "). Não lancei.", "erro");
    return null;
  }
  return pags;
}

// ---- Lancar a compra da lista (v111) ----
// Base: valor pago da nota conferida; sem itens da nota, total do carrinho
// (compra avulsa: pegos; lista: pegos, ou total se nada marcado).
function compraListaLancada(atual) {
  atual = atual || listaAtual();
  return !!(atual && atual.nota && Array.isArray(atual.nota.lancamentoIds)
    && atual.nota.lancamentoIds.length);
}
function itensNotaLista() {
  return parseItensNota($("nota-itens") ? $("nota-itens").value : "");
}
function descontoNotaLista(totalItens) {
  return Math.min(Math.max(0,
    parseValorBR($("nota-desconto") && $("nota-desconto").value)), totalItens || 0);
}
function valorPagoCompraLista() {
  const itensNota = itensNotaLista();
  if (itensNota.length) {
    const campo = parseValorBR($("nota-valor-pago") && $("nota-valor-pago").value);
    if (campo > 0) return arred2(campo);
    const total = totalItensLista(itensNota);
    return arred2(Math.max(0, total - descontoNotaLista(total)));
  }
  const atual = listaAtual();
  const itens = atual && Array.isArray(atual.itens) ? atual.itens : [];
  const pegos = totalItensLista(itens, true);
  return pegos > 0 ? pegos : totalItensLista(itens);
}
function statusLancamentoLista(txt, classe) {
  const st = $("nota-lancar-status"); if (!st) return;
  st.textContent = txt || "";
  if (st.classList) { st.classList.remove("ok"); st.classList.remove("erro"); if (classe) st.classList.add(classe); }
}
function persistirLancamentoLista() {
  const atual = listaAtual();
  if (!atual || !podeEditarSecao("lista")) return;
  const estado = estadoPagamentosNota("lista");
  atual.nota = { ...(atual.nota || {}),
    parte: valorParteNota("lista"), parteEditada: estado.parteEditada, pessoas: pessoasDivisaoNota("lista"),
    pagamentos: garantirPagamentosNota("lista").map(p => ({ ...p })),
    descricaoLancamento: $("nota-descricao") ? $("nota-descricao").value.trim() : "",
    dataLancamento: $("nota-data") ? $("nota-data").value : "",
    categoriaLancamento: $("nota-categoria") ? $("nota-categoria").value : "Mercado" };
  salvarListaCompras();
}
function salvarNotaLista(itens, resumo) {
  const atual = listaAtual();
  if (!atual || !podeEditarSecao("lista")) return;
  const r = resumo || resumoNotaDeItens(itens || [], descontoNotaLista(totalItensLista(itens || [])), 0);
  atual.nota = { ...(atual.nota || {}),
    chave: normalizarCampoChaveNota($("nota-chave")),
    url: urlNotaQRGuardada($("nota-chave")),
    itens: itens || [], desconto: r.desconto, acrescimo: r.acrescimo || 0,
    totalItens: r.totalItens, valorPago: r.valorPago, conferidaEm: Date.now() };
  persistirLancamentoLista();
}
function aoPreencherNotaLista(itens, resumo) {
  sincronizarParteNota("lista");
  renderPagamentosNota("lista");
  salvarNotaLista(itens, resumo);
}
function prepararLancamentoLista() {
  const atual = listaAtual();
  const estado = estadoPagamentosNota("lista");
  const id = atual ? atual.id : "";
  if (estado.listaId !== id) {
    estado.listaId = id;
    const nota = (atual && atual.nota) || {};
    estado.pagamentos = Array.isArray(nota.pagamentos) && nota.pagamentos.length
      ? nota.pagamentos.map(p => ({ ...novoPagamentoNota(p.valor), ...p })) : null;
    estado.parteEditada = !!nota.parteEditada;
    estado.pessoas = Math.min(100, Math.max(1, Math.round(Number(nota.pessoas) || 1)));
    if ($("nota-dividir")) $("nota-dividir").value = estado.pessoas;
    estado.ultimaChave = extrairChaveNFCe(nota.chave);
    if ($("nota-parte")) $("nota-parte").value = Number(nota.parte) > 0 ? fmtValorCampo(nota.parte) : "";
    if ($("nota-descricao")) $("nota-descricao").value =
      nota.descricaoLancamento || (atual ? (atual.mercado || atual.nome || "") : "");
    if ($("nota-data")) $("nota-data").value = nota.dataLancamento || (atual && atual.data) || hoje();
    if ($("nota-categoria")) $("nota-categoria").value = nota.categoriaLancamento || "Mercado";
    statusLancamentoLista(compraListaLancada(atual) ? "Compra lançada nas Finanças ✓" : "",
      compraListaLancada(atual) ? "ok" : "");
  }
  const selCat = $("nota-categoria");
  if (selCat) {
    const catAtual = selCat.value || "Mercado";
    selCat.innerHTML = CATEGORIAS.saida.map(c => `<option>${esc(c)}</option>`).join("");
    selCat.value = CATEGORIAS.saida.includes(catAtual) ? catAtual : "Mercado";
  }
  if ($("nota-data") && !$("nota-data").value)
    $("nota-data").value = (atual && atual.data) || hoje();
  if ($("nota-descricao") && !$("nota-descricao").value.trim() && atual)
    $("nota-descricao").value = atual.mercado || atual.nome || "";
  sincronizarParteNota("lista");
  renderPagamentosNota("lista");
  const btn = $("nota-lancar");
  if (btn) {
    btn.textContent = compraListaLancada(atual) ? "Compra lançada ✓" : "Lançar compra nas Finanças";
    btn.disabled = !podeEditarSecao("lista") || compraListaLancada(atual);
  }
  if (compraListaLancada(atual)) statusLancamentoLista("Compra lançada nas Finanças ✓", "ok");
}
function lancarCompraLista() {
  const atual = listaAtual();
  if (!atual) { statusLancamentoLista("Crie uma lista primeiro.", "erro"); return null; }
  const chave = normalizarCampoChaveNota($("nota-chave"));
  const itensNota = itensNotaLista();
  const totalItens = totalItensLista(itensNota);
  const desconto = descontoNotaLista(totalItens);
  const valor = valorPagoCompraLista();
  if (!(valor > 0)) { statusLancamentoLista("Sem valor para lançar.", "erro"); return null; }
  if (compraListaLancada(atual)) {
    statusLancamentoLista("Compra já lançada nas Finanças. Não lancei de novo.", "erro");
    return null;
  }
  if (chave) {
    const ja = notaJaLancada(chave);
    if (ja) {
      const totalJa = arred2(lancamentos().filter(l => soDigitos(l.notaChave) === chave)
        .reduce((s, l) => s + (Number(l.valor) || 0), 0));
      statusLancamentoLista("Essa nota já foi lançada nas Finanças (" + dinheiro(totalJa, "BRL")
        + " em " + dataBR(ja.data) + "). Não lancei de novo.", "erro");
      return null;
    }
  }
  if (!podeEditar() || !podeEditarSecao("lista")) {
    statusLancamentoLista("Sem permissão para lançar nas Finanças.", "erro");
    return null;
  }
  const parte = valorParteNota("lista");
  if (!(parte > 0)) { statusLancamentoLista("Informe o valor da sua parte.", "erro"); return null; }
  if (parte > valor + 0.004) {
    statusLancamentoLista("A sua parte (" + dinheiro(parte, "BRL")
      + ") não pode ser maior que o valor pago (" + dinheiro(valor, "BRL") + ").", "erro");
    return null;
  }
  const pags = validarPagamentosNota("lista", parte, statusLancamentoLista);
  if (!pags) return null;
  const descricao = ($("nota-descricao") && $("nota-descricao").value.trim())
    || atual.mercado || atual.nome || "Compra da lista";
  const categoria = ($("nota-categoria") && $("nota-categoria").value) || "Mercado";
  const data = ($("nota-data") && $("nota-data").value) || atual.data || hoje();
  const lancs = pags.map((p, i) => montarLancamentoNotaAvulsa({ chave, valor: p.valor,
    forma: p.forma, conta: contaPorId(p.contaId), cartao: cartaoPorId(p.cartaoId),
    bolso: p.bolso, fatura: p.fatura, parcelas: p.parcelas, valorParcela: p.valorParcela,
    data, descricao, categoria, qtdItens: itensNota.length, totalItens, desconto,
    valorPagoNota: valor, parte, pagamentoIndice: i + 1, qtdPagamentos: pags.length,
    obsPrefixo: "Lista de compras: " + (atual.nome || "") }));
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  lancs.forEach(l => dados().lancamentos.push(l));
  const pagamentosSalvos = pags.map((p, i) => ({ forma: p.forma, valor: p.valor,
    contaId: p.contaId || "", bolso: p.forma === "beneficio" ? p.bolso : "",
    cartaoId: p.cartaoId || "", parcelas: lancs[i].parcelas || 1,
    valorParcela: lancs[i].valorParcela || 0, faturaInicio: lancs[i].faturaInicio || "",
    lancamentoId: lancs[i].id }));
  atual.nota = { ...(atual.nota || {}), chave, url: urlNotaQRGuardada($("nota-chave")),
    itens: itensNota, desconto, totalItens, valorPago: valor, parte,
    parteEditada: estadoPagamentosNota("lista").parteEditada, pessoas: pessoasDivisaoNota("lista"),
    pagamentos: pagamentosSalvos, descricaoLancamento: descricao,
    dataLancamento: data, categoriaLancamento: categoria,
    lancamentoIds: lancs.map(l => l.id), lancadaEm: Date.now() };
  if (chave) listaComprasDados().notasAvulsas.unshift({ chave, valor: parte, valorPago: valor,
    parte, pessoas: pessoasDivisaoNota("lista"), totalItens, desconto, pagamentos: pagamentosSalvos,
    parcelas: lancs[0].parcelas || 1, valorParcela: lancs[0].valorParcela || 0,
    faturaInicio: lancs[0].faturaInicio || "", data, descricao, itens: itensNota,
    origemListaId: atual.id, lancamentoId: lancs[0].id,
    lancamentoIds: lancs.map(l => l.id), lancadaEm: Date.now() });
  window.fb.salvarDados();
  salvarListaCompras();
  const btn = $("nota-lancar");
  if (btn) btn.textContent = "Compra lançada ✓";
  renderPagamentosNota("lista");
  aplicarPermissoes();
  statusLancamentoLista("Compra lançada: sua parte " + dinheiro(parte, "BRL")
    + " em " + categoria + " — " + pags.map((p, i) => (FORMAS[p.forma] || p.forma) + " "
      + dinheiro(p.valor, "BRL") + (p.forma === "credito"
        ? " (" + lancs[i].parcelas + "x de " + dinheiro(lancs[i].valorParcela, "BRL") + ")" : "")).join(" · ") + " ✓", "ok");
  return lancs;
}

function renderNotaAvulsa() {
  const selCat = $("notaav-categoria"); if (!selCat) return;
  const catAtual = selCat.value || "Mercado";
  selCat.innerHTML = CATEGORIAS.saida.map(c => `<option>${esc(c)}</option>`).join("");
  selCat.value = CATEGORIAS.saida.includes(catAtual) ? catAtual : "Mercado";
  if ($("notaav-data") && !$("notaav-data").value) $("notaav-data").value = hoje();
  sincronizarParteNotaAvulsa();
  renderPagamentosNotaAvulsa();
  // Historico agrupado por nota: parte dele + pagamentos (v108).
  const porChave = new Map();
  lancamentos().filter(l => l.notaChave).forEach(l => {
    if (!porChave.has(l.notaChave)) porChave.set(l.notaChave, []);
    porChave.get(l.notaChave).push(l);
  });
  const hist = [...porChave.values()]
    .sort((x, y) => String(y[0].data).localeCompare(String(x[0].data))).slice(0, 10);
  if ($("notaav-historico")) $("notaav-historico").innerHTML = hist.length
    ? hist.map(grupo => {
        const l = grupo[0], total = arred2(grupo.reduce((s, x) => s + (Number(x.valor) || 0), 0));
        const detalhe = grupo.map(x => esc(FORMAS[x.forma] || x.forma || "")
          + (x.forma === "credito" && Number(x.parcelas) > 1
            ? " " + x.parcelas + "x de " + dinheiro(x.valorParcela, "BRL") : "")
          + " " + dinheiro(x.valor, "BRL")).join(" · ");
        return `<div class="nota-linha"><div><span class="nome">${esc(l.descricao)}</span>
        <small>${dataBR(l.data)} · ${esc(l.categoria || "")} · ${detalhe} · chave …${esc(String(l.notaChave).slice(-6))}</small></div>
        <span class="diferenca">${dinheiro(total, "BRL")}</span></div>`;
      }).join("")
    : `<p class="vazio">Nenhuma nota lançada ainda.</p>`;
}
function statusNotaAvulsa(txt, classe) {
  const st = $("notaav-status"); if (!st) return;
  st.textContent = txt || "";
  if (st.classList) { st.classList.remove("ok"); st.classList.remove("erro"); if (classe) st.classList.add(classe); }
}
function preencherTotalNotaAvulsa(itens, resumo) {
  const lista = itens || parseItensNota($("notaav-itens") ? $("notaav-itens").value : "");
  const r = resumoEfetivoNota(resumo || resumoNotaDeItens(lista, 0, 0), lista, $("notaav-desconto"));
  preencherCamposResumoNota({ campoTotalItens: $("notaav-total-itens"),
    campoDesconto: $("notaav-desconto"), campoValorPago: $("notaav-valor") }, r);
  sincronizarParteNotaAvulsa(); renderPagamentosNotaAvulsa();
  return r.valorPago;
}
// Editar total/desconto recalcula o valor pago; editar o pago ajusta o desconto.
function atualizarValorPagoNotaAvulsa(origem) {
  const itens = parseItensNota($("notaav-itens") ? $("notaav-itens").value : "");
  const total = parseValorBR($("notaav-total-itens") && $("notaav-total-itens").value)
    || totalItensLista(itens);
  const fmt = v => String(arred2(v)).replace(".", ",");
  if (origem === "valor") {
    const pago = parseValorBR($("notaav-valor").value);
    if (total > 0 && $("notaav-desconto"))
      $("notaav-desconto").value = pago < total ? fmt(total - pago) : "";
    sincronizarParteNotaAvulsa(); renderPagamentosNotaAvulsa();
    return pago;
  }
  const desconto = Math.min(Math.max(0, parseValorBR($("notaav-desconto") && $("notaav-desconto").value)), total);
  const pago = arred2(Math.max(0, total - desconto));
  if ($("notaav-valor")) $("notaav-valor").value = total > 0 ? fmt(pago) : "";
  if (itens.length) mostrarPreviaItensNota("notaav-previa", itens,
    resumoNotaDeItens(itens, desconto, 0));
  sincronizarParteNotaAvulsa(); renderPagamentosNotaAvulsa();
  return pago;
}
function lancarNotaAvulsa() {
  const chave = normalizarCampoChaveNota($("notaav-chave"));
  const itens = parseItensNota($("notaav-itens").value);
  // v105: abate SO o valor pago (total dos itens - desconto).
  const totalItens = parseValorBR($("notaav-total-itens") && $("notaav-total-itens").value)
    || totalItensLista(itens);
  const desconto = Math.min(Math.max(0,
    parseValorBR($("notaav-desconto") && $("notaav-desconto").value)), totalItens);
  let valor = parseValorBR($("notaav-valor").value);
  if (!(valor > 0) || (totalItens > 0 && desconto > 0.004
      && Math.abs(valor - arred2(totalItens - desconto)) > 0.004))
    valor = arred2(Math.max(0, totalItens - desconto));
  if (!chave) { statusNotaAvulsa("Leia o QR Code ou cole a chave de 44 dígitos da nota.", "erro"); return null; }
  if (!(valor > 0)) { statusNotaAvulsa("Informe o valor pago da nota (ou cole os itens para somar).", "erro"); return null; }
  const ja = notaJaLancada(chave);
  if (ja) {
    const totalJa = arred2(lancamentos().filter(l => soDigitos(l.notaChave) === chave).reduce((s, l) => s + (Number(l.valor) || 0), 0));
    statusNotaAvulsa("Essa nota já foi lançada nas Finanças (" + dinheiro(totalJa, "BRL") + " em " + dataBR(ja.data) + "). Não lancei de novo.", "erro");
    return null;
  }
  if (!podeEditar()) { statusNotaAvulsa("Você pode ver a lista, mas não tem permissão para lançar nas Finanças.", "erro"); return null; }
  // v108: so a parte dele abate; um lancamento por forma de pagamento.
  const parte = valorParteNotaAvulsa();
  if (!(parte > 0)) { statusNotaAvulsa("Informe o valor da sua parte.", "erro"); return null; }
  if (parte > valor + 0.004) {
    statusNotaAvulsa("A sua parte (" + dinheiro(parte, "BRL") + ") não pode ser maior que o valor pago da nota (" + dinheiro(valor, "BRL") + ").", "erro");
    return null;
  }
  const pags = validarPagamentosNota("avulsa", parte, statusNotaAvulsa);
  if (!pags) return null;
  const descricao = $("notaav-descricao").value.trim() || "Nota fiscal (NFC-e)";
  const categoria = $("notaav-categoria").value || "Mercado";
  const data = $("notaav-data").value || hoje();
  const lancs = pags.map((p, i) => montarLancamentoNotaAvulsa({ chave, valor: p.valor,
    forma: p.forma, conta: contaPorId(p.contaId), cartao: cartaoPorId(p.cartaoId),
    bolso: p.bolso, fatura: p.fatura, parcelas: p.parcelas, valorParcela: p.valorParcela,
    data, descricao, categoria, qtdItens: itens.length, totalItens, desconto,
    valorPagoNota: valor, parte, pagamentoIndice: i + 1, qtdPagamentos: pags.length }));
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  lancs.forEach(l => dados().lancamentos.push(l));
  listaComprasDados().notasAvulsas.unshift({ chave, valor: parte, valorPago: valor, parte, pessoas: pessoasDivisaoNota("avulsa"),
    totalItens, desconto,
    pagamentos: pags.map((p, i) => ({ forma: p.forma, valor: p.valor, contaId: p.contaId || "",
      bolso: p.forma === "beneficio" ? p.bolso : "", cartaoId: p.cartaoId || "",
      parcelas: lancs[i].parcelas || 1, valorParcela: lancs[i].valorParcela || 0,
      faturaInicio: lancs[i].faturaInicio || "", lancamentoId: lancs[i].id })),
    parcelas: lancs[0].parcelas || 1, valorParcela: lancs[0].valorParcela || 0,
    faturaInicio: lancs[0].faturaInicio || "", data, descricao, itens,
    lancamentoId: lancs[0].id, lancamentoIds: lancs.map(l => l.id), lancadaEm: Date.now() });
  window.fb.salvarDados();
  if (podeEditarSecao("lista")) salvarListaCompras();
  statusNotaAvulsa("Nota lançada nas Finanças: sua parte " + dinheiro(parte, "BRL")
    + (parte < valor - 0.004 ? " de " + dinheiro(valor, "BRL") + " pagos na nota" : "")
    + (desconto > 0.004 ? " (total dos itens " + dinheiro(totalItens, "BRL")
      + " − desconto " + dinheiro(desconto, "BRL") + ")" : "")
    + " em " + categoria + " — " + pags.map((p, i) => (FORMAS[p.forma] || p.forma) + " "
      + dinheiro(p.valor, "BRL") + (p.forma === "credito"
        ? " (" + lancs[i].parcelas + "x de " + dinheiro(lancs[i].valorParcela, "BRL")
          + " a partir da fatura de " + mesBR(lancs[i].faturaInicio) + ")" : "")).join(" · ") + ".", "ok");
  renderNotaAvulsa(); aplicarPermissoes();
  return lancs;
}

// Navegação entre módulos
function abrirModulo(modulo) {
  if (modulo === "financas" && !temAcessoFinancas()) return;
  if (modulo === "lista" && !temAcessoLista()) return;
  moduloAtual = modulo;
  aplicarPermissoes();
}
if ($("entrar-financas")) $("entrar-financas").onclick = () => abrirModulo("financas");
if ($("entrar-lista")) $("entrar-lista").onclick = () => abrirModulo("lista");
if ($("voltar-inicio-financas")) $("voltar-inicio-financas").onclick = () => abrirModulo("inicio");
if ($("voltar-inicio-lista")) $("voltar-inicio-lista").onclick = () => abrirModulo("inicio");
if ($("lista-atual")) $("lista-atual").onchange = () => {
  listaAtualId = $("lista-atual").value; limparFormularioItem();
  if ($("nota-resultado")) $("nota-resultado").innerHTML = "";
  mostrarPreviaItensNota("nota-previa", []);
  statusLancamentoLista("");
  renderListaCompras(); aplicarPermissoes();
};
if ($("lista-criar")) $("lista-criar").onclick = () => {
  const nome = $("lista-nova-nome").value.trim() || "Lista de compras";
  const nova = { id: uid(), nome, mercado: $("lista-mercado").value.trim(), planejamento: true, criadaEm: Date.now(), itens: [], nota: { chave: "", itens: [] } };
  listasCompras().unshift(nova);
  listaAtualId = nova.id;
  $("lista-nova-nome").value = "";
  limparFormularioItem();
  if ($("nota-resultado")) $("nota-resultado").innerHTML = "";
  mostrarPreviaItensNota("nota-previa", []);
  statusLancamentoLista("");
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
  if ($("planejamento-nome") && $("planejamento-nome").focus) $("planejamento-nome").focus();
};
// v100: inclusao simplificada do planejamento (so nome + quantidade opcional).
function adicionarItemPlanejamento() {
  const atual = listaAtual();
  if (!ehListaPlanejamento(atual) || !podeEditarSecao("lista")) return null;
  const nome = $("planejamento-nome").value.trim();
  if (!nome) { alert("Digite o item, ex.: arroz, feijão, leite."); if ($("planejamento-nome").focus) $("planejamento-nome").focus(); return null; }
  const qtd = parseValorBR($("planejamento-qtd").value) || 1;
  if (!Array.isArray(atual.itens)) atual.itens = [];
  // Mesmo item planejado de novo (ainda sem preco/codigo): soma na quantidade.
  const igual = atual.itens.find(i => i.planejado && !(Number(i.preco) > 0) && !i.codigo
    && normalizarNomeProduto(i.nome) === normalizarNomeProduto(nome));
  let item;
  if (igual) { igual.qtd = arred2((Number(igual.qtd) || 0) + qtd); item = igual; }
  else { item = { id: uid(), nome, qtd, preco: 0, codigo: "", pego: false, planejado: true, criadoEm: Date.now() }; atual.itens.push(item); }
  $("planejamento-nome").value = ""; $("planejamento-qtd").value = "";
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
  if ($("planejamento-nome").focus) $("planejamento-nome").focus();
  return item;
}
if ($("planejamento-adicionar")) $("planejamento-adicionar").onclick = adicionarItemPlanejamento;
["planejamento-nome", "planejamento-qtd"].forEach(id => {
  if ($(id)) $(id).onkeydown = e => { if (e.key !== "Enter") return; e.preventDefault(); adicionarItemPlanejamento(); };
});
if ($("lista-avulsa")) $("lista-avulsa").onclick = () => {
  const agora = new Date();
  const hora = String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0");
  const nova = { id: uid(), tipo: "avulsa", nome: "Compra avulsa " + dataBR(hoje()) + " " + hora,
    mercado: "", data: hoje(), criadaEm: Date.now(), itens: [], nota: { chave: "", itens: [] } };
  listasCompras().unshift(nova);
  listaAtualId = nova.id;
  limparFormularioItem();
  if ($("nota-resultado")) $("nota-resultado").innerHTML = "";
  mostrarPreviaItensNota("nota-previa", []);
  statusLancamentoLista("");
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
  if ($("item-codigo") && $("item-codigo").focus) $("item-codigo").focus();
};
if ($("lista-excluir")) $("lista-excluir").onclick = () => {
  const atual = listaAtual(); if (!atual) return;
  if (!confirm("Excluir a lista " + (atual.nome || "") + " e todos os itens dela?")) return;
  listaComprasDados().listas = listasCompras().filter(l => l.id !== atual.id);
  listaAtualId = listasCompras()[0] ? listasCompras()[0].id : "";
  limparFormularioItem();
  if ($("nota-resultado")) $("nota-resultado").innerHTML = "";
  mostrarPreviaItensNota("nota-previa", []);
  statusLancamentoLista("");
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
};
if ($("lista-mercado")) $("lista-mercado").onchange = () => {
  const atual = listaAtual(); if (!atual || !podeEditarSecao("lista")) return;
  atual.mercado = $("lista-mercado").value.trim();
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
};
if ($("item-salvar")) $("item-salvar").onclick = () => {
  let atual = listaAtual();
  if (!atual) { // primeira lista nasce junto com o primeiro item
    atual = { id: uid(), nome: $("lista-nova-nome").value.trim() || "Lista de compras", mercado: $("lista-mercado").value.trim(), criadaEm: Date.now(), itens: [], nota: { chave: "", itens: [] } };
    listasCompras().unshift(atual); listaAtualId = atual.id;
  }
  const codigo = soDigitos($("item-codigo").value);
  let nome = $("item-nome").value.trim();
  if (!nome && ehCompraAvulsa(atual) && codigo) nome = "Produto " + codigo;
  if (!nome) { alert("Informe o nome do produto (ou leia o código de barras na compra avulsa)."); return; }
  const item = { nome, qtd: parseValorBR($("item-qtd").value) || 1,
    preco: parseValorBR($("item-preco").value), codigo };
  if (!Array.isArray(atual.itens)) atual.itens = [];
  const editando = !!itemEditandoId;
  if (editando) {
    const existente = atual.itens.find(i => i.id === itemEditandoId);
    if (existente) Object.assign(existente, item);
  } else {
    // Mesmo código e mesmo preço de novo (ex.: leu outro igual): soma na quantidade.
    const igual = codigo ? atual.itens.find(i => soDigitos(i.codigo) === codigo
      && Math.abs((Number(i.preco) || 0) - item.preco) < 0.004) : null;
    // No mercado, bipar/por preco num item que ja estava planejado (mesmo nome)
    // completa aquele item e marca pego, sem duplicar a linha na lista.
    const planejado = !igual && ehListaPlanejamento(atual)
      ? atual.itens.find(i => i.planejado && !i.pego && !(Number(i.preco) > 0)
          && normalizarNomeProduto(i.nome) === normalizarNomeProduto(nome)) : null;
    if (planejado) {
      planejado.nome = nome; planejado.preco = item.preco; planejado.codigo = codigo;
      if (item.qtd !== 1) planejado.qtd = item.qtd; // qtd planejada vale se nao mexer
      planejado.pego = true;
    } else if (igual) {
      igual.qtd = arred2((Number(igual.qtd) || 0) + item.qtd);
      if (ehCompraAvulsa(atual)) igual.pego = true;
      if (igual.nome.startsWith("Produto ") && !nome.startsWith("Produto ")) igual.nome = nome;
    } else {
      atual.itens.push({ id: uid(), ...item, pego: ehCompraAvulsa(atual), criadoEm: Date.now() });
    }
  }
  if (codigo && nome && !nome.startsWith("Produto ")) guardarProdutoNoCache(codigo, nome);
  limparFormularioItem();
  salvarListaCompras(); renderListaCompras(); aplicarPermissoes();
  if (!editando) { // próximo produto sem tirar a mão do celular
    const foco = ehCompraAvulsa(atual) ? $("item-codigo") : $("item-nome");
    if (foco && foco.focus) foco.focus();
  }
};
if ($("item-cancelar-edicao")) $("item-cancelar-edicao").onclick = () => limparFormularioItem();
["item-nome", "item-qtd", "item-preco", "item-codigo"].forEach(id => {
  if ($(id)) $(id).onkeydown = e => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    // Enter só com o código digitado: identifica o produto antes, sem salvar ainda.
    if (id === "item-codigo" && !$("item-nome").value.trim() && soDigitos($("item-codigo").value).length >= 8) {
      buscarProdutoDoCodigo(soDigitos($("item-codigo").value));
      return;
    }
    if ($("item-salvar")) $("item-salvar").onclick();
  };
});
let codigoBuscaTimer = null;
if ($("item-codigo")) {
  $("item-codigo").onchange = () => buscarProdutoDoCodigo(soDigitos($("item-codigo").value));
  $("item-codigo").oninput = () => {
    const codigo = soDigitos($("item-codigo").value);
    if (codigoBuscaTimer) clearTimeout(codigoBuscaTimer);
    if (codigo.length >= 12) codigoBuscaTimer = setTimeout(() => buscarProdutoDoCodigo(codigo), 600);
  };
}
if ($("nota-chave")) $("nota-chave").oninput = () => {
  atualizarStatusChave();
  const chave = extrairChaveNFCe($("nota-chave").value);
  const estado = estadoPagamentosNota("lista");
  if (chave && chave !== estado.ultimaChave) {
    estado.ultimaChave = chave; estado.parteEditada = false; resetarDivisaoNota("lista");
    sincronizarParteNota("lista"); renderPagamentosNota("lista");
  }
};
if ($("nota-chave")) $("nota-chave").onchange = () => {
  const itens = itensNotaLista();
  salvarNotaLista(itens, resumoNotaDeItens(itens, descontoNotaLista(totalItensLista(itens)), 0));
};
if ($("nota-comparar")) $("nota-comparar").onclick = () => {
  const atual = listaAtual();
  const itensNota = parseItensNota($("nota-itens").value);
  const descontoNota = Math.max(0, parseValorBR($("nota-desconto") && $("nota-desconto").value));
  const resultado = compararNota(atual ? (ehCompraAvulsa(atual) ? (atual.itens || []).filter(i => i.pego) : atual.itens) : [],
    itensNota, { desconto: descontoNota });
  if ($("nota-valor-pago")) $("nota-valor-pago").value = String(resultado.valorPagoNota).replace(".", ",");
  mostrarPreviaItensNota("nota-previa", itensNota,
    resumoNotaDeItens(itensNota, resultado.descontoNota, resultado.acrescimoNota));
  sincronizarParteNota("lista"); renderPagamentosNota("lista");
  salvarNotaLista(itensNota, { desconto: resultado.descontoNota,
    acrescimo: resultado.acrescimoNota, totalItens: resultado.totalItensNota,
    valorPago: resultado.valorPagoNota });
  renderComparacaoNota(resultado);
};
if ($("nota-limpar")) $("nota-limpar").onclick = () => {
  $("nota-chave").value = ""; $("nota-itens").value = ""; urlsNotaQR["nota-chave"] = "";
  if ($("nota-desconto")) $("nota-desconto").value = "";
  if ($("nota-valor-pago")) $("nota-valor-pago").value = "";
  mostrarPreviaItensNota("nota-previa", []);
  if ($("nota-resultado")) $("nota-resultado").innerHTML = "";
  const atual = listaAtual();
  const lancada = compraListaLancada(atual);
  if (atual) {
    atual.nota = lancada
      ? { ...(atual.nota || {}), chave: "", url: "", itens: [], desconto: 0, totalItens: 0, valorPago: 0 }
      : { chave: "", itens: [] };
    salvarListaCompras();
  }
  if (!lancada) {
    const estado = estadoPagamentosNota("lista");
    estado.pagamentos = null; estado.parteEditada = false; estado.ultimaChave = ""; resetarDivisaoNota("lista");
    if ($("nota-parte")) $("nota-parte").value = "";
    statusLancamentoLista("");
  }
  atualizarStatusChave();
  sincronizarParteNota("lista"); renderPagamentosNota("lista");
  aplicarPermissoes();
};
if ($("lista-aba-btn-listas")) $("lista-aba-btn-listas").onclick = () => mostrarAbaLista("listas");
if ($("lista-aba-btn-nota")) $("lista-aba-btn-nota").onclick = () => mostrarAbaLista("nota");
if ($("nota-sefaz")) $("nota-sefaz").onclick = () => sincronizarItensSefaz(
  { campoChave: $("nota-chave"), campoItens: $("nota-itens"), status: $("nota-chave-status"), previaId: "nota-previa",
    campoDesconto: $("nota-desconto"), campoValorPago: $("nota-valor-pago"),
    aoPreencher: aoPreencherNotaLista });
if ($("nota-abrir-oficial")) $("nota-abrir-oficial").onclick = () => abrirNotaOficial($("nota-chave").value, $("nota-chave"), "nota-chave-status", "nota-colar");
if ($("nota-colar")) $("nota-colar").onclick = () => colarItensCopiados(
  { campoItens: $("nota-itens"), status: $("nota-chave-status"), previaId: "nota-previa",
    campoDesconto: $("nota-desconto"), campoValorPago: $("nota-valor-pago"),
    aoPreencher: aoPreencherNotaLista });
if ($("notaav-sefaz")) $("notaav-sefaz").onclick = () => sincronizarItensSefaz(
  { campoChave: $("notaav-chave"), campoItens: $("notaav-itens"), status: $("notaav-status"), previaId: "notaav-previa",
    campoTotalItens: $("notaav-total-itens"), campoDesconto: $("notaav-desconto"), campoValorPago: $("notaav-valor"),
    aoPreencher: (itens, resumo) => preencherTotalNotaAvulsa(itens, resumo) });
if ($("notaav-abrir-oficial")) $("notaav-abrir-oficial").onclick = () => abrirNotaOficial($("notaav-chave").value, $("notaav-chave"), "notaav-status", "notaav-colar");
if ($("notaav-colar")) $("notaav-colar").onclick = () => colarItensCopiados(
  { campoItens: $("notaav-itens"), status: $("notaav-status"), previaId: "notaav-previa",
    campoTotalItens: $("notaav-total-itens"), campoDesconto: $("notaav-desconto"), campoValorPago: $("notaav-valor"),
    aoPreencher: (itens, resumo) => preencherTotalNotaAvulsa(itens, resumo) });
// v109: anexar foto/print/PDF da nota nos dois lugares.
function ctxNotaLista() {
  return { destino: "lista", campoChave: $("nota-chave"), campoItens: $("nota-itens"),
    status: $("nota-chave-status"), previaId: "nota-previa",
    campoDesconto: $("nota-desconto"), campoValorPago: $("nota-valor-pago"),
    campoDescricao: $("nota-descricao"), aoPreencher: aoPreencherNotaLista };
}
function ctxNotaAvulsa() {
  return { destino: "avulsa", campoChave: $("notaav-chave"), campoItens: $("notaav-itens"),
    status: $("notaav-status"), previaId: "notaav-previa",
    campoTotalItens: $("notaav-total-itens"), campoDesconto: $("notaav-desconto"),
    campoValorPago: $("notaav-valor"), campoDescricao: $("notaav-descricao"),
    aoPreencher: (itens, resumo) => preencherTotalNotaAvulsa(itens, resumo) };
}
function ligarAnexoNota(botaoId, arquivoId, ctxFn) {
  if ($(botaoId)) $(botaoId).onclick = () => { const inp = $(arquivoId); if (inp && inp.click) inp.click(); };
  if ($(arquivoId)) $(arquivoId).onchange = async ev => {
    const inp = (ev && ev.target) || $(arquivoId);
    const arquivo = inp && inp.files && inp.files[0];
    try { if (arquivo) await processarAnexoNota(arquivo, ctxFn()); }
    finally { if (inp) inp.value = ""; } // permite anexar o mesmo arquivo de novo
  };
}
ligarAnexoNota("nota-anexar", "nota-anexo-arquivo", ctxNotaLista);
ligarAnexoNota("notaav-anexar", "notaav-anexo-arquivo", ctxNotaAvulsa);
// Colar a nota inteira direto no campo: reconhece e otimiza na hora.
if ($("nota-itens")) $("nota-itens").onpaste = () => setTimeout(() =>
  reconhecerItensColadosNoCampo($("nota-itens"), "nota-previa", $("nota-chave-status"), aoPreencherNotaLista,
    { campoDesconto: $("nota-desconto"), campoValorPago: $("nota-valor-pago") }), 0);
if ($("notaav-itens")) $("notaav-itens").onpaste = () => setTimeout(() =>
  reconhecerItensColadosNoCampo($("notaav-itens"), "notaav-previa", $("notaav-status"),
    (itens, resumo) => preencherTotalNotaAvulsa(itens, resumo),
    { campoTotalItens: $("notaav-total-itens"), campoDesconto: $("notaav-desconto"),
      campoValorPago: $("notaav-valor") }), 0);
if ($("notaav-chave")) $("notaav-chave").oninput = () => {
  const chave = normalizarCampoChaveNota($("notaav-chave"));
  const estado = estadoPagamentosNota("avulsa");
  if (chave && chave !== estado.ultimaChave) { estado.ultimaChave = chave; estado.parteEditada = false; resetarDivisaoNota("avulsa"); sincronizarParteNotaAvulsa(); renderPagamentosNotaAvulsa(); }
  if (chave) statusNotaAvulsa("Chave reconhecida.");
};
if ($("notaav-parte")) $("notaav-parte").oninput = () => {
  estadoPagamentosNota("avulsa").parteEditada = !!$("notaav-parte").value.trim();
  sincronizarParteNotaAvulsa(); renderPagamentosNotaAvulsa();
};
if ($("notaav-dividir")) $("notaav-dividir").oninput = () => definirDivisaoNota("avulsa", $("notaav-dividir").value);
if ($("nota-dividir")) $("nota-dividir").oninput = () => definirDivisaoNota("lista", $("nota-dividir").value);
if ($("notaav-pagamento-adicionar")) $("notaav-pagamento-adicionar").onclick = () => adicionarPagamentoNotaAvulsa();
if ($("notaav-itens")) $("notaav-itens").onchange = () => preencherTotalNotaAvulsa();
if ($("notaav-desconto")) $("notaav-desconto").oninput = () => atualizarValorPagoNotaAvulsa("desconto");
if ($("notaav-total-itens")) $("notaav-total-itens").oninput = () => atualizarValorPagoNotaAvulsa("total");
if ($("notaav-valor")) $("notaav-valor").onchange = () => atualizarValorPagoNotaAvulsa("valor");
if ($("nota-desconto")) $("nota-desconto").oninput = () => {
  const itens = parseItensNota($("nota-itens") ? $("nota-itens").value : "");
  const r = resumoNotaDeItens(itens, parseValorBR($("nota-desconto").value), 0);
  if ($("nota-valor-pago")) $("nota-valor-pago").value = itens.length ? String(r.valorPago).replace(".", ",") : "";
  mostrarPreviaItensNota("nota-previa", itens, r);
  sincronizarParteNota("lista"); renderPagamentosNota("lista");
  salvarNotaLista(itens, r);
};
if ($("nota-itens")) $("nota-itens").onchange = () => {
  const itens = itensNotaLista();
  const r = resumoNotaDeItens(itens, descontoNotaLista(totalItensLista(itens)), 0);
  if ($("nota-valor-pago")) $("nota-valor-pago").value = itens.length ? String(r.valorPago).replace(".", ",") : "";
  mostrarPreviaItensNota("nota-previa", itens, r);
  sincronizarParteNota("lista"); renderPagamentosNota("lista");
  salvarNotaLista(itens, r);
};
if ($("nota-parte")) $("nota-parte").oninput = () => {
  estadoPagamentosNota("lista").parteEditada = !!$("nota-parte").value.trim();
  sincronizarParteNota("lista"); renderPagamentosNota("lista");
  persistirLancamentoLista();
};
["nota-descricao", "nota-data", "nota-categoria"].forEach(id => {
  if ($(id)) $(id).onchange = () => persistirLancamentoLista();
});
if ($("nota-pagamento-adicionar")) $("nota-pagamento-adicionar").onclick = () => adicionarPagamentoNotaLista();
if ($("nota-lancar")) $("nota-lancar").onclick = lancarCompraLista;
if ($("notaav-lancar")) $("notaav-lancar").onclick = lancarNotaAvulsa;
if ($("notaav-limpar")) $("notaav-limpar").onclick = () => {
  ["notaav-chave", "notaav-itens", "notaav-descricao", "notaav-valor", "notaav-total-itens", "notaav-desconto", "notaav-parte"].forEach(id => { if ($(id)) $(id).value = ""; });
  estadoPagamentosNota("avulsa").ultimaChave = ""; resetarDivisaoNota("avulsa"); definirPagamentosNotaAvulsa(null, false); renderPagamentosNotaAvulsa(); atualizarResumoPagamentosNotaAvulsa();
  urlsNotaQR["notaav-chave"] = "";
  mostrarPreviaItensNota("notaav-previa", []);
  statusNotaAvulsa("");
};
// Identificação automática do produto pelo código (EAN).
// O código de barras só carrega o número; nome/peso vêm de base pública gratuita
// (Open Food/Beauty/Products Facts, CORS liberado, sem chave). Se não achar,
// o campo continua manual, sem travar. Cache local evita repetir a consulta.
const BASES_PRODUTO = [
  { nome: "Open Food Facts", url: "https://world.openfoodfacts.org/api/v2/product/" },
  { nome: "Open Beauty Facts", url: "https://world.openbeautyfacts.org/api/v2/product/" },
  { nome: "Open Products Facts", url: "https://world.openproductsfacts.org/api/v2/product/" },
  { nome: "Open Pet Food Facts", url: "https://world.openpetfoodfacts.org/api/v2/product/" }
];
// v93, fontes testadas em 20/12/2026 com EAN brasileiro e Origin do GitHub Pages:
// só as bases Open* Facts respondem com CORS liberado e sem chave. UPCitemdb trial
// devolve CORS só p/ o próprio domínio (e 429), OpenGTINdb e Barcode Lookup sem
// CORS/chave, Cosmos e ean-search exigem token (não vai token no código público).
// O Menor Preço usa a base da SEFAZ-PR, sem API pública equivalente: produto fora
// das bases públicas cai no manual uma vez e fica aprendido p/ todo o espaço.
const cacheProdutos = new Map();
let ultimoNomeAutomatico = "";
try {
  const salvo = typeof localStorage !== "undefined" && localStorage.getItem("cache-produtos-ean");
  if (salvo) Object.entries(JSON.parse(salvo)).forEach(([k, v]) => cacheProdutos.set(k, v));
} catch (e) { /* cache é só conveniência */ }
function guardarProdutoNoCache(codigo, nome) {
  if (!codigo || !nome) return;
  cacheProdutos.set(codigo, nome);
  aprenderProdutoCompartilhado(codigo, nome);
  try {
    if (typeof localStorage !== "undefined")
      localStorage.setItem("cache-produtos-ean", JSON.stringify(Object.fromEntries(cacheProdutos)));
  } catch (e) { /* sem espaço/permissão: segue sem cache persistente */ }
}
function montarNomeProduto(json) {
  const prod = json && json.product;
  if (!prod || json.status === 0) return "";
  let nome = (prod.product_name_pt || prod.product_name || prod.generic_name_pt || prod.generic_name || "").trim();
  if (!nome) return "";
  const marca = String(prod.brands || "").split(",")[0].trim();
  if (marca && !nome.toLowerCase().includes(marca.toLowerCase())) nome = nome + " " + marca;
  const qtd = String(prod.quantity || "").trim();
  if (qtd && !nome.toLowerCase().includes(qtd.toLowerCase().replace(/\s/g, "")) &&
      !nome.toLowerCase().replace(/\s/g, "").includes(qtd.toLowerCase().replace(/\s/g, ""))) nome = nome + " " + qtd;
  return nome.replace(/\s+/g, " ").trim();
}
async function consultarProdutoPorCodigo(codigo, fetchFn) {
  codigo = soDigitos(codigo);
  if (codigo.length < 8) return null;
  const aprendido = produtoAprendidoCompartilhado(codigo);
  if (aprendido) { cacheProdutos.set(codigo, aprendido); return { nome: aprendido, fonte: "aprendido" }; }
  if (cacheProdutos.has(codigo)) {
    const nome = cacheProdutos.get(codigo);
    return nome ? { nome, fonte: "cache" } : null;
  }
  const buscar = fetchFn || (typeof fetch !== "undefined" ? fetch : null);
  if (!buscar) return null;
  let respondeu = false;
  for (const base of BASES_PRODUTO) {
    try {
      const resp = await buscar(base.url + codigo + ".json?fields=product_name,product_name_pt,generic_name,generic_name_pt,brands,quantity");
      if (!resp) continue;
      if (resp.status === 404) { respondeu = true; continue; }
      if (!resp.ok) continue;
      respondeu = true;
      const nome = montarNomeProduto(await resp.json());
      if (nome) { guardarProdutoNoCache(codigo, nome); return { nome, fonte: base.nome }; }
    } catch (e) { /* sem rede/base fora: tenta a próxima */ }
  }
  if (respondeu) cacheProdutos.set(codigo, ""); // não achou: não repete a chamada nesta sessão
  return null;
}
function definirStatusCodigo(texto, classe) {
  const status = $("item-codigo-status"); if (!status) return;
  status.textContent = texto || "";
  if (status.classList) { status.classList.remove("ok"); status.classList.remove("erro"); if (classe) status.classList.add(classe); }
}
async function buscarProdutoDoCodigo(codigo, fetchFn) {
  codigo = soDigitos(codigo);
  if (codigo.length < 8) return null;
  const campoNome = $("item-nome");
  const nomeAtual = campoNome ? campoNome.value.trim() : "";
  // Nome digitado à mão não é sobrescrito; só preenche vazio ou o que a busca pôs.
  if (nomeAtual && nomeAtual !== ultimoNomeAutomatico && !nomeAtual.startsWith("Produto ")) return null;
  definirStatusCodigo("Buscando produto…");
  const achado = await consultarProdutoPorCodigo(codigo, fetchFn);
  if (soDigitos($("item-codigo") && $("item-codigo").value) !== codigo) return achado; // código mudou no meio
  if (achado && achado.nome) {
    if (campoNome) campoNome.value = achado.nome;
    ultimoNomeAutomatico = achado.nome;
    definirStatusCodigo("Produto identificado.", "ok");
    if ($("item-preco") && $("item-preco").focus) $("item-preco").focus();
  } else {
    definirStatusCodigo("Produto não encontrado. Digite o nome.", "erro");
    if (campoNome && campoNome.focus) campoNome.focus();
  }
  return achado;
}

// Leitura de código de barras pela câmera (BarcodeDetector), estilo app de banco:
// mira com cantos, linha vermelha varrendo e pontinhos piscando; fallback manual.
let cameraStream = null, cameraTimer = null;
function pararCamera() {
  if (cameraTimer) { clearInterval(cameraTimer); cameraTimer = null; }
  if (cameraStream) { cameraStream.getTracks().forEach(t => t.stop()); cameraStream = null; }
  const video = $("camera-video"); if (video) video.srcObject = null;
}
function bipLeitura() {
  try { if (navigator.vibrate) navigator.vibrate(120); } catch (e) {}
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx(), osc = ctx.createOscillator(), ganho = ctx.createGain();
    osc.frequency.value = 880; ganho.gain.value = 0.08;
    osc.connect(ganho); ganho.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.12);
  } catch (e) { /* bip é opcional */ }
}
function pontuarCameraTraseira(rotulo) {
  const r = String(rotulo || "").toLowerCase();
  let pontos = 0;
  if (/back|rear|environment|traseira|trás|tras/.test(r)) pontos += 10;
  if (/front|user|frontal|selfie/.test(r)) pontos -= 20;
  if (/ultra|0[.,][56]|wide|grande.?angular/.test(r)) pontos -= 15; // lente 0.6x: imagem longe
  if (/main|principal|tele|zoom/.test(r)) pontos += 5;
  return pontos;
}
function escolherCameraTraseira(dispositivos) {
  const cams = (dispositivos || []).filter(d => d && d.kind === "videoinput" && d.deviceId);
  if (!cams.length) return null;
  const ordenadas = [...cams].sort((a, b) => pontuarCameraTraseira(b.label) - pontuarCameraTraseira(a.label));
  // Só fixa deviceId quando o rótulo diz algo; sem rótulo, facingMode decide.
  return pontuarCameraTraseira(ordenadas[0].label) > 0 ? ordenadas[0] : null;
}
async function ajustarZoomCamera(stream) {
  const track = stream && stream.getVideoTracks && stream.getVideoTracks()[0];
  if (!track || !track.applyConstraints) return;
  let caps = {};
  try { caps = (track.getCapabilities && track.getCapabilities()) || {}; } catch (e) {}
  // Zoom e foco separados: se um falhar, o outro nao se perde (v112).
  if (caps.zoom && caps.zoom.max > 1) {
    try {
      await track.applyConstraints({ advanced: [{ zoom:
        Math.min(caps.zoom.max, Math.max(1.5, Math.min(2, caps.zoom.max))) }] });
    } catch (e) { /* zoom e melhoria, nunca trava a leitura */ }
  }
  // Foco continuo no centro: QR de nota impressa desfocava (22/12/2026).
  await focarCameraNoPonto(0.5, 0.5, track, true);
}
// v112: toque na tela da camera tenta focar naquele ponto
// (focusMode/pointsOfInterest quando o aparelho suporta) e depois volta
// ao foco continuo. Sem suporte, nao quebra nada.
async function focarCameraNoPonto(x, y, track, continuoDireto) {
  track = track || (cameraStream && cameraStream.getVideoTracks
    && cameraStream.getVideoTracks()[0]);
  if (!track || !track.applyConstraints) return false;
  let caps = {};
  try { caps = (track.getCapabilities && track.getCapabilities()) || {}; } catch (e) {}
  const modos = Array.isArray(caps.focusMode) ? caps.focusMode : [];
  const ponto = { x: Math.min(1, Math.max(0, Number(x) || 0.5)),
    y: Math.min(1, Math.max(0, Number(y) || 0.5)) };
  const comPonto = "pointsOfInterest" in caps;
  const tentativas = [];
  if (!continuoDireto && modos.includes("single-shot"))
    tentativas.push(comPonto ? { focusMode: "single-shot", pointsOfInterest: [ponto] }
      : { focusMode: "single-shot" });
  if (modos.includes("continuous"))
    tentativas.push(comPonto ? { focusMode: "continuous", pointsOfInterest: [ponto] }
      : { focusMode: "continuous" });
  if (comPonto && !continuoDireto) tentativas.push({ pointsOfInterest: [ponto] });
  for (const avancado of tentativas) {
    try {
      await track.applyConstraints({ advanced: [avancado] });
      if (avancado.focusMode === "single-shot" && modos.includes("continuous")) {
        const timer = setTimeout(() => {
          try { track.applyConstraints({ advanced: [{ focusMode: "continuous" }] }); }
          catch (e) {}
        }, 1500);
        if (timer && timer.unref) timer.unref();
      }
      return true;
    } catch (e) { /* tenta o proximo jeito */ }
  }
  return false;
}
function aoTocarCamera(ev) {
  const palco = $("camera-palco") || $("camera-video");
  if (!palco || !ev) return;
  let x = 0.5, y = 0.5;
  try {
    const r = palco.getBoundingClientRect();
    if (r && r.width > 0 && typeof ev.clientX === "number") {
      x = (ev.clientX - r.left) / r.width;
      y = (ev.clientY - r.top) / r.height;
    }
  } catch (e) {}
  const anel = $("camera-foco");
  if (anel) {
    anel.hidden = false;
    if (anel.style) { anel.style.left = (x * 100) + "%"; anel.style.top = (y * 100) + "%"; }
    if (anel.classList) { anel.classList.remove("focando"); void anel.offsetWidth;
      anel.classList.add("focando"); }
  }
  if ($("camera-status")) $("camera-status").textContent = "Focando…";
  focarCameraNoPonto(x, y);
}
function aplicarLeituraNotaQR(texto, destino) {
  const bruto = String(texto || "").trim();
  const chave = extrairChaveNFCe(bruto);
  if (!chave) return false; // QR/codigo sem chave da NFC-e: continua tentando
  // Campo mostra so a chave de 44 digitos; a URL do QR fica guardada
  // internamente (urlsNotaQR) p/ abrir a nota oficial e buscar na SEFAZ.
  if (destino === "avulsa") {
    if ($("notaav-chave")) { const estado = estadoPagamentosNota("avulsa"); if (chave !== estado.ultimaChave) { estado.ultimaChave = chave; estado.parteEditada = false; resetarDivisaoNota("avulsa"); } $("notaav-chave").value = chave; guardarUrlNotaQR("notaav-chave", bruto); }
    sincronizarItensSefaz({ campoChave: $("notaav-chave"), campoItens: $("notaav-itens"),
      status: $("notaav-status"), previaId: "notaav-previa",
      campoTotalItens: $("notaav-total-itens"), campoDesconto: $("notaav-desconto"),
      campoValorPago: $("notaav-valor"),
      aoPreencher: (itens, resumo) => preencherTotalNotaAvulsa(itens, resumo) });
  } else {
    if ($("nota-chave")) { const estado = estadoPagamentosNota("lista"); if (chave !== estado.ultimaChave) { estado.ultimaChave = chave; estado.parteEditada = false; resetarDivisaoNota("lista"); } $("nota-chave").value = chave; guardarUrlNotaQR("nota-chave", bruto); }
    atualizarStatusChave();
    sincronizarItensSefaz({ campoChave: $("nota-chave"), campoItens: $("nota-itens"),
      status: $("nota-chave-status"), previaId: "nota-previa",
      campoDesconto: $("nota-desconto"), campoValorPago: $("nota-valor-pago"),
      aoPreencher: aoPreencherNotaLista });
  }
  return true;
}
async function abrirCameraLeitura(opcoes) {
  const status = $("camera-status"), dlg = $("dlg-camera");
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    alert(opcoes.semSuporte);
    return;
  }
  try {
    if ($("camera-titulo")) $("camera-titulo").textContent = opcoes.titulo;
    if (dlg && dlg.showModal) dlg.showModal();
    if (status) status.textContent = opcoes.instrucao;
    // v93: evita a lente ultra-wide (0.6x, imagem longe): câmera traseira
    // principal quando identificável, resolução maior e zoom aplicado depois.
    let restricoesVideo = { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } };
    try {
      if (navigator.mediaDevices.enumerateDevices) {
        const escolhida = escolherCameraTraseira(await navigator.mediaDevices.enumerateDevices());
        if (escolhida) restricoesVideo = { ...restricoesVideo, deviceId: { exact: escolhida.deviceId } };
      }
    } catch (e) { /* sem lista de câmeras: facingMode resolve */ }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: restricoesVideo });
    } catch (e) {
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    }
    await ajustarZoomCamera(cameraStream);
    const video = $("camera-video");
    video.srcObject = cameraStream;
    await video.play();
    let detector;
    try { detector = new window.BarcodeDetector(opcoes.formatos ? { formats: opcoes.formatos } : undefined); }
    catch (e) { detector = new window.BarcodeDetector(); } // formato nao suportado: tenta todos
    cameraTimer = setInterval(async () => {
      try {
        const codigos = await detector.detect(video);
        for (const lido of codigos || []) {
          if (!lido || !lido.rawValue) continue;
          if (opcoes.aoLer(lido.rawValue, lido.format) === false) continue;
          bipLeitura();
          pararCamera();
          if (dlg && dlg.close) dlg.close();
          break;
        }
      } catch (e) { /* quadro sem código: continua tentando */ }
    }, 300);
  } catch (e) {
    pararCamera();
    if (status) status.textContent = "Câmera não abriu (" + (e.message || e) + ").";
  }
}
function abrirCameraCodigo() {
  return abrirCameraLeitura({
    titulo: "Ler código de barras",
    instrucao: "Enquadre o código. Toque na tela para focar.",
    semSuporte: "Câmera não suportada. Digite o código.",
    aoLer: bruto => {
      const codigo = soDigitos(bruto) || bruto;
      $("item-codigo").value = codigo;
      buscarProdutoDoCodigo(codigo); // preenche o nome e foca no preço
    }
  });
}
function abrirCameraNotaQR(destino) {
  return abrirCameraLeitura({
    titulo: "Ler QR Code da nota",
    instrucao: "Enquadre o QR Code. Toque na tela para focar.",
    semSuporte: "Câmera não suportada. Cole a chave.",
    formatos: ["qr_code"],
    aoLer: bruto => aplicarLeituraNotaQR(bruto, destino)
  });
}
if ($("item-camera")) $("item-camera").onclick = abrirCameraCodigo;
if ($("nota-qr")) $("nota-qr").onclick = () => abrirCameraNotaQR("lista");
if ($("notaav-qr")) $("notaav-qr").onclick = () => abrirCameraNotaQR("avulsa");
if ($("camera-palco") && $("camera-palco").addEventListener)
  $("camera-palco").addEventListener("click", aoTocarCamera);
if ($("camera-fechar")) $("camera-fechar").onclick = () => { pararCamera(); if ($("dlg-camera").close) $("dlg-camera").close(); };
if ($("dlg-camera") && $("dlg-camera").addEventListener) $("dlg-camera").addEventListener("close", pararCamera);


// ---- Integração com o site de viagem (v95; v96: carteira de outra pessoa) ----
// O site de viagem vive em outro projeto Firebase (ver firebase.js): aqui a
// gente lê gastos pagos, despesas e conversões de lá e reconcilia com os
// lançamentos daqui pelo ID de origem (origemViagemId), sem duplicar.
// Na primeira ativação, o que já estava pago/comprado vira "baseline" e NÃO
// é importado (já deve estar lançado à mão aqui); só o que vier depois entra,
// a menos que a pessoa marque importar os existentes na aba Dados.
function configIntegracaoViagem() {
  const d = dados();
  if (!d.integracaoViagem || typeof d.integracaoViagem !== "object") d.integracaoViagem = {};
  const c = d.integracaoViagem;
  if (typeof c.ativo !== "boolean") c.ativo = false;
  if (typeof c.viagemId !== "string") c.viagemId = "";
  if (!c.mapaCarteiras || typeof c.mapaCarteiras !== "object") c.mapaCarteiras = {};
  if (typeof c.contaPadraoId !== "string") c.contaPadraoId = "";
  if (typeof c.importarExistentes !== "boolean") c.importarExistentes = false;
  if (!Array.isArray(c.baselineIds)) c.baselineIds = [];
  if (!Array.isArray(c.baselineFinancasIds)) c.baselineFinancasIds = [];
  return c;
}
const arredViagem = v => Math.round((Number(v) || 0) * 100) / 100;
// v96: cada pessoa tem sua carteira na viagem, mas aqui as visões são
// individuais. Carteira mapeada para "nao-sincronizar" não entra, não
// atualiza e não apaga nada aqui — só sincroniza a carteira do dono da
// integração, até habilitarem a conta da outra pessoa nas finanças.
const NAO_SINCRONIZAR_VIAGEM = "nao-sincronizar";
const normalizarNomeViagem = nome => String(nome || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function carteiraDoDonoViagem(carteira, carteiras, nomeDono) {
  if (!carteira) return false;
  if (!Array.isArray(carteiras) || carteiras.length <= 1) return true;
  const dono = normalizarNomeViagem(nomeDono).split(/\s+/)[0];
  const nome = normalizarNomeViagem(carteira.nome);
  if (!dono || !nome) return false;
  return nome === dono || nome.startsWith(dono + " ") || nome.startsWith(dono + "·")
    || nome.startsWith(dono + "-") || nome.startsWith(dono + "(");
}
// Padrão: carteira que não é do dono fica "Não sincronizar". Na primeira
// vez (v96) isso vale mesmo se na v95 ela foi mapeada para uma conta daqui;
// depois, a escolha salva na tela é respeitada (habilitar passa a entrar).
function aplicarPadraoCarteirasViagem(cfg, carteiras, nomeDono) {
  const lista = Array.isArray(carteiras) ? carteiras : [];
  if (!cfg || !lista.length) return false;
  if (lista.length > 1 && !lista.some(w => carteiraDoDonoViagem(w, lista, nomeDono)))
    return false; // não deu para identificar a carteira do dono: não mexe
  let mudou = false;
  lista.forEach(w => {
    if (carteiraDoDonoViagem(w, lista, nomeDono)) return;
    if (!cfg.mapaCarteirasV96 || !Object.prototype.hasOwnProperty.call(cfg.mapaCarteiras, w.id)) {
      if (cfg.mapaCarteiras[w.id] !== NAO_SINCRONIZAR_VIAGEM) {
        cfg.mapaCarteiras[w.id] = NAO_SINCRONIZAR_VIAGEM; mudou = true;
      }
    }
  });
  if (!cfg.mapaCarteirasV96) { cfg.mapaCarteirasV96 = true; mudou = true; }
  return mudou;
}
// Conta daqui para uma carteira da viagem; "" = não sincronizar essa carteira.
function contaDaCarteiraViagem(cfg, carteiraId) {
  if (!carteiraId) return cfg.contaPadraoId;
  if (Object.prototype.hasOwnProperty.call(cfg.mapaCarteiras, carteiraId)) {
    const valor = cfg.mapaCarteiras[carteiraId];
    return valor === NAO_SINCRONIZAR_VIAGEM ? "" : valor;
  }
  return cfg.contaPadraoId;
}
function totalItemViagem(i) {
  return (i.totalFixo != null && i.totalFixo !== "") ? Number(i.totalFixo) || 0
    : (Number(i.qtd) || 0) * (Number(i.valor) || 0) * (Number(i.pax) || 1);
}
// Monta o que DEVERIA existir aqui a partir dos dados da viagem.
// viagem: { id, nome, categorias, carteiras, conversoes, despesas, semAcesso }
function lancamentosDesejadosViagem(viagem, cfg, opcoes) {
  const desejados = new Map();
  const semAcesso = new Set(viagem.semAcesso || []);
  const contaDe = id => (opcoes.contas || []).find(c => c.id === id);
  const donoDaConta = id => { const c = contaDe(id); return c ? donoNormalizado(c.dono) : opcoes.dono; };
  if (!semAcesso.has("gastos")) {
    (viagem.categorias || []).forEach(cat => (cat.itens || []).forEach(i => {
      if (!i.pago || i.secreto) return; // pendente/reservado/secreto não entra
      // Item pago em reais não guarda de quem é; se um dia guardar carteira/
      // pessoa e ela estiver em "Não sincronizar", também não entra aqui.
      const carteiraItem = i.carteira || (i.res && i.res.w) || "";
      const carteiraDaPessoa = carteiraItem ? null : (viagem.carteiras || []).find(w =>
        normalizarNomeViagem(w.nome) === normalizarNomeViagem(i.dono || i.pessoa || ""));
      if (carteiraItem && !contaDaCarteiraViagem(cfg, carteiraItem)) return;
      if (carteiraDaPessoa && !contaDaCarteiraViagem(cfg, carteiraDaPessoa.id)) return;
      const valor = arredViagem(totalItemViagem(i));
      if (!(valor > 0) || !cfg.contaPadraoId) return;
      const origem = `viagem:${viagem.id}:gasto:${i.id}`;
      desejados.set(origem, {
        origemViagemId: origem, tipo: "saida", forma: "outro", moeda: "BRL",
        descricao: String(i.nome || "Gasto da viagem"), valor, categoria: "Viagem",
        contaId: cfg.contaPadraoId, dono: donoDaConta(cfg.contaPadraoId),
        obs: "Importado do site de viagem", data: null, // sem data lá: mantém a daqui
        viagemCarteira: carteiraItem || (carteiraDaPessoa ? carteiraDaPessoa.id : "")
      });
    }));
  }
  if (!semAcesso.has("despesas")) {
    (viagem.despesas || []).forEach(d => {
      const usd = arredViagem(d.usd);
      const contaId = contaDaCarteiraViagem(cfg, d.carteira);
      if (!(usd > 0) || !contaId) return; // carteira em "Não sincronizar" não entra
      const origem = `viagem:${viagem.id}:despesa:${d.id}`;
      desejados.set(origem, {
        origemViagemId: origem, tipo: "saida", forma: "outro", moeda: "USD",
        descricao: String(d.desc || d.cat || "Despesa na viagem"), valor: usd, categoria: "Viagem",
        contaId, dono: donoDaConta(contaId), data: d.data || opcoes.hoje,
        viagemCarteira: d.carteira || "",
        obs: `Site de viagem: ${dinheiro(d.valor, d.moeda || "USD")}` +
          (Number(d.taxaUsd) ? ` · cotação p/ US$ ${d.taxaUsd}` : "") +
          (Number(d.brl) ? ` · ≈ ${dinheiro(d.brl, "BRL")}` : "")
      });
    });
  }
  if (!semAcesso.has("cambio")) {
    (viagem.conversoes || []).forEach(v => {
      if (v.base || v.origemFinancas || String(v.id || "").startsWith("fin-")) return;
      const usd = Number(v.usd) || 0, cotacao = Number(v.cotacao) || 0;
      const contaId = contaDaCarteiraViagem(cfg, v.carteira);
      if (!(usd > 0 && cotacao > 0) || !contaId) return; // idem: outra pessoa não entra
      const origem = `viagem:${viagem.id}:conversao:${v.id}`;
      desejados.set(origem, {
        origemViagemId: origem, tipo: "cambio", data: v.data || opcoes.hoje,
        descricao: "Conversão BRL → USD (site de viagem)", valor: usd,
        moedaDestino: "USD", moedaOrigem: "BRL",
        valorOrigem: arredViagem(usd * cotacao), cambio: cotacao, taxaPct: 0, taxaValor: 0,
        contaId, categoria: "Câmbio", dono: donoDaConta(contaId),
        viagemCarteira: v.carteira || "",
        pagoCartaoId: v.caixa ? "" : "viagem-fora-do-caixa",
        obs: "Importado do site de viagem"
      });
    });
  }
  return desejados;
}
// Reconcilia: cria o novo, atualiza o editado lá, remove SÓ o lançamento
// sincronizado que sumiu/desmarcou pago lá. Nada manual é tocado.
function sincronizarDadosViagem(viagem, cfg, opcoes) {
  const lista = opcoes.lancamentos;
  const padraoMudou = aplicarPadraoCarteirasViagem(cfg, viagem.carteiras, opcoes.nomeDono);
  const desejados = lancamentosDesejadosViagem(viagem, cfg, opcoes);
  const resumo = { novos: 0, atualizados: 0, removidos: 0, baseline: 0, mudou: padraoMudou };
  // Baseline por seção: se uma seção está sem acesso agora, a baseline dela
  // só é definida quando o acesso vier — senão, ao liberar, importaria tudo
  // que já estava pago lá e duplicaria o lançado à mão aqui.
  if (!Array.isArray(cfg.baselineTiposDefinidos))
    cfg.baselineTiposDefinidos = cfg.baselineDefinida ? ["gastos", "despesas", "cambio"] : [];
  const semAcessoBaseline = new Set(viagem.semAcesso || []);
  ["gastos", "despesas", "cambio"].forEach(tipo => {
    if (cfg.baselineTiposDefinidos.includes(tipo) || semAcessoBaseline.has(tipo)) return;
    cfg.baselineTiposDefinidos.push(tipo);
    if (tipo === "cambio")
      cfg.baselineFinancasIds = lista.filter(l => l.tipo === "cambio").map(l => l.id);
    if (!cfg.importarExistentes) {
      const seg = tipo === "gastos" ? ":gasto:" : tipo === "despesas" ? ":despesa:" : ":conversao:";
      [...desejados.keys()].filter(o => o.includes(seg)).forEach(o => {
        if (!cfg.baselineIds.includes(o)) cfg.baselineIds.push(o);
      });
    }
    resumo.mudou = true;
  });
  cfg.baselineDefinida = cfg.baselineTiposDefinidos.length >= 3;
  const baseline = new Set(cfg.baselineIds);
  const existentes = new Map(lista.filter(l => l.origemViagemId).map(l => [l.origemViagemId, l]));
  desejados.forEach((novo, origem) => {
    if (baseline.has(origem) && !existentes.has(origem)) { resumo.baseline++; return; }
    const atual = existentes.get(origem);
    if (!atual) {
      lista.push({ id: "sync-" + origem.replace(/[^a-zA-Z0-9]+/g, "-"),
        criadoEm: opcoes.agora || Date.now(), ...novo, data: novo.data || opcoes.hoje });
      resumo.novos++; resumo.mudou = true;
      return;
    }
    const campos = { ...novo, data: novo.data || atual.data || opcoes.hoje };
    const igual = Object.keys(campos).every(k => JSON.stringify(atual[k] ?? "") === JSON.stringify(campos[k] ?? ""));
    if (!igual) { Object.assign(atual, campos); resumo.atualizados++; resumo.mudou = true; }
  });
  const semAcesso = new Set(viagem.semAcesso || []);
  const tipoAcesso = origem => origem.includes(":gasto:") ? "gastos" : origem.includes(":despesa:") ? "despesas" : "cambio";
  for (let i = lista.length - 1; i >= 0; i--) {
    const l = lista[i];
    if (!l.origemViagemId || !l.origemViagemId.startsWith(`viagem:${viagem.id}:`)) continue;
    if (desejados.has(l.origemViagemId)) continue;
    if (l.viagemCarteira && cfg.mapaCarteiras[l.viagemCarteira] === NAO_SINCRONIZAR_VIAGEM) continue;
    if (semAcesso.has(tipoAcesso(l.origemViagemId))) continue; // sem acesso lá: não apaga aqui
    lista.splice(i, 1); resumo.removidos++; resumo.mudou = true;
  }
  return resumo;
}
// Conversão feita AQUI (conta mapeada, em dólar) que ainda não foi pra viagem.
function conversoesParaViagem(lista, cfg, viagem) {
  const carteiraDaConta = contaId => Object.keys(cfg.mapaCarteiras).find(w => cfg.mapaCarteiras[w] === contaId);
  const jaLa = new Set((viagem.conversoes || []).flatMap(v => [v.id, v.origemFinancas].filter(Boolean)));
  return lista.filter(l => l.tipo === "cambio" && !l.origemViagemId
      && (l.moedaDestino || "USD") === "USD" && Number(l.valor) > 0
      && carteiraDaConta(l.contaId)
      && !(cfg.baselineFinancasIds || []).includes(l.id)
      && !jaLa.has(l.id) && !jaLa.has("fin-" + l.id))
    .map(l => ({ lancamento: l, conversao: {
      id: "fin-" + l.id, data: l.data || hoje(), usd: Number(l.valor),
      cotacao: Number(l.valorOrigem) > 0 ? Number(l.valorOrigem) / Number(l.valor) : Number(l.cambio) || 0,
      caixa: !l.pagoCartaoId, carteira: carteiraDaConta(l.contaId), base: false,
      origemFinancas: l.id
    } })).filter(x => x.conversao.cotacao > 0);
}

let viagemSincronizando = false;
let viagemSyncPendente = false;
let viagemSyncInicialFeita = false;
function statusViagem(txt) { const el = $("viagem-status"); if (el) el.textContent = txt; }
async function sincronizarViagemAutomatico(manual) {
  const cfg = configIntegracaoViagem();
  if (!cfg.viagemId || (!cfg.ativo && !manual)) return;
  if (!podeEditar() || !window.fb || typeof window.fb.lerViagem !== "function") return;
  if (!window.fb.viagem || window.fb.viagem.estado !== "conectado") {
    if (manual) statusViagem("Conecte o site de viagem primeiro (botão acima, mesma conta Google).");
    return;
  }
  if (viagemSincronizando) { viagemSyncPendente = true; return; }
  viagemSincronizando = true;
  try {
    statusViagem("Sincronizando com o site de viagem…");
    const viagem = await window.fb.lerViagem(cfg.viagemId);
    if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
    const resumo = sincronizarDadosViagem(viagem, cfg,
      { lancamentos: dados().lancamentos, contas: dados().contas, hoje: hoje(), dono: meuEmail(),
        nomeDono: (window.fb.usuario && window.fb.usuario.displayName) || nomeDaPessoa(meuEmail()) });
    if (resumo.mudou) window.fb.salvarDados(); // grava antes de enviar: erro no envio não perde a importação
    let enviadas = 0, erroEnvio = "";
    if (typeof window.fb.gravarConversaoViagem === "function") {
      for (const item of conversoesParaViagem(dados().lancamentos, cfg, viagem)) {
        try {
          await window.fb.gravarConversaoViagem(cfg.viagemId, item.conversao);
          item.lancamento.viagemConversaoId = item.conversao.id;
          enviadas++; resumo.mudou = true;
        } catch (e) { erroEnvio = (e && (e.code || e.message)) || String(e); }
      }
    }
    cfg.ultimaSync = hoje();
    cfg.ultimoResumo = `Última sincronização ${dataBR(cfg.ultimaSync)}: ${resumo.novos} novo(s), ` +
      `${resumo.atualizados} atualizado(s), ${resumo.removidos} removido(s)` +
      (enviadas ? `, ${enviadas} conversão(ões) enviada(s) pra viagem` : "") +
      (resumo.baseline ? ` · ${resumo.baseline} já existente(s) na viagem não importado(s) (baseline)` : "") +
      (erroEnvio ? ` · conversão não enviada pra viagem (${erroEnvio})` : "") + ".";
    if (resumo.mudou) window.fb.salvarDados();
    statusViagem("Conectado ao site de viagem ✓");
    const elResumo = $("viagem-resumo"); if (elResumo) elResumo.textContent = cfg.ultimoResumo;
    if (resumo.mudou) redesenhar();
  } catch (e) {
    const codigo = (e && (e.code || e.message)) || e;
    statusViagem("Não consegui sincronizar com a viagem (" + codigo + ")." +
      (String(codigo).includes("permission") ? " Confira se você entrou com a mesma conta Google do site de viagem." : ""));
  } finally {
    viagemSincronizando = false;
    if (viagemSyncPendente) { viagemSyncPendente = false; sincronizarViagemAutomatico(manual); }
  }
}
function tentarSyncViagemInicial() {
  const cfg = configIntegracaoViagem();
  if (viagemSyncInicialFeita || !cfg.ativo || !cfg.viagemId) return;
  if (!window.fb.viagem || window.fb.viagem.estado !== "conectado") return;
  viagemSyncInicialFeita = true;
  sincronizarViagemAutomatico(false);
}
document.addEventListener("fb-viagem", () => { renderIntegracaoViagem(); tentarSyncViagemInicial(); });
document.addEventListener("fb-viagem-mudou", () => { if (configIntegracaoViagem().ativo) sincronizarViagemAutomatico(false); });

let viagemRenderAssinatura = "";
function contaSugeridaViagem(carteira, carteiras) {
  const cfg = configIntegracaoViagem();
  if (Object.prototype.hasOwnProperty.call(cfg.mapaCarteiras, carteira.id)) {
    const valor = cfg.mapaCarteiras[carteira.id];
    return valor === NAO_SINCRONIZAR_VIAGEM || contaPorId(valor) ? valor : NAO_SINCRONIZAR_VIAGEM;
  }
  // Sem escolha salva: só a carteira do dono sugere conta; a de outra
  // pessoa já nasce em "Não sincronizar".
  if (!carteiraDoDonoViagem(carteira, carteiras, nomeDaPessoa(meuEmail())))
    return NAO_SINCRONIZAR_VIAGEM;
  const comUsd = dados().contas.find(c => moedasDaConta(c).includes("USD"));
  return comUsd ? comUsd.id : (dados().contas[0] || {}).id || NAO_SINCRONIZAR_VIAGEM;
}
function renderIntegracaoViagem() {
  const card = $("card-integracao-viagem"); if (!card) return;
  const cfg = configIntegracaoViagem();
  const fbv = (window.fb && window.fb.viagem) || { estado: "desconectado", viagens: [] };
  const viagens = fbv.viagens || [];
  const viagemPadrao = viagens.find(v => v.id === cfg.viagemId) || viagens[0];
  if (viagemPadrao) aplicarPadraoCarteirasViagem(cfg, viagemPadrao.carteiras, nomeDaPessoa(meuEmail()));
  const assinatura = JSON.stringify([fbv.estado, viagens.map(v => [v.id, (v.carteiras || []).map(w => w.id + w.nome)]),
    dados().contas.map(c => c.id + c.nome), cfg.viagemId, cfg.contaPadraoId, cfg.mapaCarteiras, cfg.ativo, cfg.importarExistentes]);
  const podeMexer = podeEditarSecao("dados");
  if ($("viagem-conectar")) $("viagem-conectar").disabled = !podeMexer || fbv.estado === "conectado";
  if ($("viagem-sincronizar")) $("viagem-sincronizar").disabled = !podeMexer || fbv.estado !== "conectado";
  if ($("viagem-salvar")) $("viagem-salvar").disabled = !podeMexer;
  statusViagem(fbv.estado === "conectado"
    ? `Conectado ao site de viagem ✓ (${(fbv.usuario && fbv.usuario.email) || ""})`
    : fbv.estado === "erro" ? "Erro ao conectar na viagem: " + (fbv.erro || "")
    : "Ainda não conectado: toque em “Conectar site de viagem” e escolha a mesma conta Google.");
  if ($("viagem-resumo") && cfg.ultimoResumo) $("viagem-resumo").textContent = cfg.ultimoResumo;
  if (assinatura === viagemRenderAssinatura) return; // não apaga o que a pessoa está mexendo
  viagemRenderAssinatura = assinatura;
  const selViagem = $("viagem-select");
  selViagem.innerHTML = viagens.length
    ? viagens.map(v => `<option value="${esc(v.id)}">${esc(v.nome || "Viagem")}</option>`).join("")
    : `<option value="">Conecte para listar suas viagens</option>`;
  selViagem.value = viagens.some(v => v.id === cfg.viagemId) ? cfg.viagemId : (viagens[0] || {}).id || "";
  const contasBrl = dados().contas.filter(c => !contaVale(c) && moedasDaConta(c).includes("BRL"));
  const selPadrao = $("viagem-conta-padrao");
  selPadrao.innerHTML = contasBrl.map(c => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join("");
  selPadrao.value = contasBrl.some(c => c.id === cfg.contaPadraoId) ? cfg.contaPadraoId
    : ((contasBrl.find(c => !contaReservada(c)) || contasBrl[0] || {}).id || "");
  const viagemSel = viagens.find(v => v.id === selViagem.value);
  const carteiras = (viagemSel && viagemSel.carteiras) || [];
  $("viagem-mapa").innerHTML = carteiras.length
    ? `<div class="grade-viagem">` + carteiras.map(w =>
        `<label class="campo-lista"><span>Carteira “${esc(w.nome)}” da viagem cai em</span>` +
        `<select data-viagem-carteira="${esc(w.id)}">` +
        `<option value="${NAO_SINCRONIZAR_VIAGEM}"${contaSugeridaViagem(w, carteiras) === NAO_SINCRONIZAR_VIAGEM ? " selected" : ""}>Não sincronizar</option>` +
        dados().contas.filter(c => !contaVale(c)).map(c =>
          `<option value="${esc(c.id)}"${c.id === contaSugeridaViagem(w, carteiras) ? " selected" : ""}>${esc(c.nome)} (${esc(moedasDaConta(c).join("/"))})</option>`).join("") +
        `</select></label>`).join("") + `</div>`
    : (fbv.estado === "conectado" ? `<p class="vazio">Nenhuma carteira em dólar encontrada nessa viagem.</p>` : "");
  $("viagem-ativo").checked = !!cfg.ativo;
  $("viagem-importar-existentes").checked = !!cfg.importarExistentes;
  selViagem.onchange = () => { viagemRenderAssinatura = ""; cfg.viagemId = selViagem.value; renderIntegracaoViagem(); };
  $("viagem-conectar").onclick = async () => {
    try { await window.fb.conectarViagem(); }
    catch (e) { statusViagem("Não consegui conectar (" + ((e && (e.code || e.message)) || e) + ")."); }
  };
  $("viagem-salvar").onclick = () => { if (salvarConfigViagemUI()) sincronizarViagemAutomatico(true); };
  $("viagem-sincronizar").onclick = () => { if (salvarConfigViagemUI()) sincronizarViagemAutomatico(true); };
  if (fbv.estado === "conectado" && cfg.viagemId && typeof window.fb.observarViagem === "function")
    window.fb.observarViagem(cfg.viagemId);
}
function salvarConfigViagemUI() {
  const cfg = configIntegracaoViagem();
  const viagemId = $("viagem-select").value || cfg.viagemId;
  if (!viagemId) { statusViagem("Conecte e escolha a viagem primeiro."); return null; }
  const importar = !!$("viagem-importar-existentes").checked;
  if (importar && !cfg.importarExistentes) { // ligou agora: refaz a baseline importando tudo
    cfg.baselineDefinida = false; cfg.baselineTiposDefinidos = []; cfg.baselineIds = []; cfg.baselineFinancasIds = [];
  }
  cfg.viagemId = viagemId;
  cfg.contaPadraoId = $("viagem-conta-padrao").value || cfg.contaPadraoId;
  document.querySelectorAll("[data-viagem-carteira]").forEach(sel => {
    cfg.mapaCarteiras[sel.dataset.viagemCarteira] = sel.value;
  });
  cfg.mapaCarteirasV96 = true; // escolha da tela vale daqui em diante
  cfg.ativo = !!$("viagem-ativo").checked;
  cfg.importarExistentes = importar;
  window.fb.salvarDados();
  viagemRenderAssinatura = "";
  renderIntegracaoViagem();
  return cfg;
}

// ---- Backup ----
$("exportar").onclick = () => {
  const blob = new Blob([JSON.stringify({
    exportadoEm: new Date().toISOString(),
    contas: dados().contas, cartoes: dados().cartoes, lancamentos: lancamentos(), compromissos: compromissos(),
    transporte: dados().transporte || { saldoInicial: 0 }, perfis: dados().perfis || {},
    painel: dados().painel || {}, casa: dados().casa || [], integracaoViagem: configIntegracaoViagem(), listasCompras: listaComprasDados().listas, produtosAprendidos: listaComprasDados().produtosAprendidos, notasAvulsas: listaComprasDados().notasAvulsas
  }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "gestao-financeira-backup-" + hoje() + ".json";
  a.click();
  URL.revokeObjectURL(a.href);
};

// ---- Estado geral ----
function redesenhar() {
  const saud = $("saudacao");
  if (saud) { const h = new Date().getHours();
    saud.textContent = (h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite") + ", " + nomeDaPessoa(meuEmail()); }
  preencherDonos(); painel(); listaContas(); listaLancamentos(); listaCartoes();
  listaCompromissos(); listaTransporte(); listaMembros(); renderListaCompras(); if (abaListaAtual === "nota") renderNotaAvulsa(); renderIntegracaoViagem();
  aplicarPermissoes(); // por último: trata aba ativa e botões dinâmicos das listas
}
document.addEventListener("fb-estado", () => {
  const e = window.fb.estado;
  $("carregando").hidden = e !== "iniciando" && e !== "carregando";
  $("carregando").textContent = e === "erro"
    ? "Não foi possível carregar (" + window.fb.erro + "). Confira se as regras do Firestore já foram publicadas."
    : e === "iniciando" ? "Verificando login…" : "Carregando…";
  if (e === "erro") $("carregando").hidden = false;
  $("sem-login").hidden = e !== "sem-login";
  $("app").hidden = e !== "ok";
  if (e === "ok") { redesenhar(); tentarSyncViagemInicial(); }
});

// ---- Conversao de moeda (ex.: real -> dolar na Nomad) ----
function totalCambio() {
  const valor = Number($("dcb-valor").value) || 0;
  const cambio = Number($("dcb-cambio").value) || 0;
  const taxaPct = Number($("dcb-taxa").value) || 0;
  const bruto = valor * cambio;
  const taxaValor = bruto * taxaPct / 100;
  return { valor, cambio, taxaPct, bruto, taxaValor, total: bruto + taxaValor };
}
function atualizarTotalCambio() {
  const c = totalCambio();
  const moeda = $("dcb-moeda").value || "USD";
  $("dcb-total").textContent = c.valor > 0 && c.cambio > 0
    ? `Entra ${dinheiro(c.valor, moeda)} e sai do saldo em real: ${dinheiro(c.bruto, "BRL")} + taxa de ${dinheiro(c.taxaValor, "BRL")} = ${dinheiro(c.total, "BRL")}.`
    : "";
}
function abrirCambio() {
  const contas = dados().contas.filter(c => moedasDaConta(c).length > 1);
  $("dcb-conta").innerHTML = contas.map(c => `<option value="${esc(c.id)}">${esc(c.nome)} (${esc(moedasDaConta(c).join("/"))})</option>`).join("");
  const preencherMoedas = () => {
    const conta = contaPorId($("dcb-conta").value);
    const moedas = conta ? moedasDaConta(conta).filter(m => m !== "BRL") : [];
    $("dcb-moeda").innerHTML = moedas.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join("");
    atualizarTotalCambio();
  };
  $("dcb-conta").onchange = preencherMoedas;
  $("dcb-data").value = hoje();
  preencherMoedas();
  $("dlg-cambio").showModal();
}
$("novo-cambio").onclick = () => { abrirCambio(); $("dcb-cartao").innerHTML = dados().cartoes.map(k => `<option value="${esc(k.id)}">${esc(k.nome)}</option>`).join(""); $("dcb-pagar").value = "saldo"; $("dcb-cartao-box").hidden = true; };
$("dcb-pagar").onchange = () => { $("dcb-cartao-box").hidden = $("dcb-pagar").value !== "cartao"; };
$("dcb-cancelar").onclick = () => $("dlg-cambio").close();
["dcb-valor", "dcb-cambio", "dcb-taxa", "dcb-moeda"].forEach(id => { $(id).oninput = atualizarTotalCambio; $(id).onchange = atualizarTotalCambio; });
$("dcb-salvar").onclick = () => {
  const conta = contaPorId($("dcb-conta").value);
  const c = totalCambio();
  if (!conta) { alert("Cadastre uma conta multi-moedas primeiro (ex.: Nomad com real e dólar)."); return; }
  if (!(c.valor > 0) || !(c.cambio > 0)) { alert("Informe o valor que entra e o câmbio do momento."); return; }
  if (!Array.isArray(dados().lancamentos)) dados().lancamentos = [];
  dados().lancamentos.push({
    id: uid(), tipo: "cambio", data: $("dcb-data").value || hoje(),
    descricao: `Conversão BRL → ${$("dcb-moeda").value} (${conta.nome})`,
    valor: c.valor, moedaDestino: $("dcb-moeda").value,
    moedaOrigem: "BRL", valorOrigem: Math.round(c.total * 100) / 100,
    cambio: c.cambio, taxaPct: c.taxaPct, taxaValor: Math.round(c.taxaValor * 100) / 100,
    contaId: conta.id, categoria: "Câmbio", dono: donoNormalizado(conta.dono),
    pagoCartaoId: $("dcb-pagar").value === "cartao" ? $("dcb-cartao").value : ""
  });
  if ($("dcb-pagar").value === "cartao") {
    const cartao = cartaoPorId($("dcb-cartao").value);
    const parcelas = Math.max(1, Number($("dcb-parcelas").value) || 1);
    const total = Math.round(c.total * 100) / 100;
    dados().lancamentos.push({
      id: uid(), tipo: "saida", forma: "credito", data: $("dcb-data").value || hoje(),
      descricao: `Compra de ${$("dcb-moeda").value} (${conta.nome})`, categoria: "Viagem",
      valor: total, parcelas, valorParcela: Math.round(total / parcelas * 100) / 100,
      cartaoId: cartao ? cartao.id : "", contaId: cartao ? cartao.contaId : "",
      faturaInicio: cartao ? faturaDaCompra(cartao, $("dcb-data").value || hoje()) : "",
      dono: donoNormalizado(conta.dono), criadoEm: Date.now()
    });
  }
  window.fb.salvarDados();
  $("dlg-cambio").close();
  redesenhar();
  if (configIntegracaoViagem().ativo) sincronizarViagemAutomatico(false);
};

$("dpr-fechar").onclick = fecharDetalhePainel;
$("dpr-fechar-x").onclick = fecharDetalhePainel;
$("dlg-previsto").addEventListener("close", () => { pilhaDetalhePainel = []; detalhePainelAtual = null; });
// Clicar fora (no fundo escuro) fecha o detalhamento
$("dlg-previsto").addEventListener("click", e => {
  const r = $("dlg-previsto").getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fecharDetalhePainel();
});

// ---- Organizar quadrantes do painel (arrastar + ocultar, salvo no Firebase) ----
let organizandoPainel = false;
function idCard(rotulo) {
  const r0 = rotulo.toLowerCase();
  // Cards cujo rotulo muda (periodo, falta x folga) precisam de id fixo,
  // senao perdem posicao e o oculto quando o texto troca.
  if (r0.startsWith("entrou")) return "entrou-periodo";
  if (r0.startsWith("saiu das contas") || r0.startsWith("gastos do mês") || r0.startsWith("gastos do mes")) return "saiu-periodo";
  if (r0.startsWith("compras no crédito") || r0.startsWith("compras no credito")) return "credito-periodo";
  if (r0.startsWith("contas previstas")) return "contas-previstas";
  if (r0.startsWith("dívidas") || r0.startsWith("dividas")) return "dividas-acordos";
  if (r0.startsWith("falta completar") || r0.startsWith("folga")) return "falta-folga-mes-que-vem";
  return rotulo.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/em [a-z]{3}\/\d{4}/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
}
// Migracao v97: "Compras no credito" (credito-periodo) e "Faturas
// Credito" (faturas-credito-r) viraram um quadrante so. Quem tinha os
// dois salvos fica com um, na posicao/nivel do primeiro deles, e so
// oculto se os dois estavam ocultos.
const QUADRANTES_REMOVIDOS = ["contas", "cartoes"]; // v98: sem serventia, fora do painel
function migrarPainelCredito(cfg) {
  const ordem = [...((cfg || {}).ordem || [])].filter(id => !QUADRANTES_REMOVIDOS.includes(id));
  const ocultos = [...((cfg || {}).ocultos || [])].filter(id => !QUADRANTES_REMOVIDOS.includes(id));
  const niveisCfg = { ...((cfg || {}).niveis || {}) };
  QUADRANTES_REMOVIDOS.forEach(id => delete niveisCfg[id]);
  const idxCred = ordem.indexOf("credito-periodo"), idxFat = ordem.indexOf("faturas-credito-r");
  if (idxCred >= 0) {
    const pos = idxFat >= 0 ? Math.min(idxCred, idxFat) : idxCred;
    const semDois = ordem.filter(id => id !== "credito-periodo" && id !== "faturas-credito-r");
    semDois.splice(Math.min(pos, semDois.length), 0, "faturas-credito-r");
    ordem.length = 0; ordem.push(...semDois);
    if (niveisCfg["credito-periodo"] && (idxFat < 0 || idxCred < idxFat || !niveisCfg["faturas-credito-r"]))
      niveisCfg["faturas-credito-r"] = niveisCfg["credito-periodo"];
  }
  delete niveisCfg["credito-periodo"];
  const ocultoUnificado = ocultos.includes("credito-periodo") && ocultos.includes("faturas-credito-r");
  const ocultosNovos = ocultos.filter(id => id !== "credito-periodo" && id !== "faturas-credito-r");
  if (ocultoUnificado) ocultosNovos.push("faturas-credito-r");
  return { ordem, ocultos: ocultosNovos, niveisCfg };
}
function aplicarOrdemPainel() {
  const caixa = $("resumo-cards");
  if (!caixa.children) return;
  const vistos = new Set();
  const cards = [...caixa.children].filter(c => { const r = c.querySelector(".rotulo"); const id = idCard(r ? r.textContent : ""); if (vistos.has(id)) { c.remove(); return false; } vistos.add(id); return true; });
  cards.forEach(c => {
    const r = c.querySelector(".rotulo");
    c.dataset.card = idCard(r ? r.textContent : "card");
  });
  const cfg = dados().painel || {};
  const { ordem, ocultos, niveisCfg } = migrarPainelCredito(cfg);
  const niveis = { "sobrou-pra-gastar-r": "Entradas", "entrou-periodo": "Entradas", "saiu-periodo": "Entradas", "saldo-sodexo-r": "Entradas", "saldo-urbs-r": "Entradas", "cartoes-de-credito-r": "Saídas", "faturas-credito-r": "Saídas", "contas-previstas": "Compromissos", "falta-folga-mes-que-vem": "Compromissos", "boletos-r": "Compromissos", "contas-do-mes-r": "Compromissos", "assinaturas-por-mes-r": "Compromissos", "planejamento-r": "Compromissos" };
  const nivelDe = c => ({ Saldos: "Entradas", "Débitos": "Saídas" }[niveisCfg[c.dataset.card]] || niveisCfg[c.dataset.card]) || niveis[c.dataset.card] || (c.dataset.card.startsWith("reservado") || c.dataset.card.startsWith("disponivel") ? "Entradas" : "Compromissos");
  const ordemNivel = { Saldos: 0, "Saídas": 1, Compromissos: 2 };
  cards.sort((a, b) => ordemNivel[nivelDe(a)] - ordemNivel[nivelDe(b)] || ((ordem.indexOf(a.dataset.card) < 0 ? 999 : ordem.indexOf(a.dataset.card)) - (ordem.indexOf(b.dataset.card) < 0 ? 999 : ordem.indexOf(b.dataset.card))));
  let nivelAtual = "";
  cards.forEach(c => {
    const n = nivelDe(c);
    if (n !== nivelAtual) { nivelAtual = n; const h = document.createElement("h3"); h.className = "nivel-painel"; h.textContent = n; caixa.appendChild(h); }
    c.classList.add("nivel-" + n.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
    caixa.appendChild(c);
  });
  cards.forEach(c => {
    const oculto = ocultos.includes(c.dataset.card);
    c.classList.toggle("oculto-card", oculto);
    c.hidden = oculto && !organizandoPainel;
    if (organizandoPainel && !c.querySelector(".olho")) {
      const b = document.createElement("button");
      b.className = "olho"; b.textContent = oculto ? "🙈" : "👁";
      b.title = oculto ? "Mostrar quadrante" : "Ocultar quadrante";
      b.onclick = ev => { ev.stopPropagation(); alternarOcultoCard(c.dataset.card); };
      c.appendChild(b);
      [["◀", -1], ["▶", 1]].forEach(([txt, dir]) => {
        const m = document.createElement("button");
        m.className = "mover " + (dir < 0 ? "mover-esq" : "mover-dir");
        m.textContent = txt; m.title = dir < 0 ? "Mover pra trás" : "Mover pra frente";
        m.onclick = ev => {
          ev.stopPropagation();
          let irmao = dir < 0 ? c.previousElementSibling : c.nextElementSibling;
          while (irmao && irmao.classList && irmao.classList.contains("nivel-painel")) irmao = dir < 0 ? irmao.previousElementSibling : irmao.nextElementSibling;
          if (!irmao) return;
          if (dir < 0) caixa.insertBefore(c, irmao); else caixa.insertBefore(c, irmao.nextElementSibling);
          salvarOrdemPainel(); painel();
        };
        c.appendChild(m);
      });
    }
    c.draggable = organizandoPainel;
    c.ondragstart = ev => ev.dataTransfer.setData("text/plain", c.dataset.card);
    c.ondragover = ev => { if (organizandoPainel) ev.preventDefault(); };
    c.ondrop = ev => {
      ev.preventDefault();
      const origem = caixa.querySelector(`[data-card="${ev.dataTransfer.getData("text/plain")}"]`);
      if (origem && origem !== c) { caixa.insertBefore(origem, c); salvarOrdemPainel(); }
    };
  });
}
function salvarOrdemPainel() {
  if (!$("resumo-cards").children) return;
  dados().painel = dados().painel || {};
  const filhos = [...$("resumo-cards").children];
  dados().painel.niveis = dados().painel.niveis || {};
  let nivelPos = "Entradas";
  filhos.forEach(c => { if (c.classList && c.classList.contains("nivel-painel")) nivelPos = c.textContent; else if (c.dataset.card) dados().painel.niveis[c.dataset.card] = nivelPos; });
  const atuais = filhos.filter(c => c.dataset.card).map(c => c.dataset.card);
  // v97/v98: quadrantes removidos nao voltam como fantasma ao salvar
  delete dados().painel.niveis["credito-periodo"];
  QUADRANTES_REMOVIDOS.forEach(id => delete dados().painel.niveis[id]);
  if (Array.isArray(dados().painel.ocultos)) {
    dados().painel.ocultos = dados().painel.ocultos.filter(id => !QUADRANTES_REMOVIDOS.includes(id));
    if (!(dados().painel.ocultos.includes("credito-periodo") && dados().painel.ocultos.includes("faturas-credito-r")))
      dados().painel.ocultos = dados().painel.ocultos.filter(id => id !== "credito-periodo");
  }
  const antiga = (dados().painel.ordem || []).filter(id => id !== "credito-periodo" && !QUADRANTES_REMOVIDOS.includes(id));
  // Card condicional ausente agora (reservado, investimento...) nao perde o lugar
  antiga.forEach((id, i) => { if (!atuais.includes(id)) atuais.splice(Math.min(i, atuais.length), 0, id); });
  dados().painel.ordem = atuais;
  window.fb.salvarDados();
}
function alternarOcultoCard(id) {
  dados().painel = dados().painel || {};
  const ocultos = new Set(dados().painel.ocultos || []);
  ocultos.has(id) ? ocultos.delete(id) : ocultos.add(id);
  dados().painel.ocultos = [...ocultos];
  window.fb.salvarDados();
  painel();
}
$("organizar-painel").onclick = () => {
  organizandoPainel = !organizandoPainel;
  document.body.classList.toggle("organizando", organizandoPainel);
  $("organizar-painel").textContent = organizandoPainel ? "Concluir organização" : "Organizar quadrantes";
  $("organizar-ajuda").hidden = !organizandoPainel;
  if (!organizandoPainel) salvarOrdemPainel();
  painel();
};

function abrirEstorno(id) {
  const l = lancamentos().find(x => x.id === id);
  if (!l) return;
  abrirLancamento(null, "entrada");
  $("dl-titulo").textContent = "Estorno de cartão";
  $("dl-descricao").value = "Estorno " + l.descricao;
  $("dl-valor").value = l.valor;
  $("dl-eh-estorno").checked = true;
  ajustarFormularioLanc();
  $("dl-estorno-cartao").value = l.cartaoId || "";
  $("dl-estorno-fatura").value = parcelasDoLancamento(l)[0]?.mes || somarMes(mesAtual(), 1);
  $("dl-obs").value = "Estorno total ou parcial: ajuste o valor se for parcial";
}

// v115: olhinho, lua e botao + flutuante
if ($("btn-olhinho")) $("btn-olhinho").onclick = alternarOlhinho;
if ($("btn-tema")) $("btn-tema").onclick = alternarTema;
if ($("fab-novo")) $("fab-novo").onclick = () => abrirLancamento(null, "saida");
aplicarOlhinhoTema();
