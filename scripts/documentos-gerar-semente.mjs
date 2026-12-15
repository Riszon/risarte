// MÓDULO DOCUMENTOS — gera o cadastro inicial dos TIPOS a partir do Anexo A
// de `docs/documentos/DOCUMENTOS-PLANO.md` (fonte única; decisão D1 da DOC1).
//
//   node scripts/documentos-gerar-semente.mjs > /tmp/semente.sql
//
// O resultado foi colado na migração 5001 (seção "Cadastro inicial"). Ele NÃO
// roda sozinho em lugar nenhum: serve para quem quiser conferir de onde veio
// cada linha. Ao mudar o Anexo A depois da 5001, os ajustes vão PELA TELA
// (Documentos → Tipos), não por este script.
//
// Fica de fora, de propósito:
//   * rotinas (DOC8): linhas que começam por "Rotina:";
//   * documentos de paciente (DOC7, índice): "De quem" = paciente.
//
// Falha alto quando lê menos do que deveria (§0d do CLAUDE.md).
import fs from "node:fs";

const md = fs
  .readFileSync(new URL("../docs/documentos/DOCUMENTOS-PLANO.md", import.meta.url), "utf8")
  .replace(/\r\n/g, "\n");
const inicio = md.indexOf("## Anexo A");
if (inicio < 0) throw new Error("Anexo A não encontrado no plano");
const anexo = md.slice(inicio, md.indexOf("## Fontes da pesquisa"));

const limpar = (t) => t.replace(/\*\*/g, "").replace(/\*([^*]+)\*/g, "$1").replace(/`/g, "").trim();
const celulas = (linha) => linha.split("|").slice(1, -1).map(limpar);

const CATEGORIA_DO_GRUPO = {
  A1: "societario", A2: "sanitario", A3: "radiologia", A4: "cro",
  A5: "bombeiros", A6: "pessoas", A7: "lgpd", A8: "franquia", A9: "outros",
};
const PREFIXO = {
  societario: "SOC", sanitario: "SAN", radiologia: "RAD", cro: "CRO",
  bombeiros: "BOM", pessoas: "PES", lgpd: "LGP", franquia: "FRA", contratos: "CON",
};

const linhas = [];
let grupo = null;
for (const linha of anexo.split("\n")) {
  const h = linha.match(/^### (A\d+)\. /);
  if (h) { grupo = CATEGORIA_DO_GRUPO[h[1]] ?? null; continue; }
  if (!grupo || !linha.startsWith("|")) continue;
  const c = celulas(linha);
  if (c.length !== 6 || c[0] === "Documento" || /^-+$/.test(c[0])) continue;
  linhas.push({ grupo, nome: c[0], dequem: c[1], validade: c[2], base: c[3], peso: c[4], certeza: c[5] });
}
if (linhas.length < 80) throw new Error(`Só ${linhas.length} linhas lidas do Anexo A — régua não confiável`);

// "Outros" (A9) se espalha pelas categorias de verdade.
function categoria(l) {
  if (l.grupo !== "outros") return l.grupo;
  if (/laborat|terceirizad/i.test(l.nome)) return "contratos";
  if (/amálgama|ambiental/i.test(l.nome)) return "sanitario";
  if (/seguro/i.test(l.nome)) return "franquia";
  return "societario";
}

function dono(t) {
  const d = t.toLowerCase();
  if (d.includes("paciente")) return "paciente";
  if (d.startsWith("u, r") || d.startsWith("r, u")) return "estabelecimento";
  if (d.startsWith("r →") || d === "r") return "franqueadora";
  if (d.startsWith("u")) return "unidade";
  if (d.startsWith("p, u")) return "unidade";
  if (d.startsWith("p")) return "profissional";
  if (d.startsWith("t")) return "trabalhador";
  if (d.startsWith("e")) return "equipamento";
  if (d.startsWith("f")) return "franqueado";
  throw new Error(`"De quem" desconhecido: ${t}`);
}

function familia(nome) {
  if (/^contrato social/i.test(nome)) return "comprovante";
  if (/^(contrato|pré-contrato|termo de|anexo de proteção|convênio|locação)/i.test(nome)) return "contrato";
  return "comprovante";
}

// Validade: [tipo, dias]. Conferida linha a linha na revisão da semente.
function validade(l) {
  const v = l.validade;
  if (/^Londrina: 2 anos/.test(v)) return ["prazo_padrao", 365]; // regra do Paraná; Londrina na regra municipal
  if (/^(Sem validade|Prazo indeterminado|Permanente|Até trocar)/i.test(v)) return ["sem_validade", null];
  // Alvará: Londrina sem prazo; no Paraná segue o licenciamento dos bombeiros.
  if (/^Alvará/.test(l.nome)) return ["opcional", null];
  // "Conforme o fabricante… não fixa qualificação anual" não é anual.
  if (/^Conforme/i.test(v)) return ["opcional", null];
  // ASO: anual para a equipe clínica (exposta), que é quase toda a unidade.
  if (/^(Periódico )?anual/i.test(v)) return ["prazo_padrao", 365];
  if (/180 dias/.test(v)) return ["informada", null];
  if (/120 dias/.test(v)) return ["informada", null];
  if (/^30 dias|\b30 dias\b/.test(v)) return ["informada", null];
  if (/1 ano \(A1\)/.test(v)) return ["informada", null];
  if (/10 anos/.test(v)) return ["informada", null];
  if (/A cada 6 meses/i.test(v)) return ["prazo_padrao", 182];
  if (/a cada 2 anos/i.test(v)) return ["prazo_padrao", 730];
  if (/4 anos/.test(v)) return ["prazo_padrao", 1461];
  if (/2 anos/.test(v)) return ["prazo_padrao", 730];
  if (/12 meses|anual/i.test(v)) return ["prazo_padrao", 365];
  return ["opcional", null];
}

function caracteristica(l) {
  const n = l.nome;
  if (/extraoral/i.test(n)) return "raio_x_extraoral";
  if (l.grupo === "radiologia" || /radiol/i.test(n)) return "raio_x";
  if (/sedação/i.test(n)) return "sedacao";
  if (/Segurança do Paciente/i.test(n)) return "dois_consultorios";
  if (/reservatório/i.test(n)) return "reservatorio_agua";
  if (/ECAD/.test(n)) return "som_ambiente";
  if (/Para-raios/i.test(n)) return "para_raios";
  if (/estági/i.test(n)) return "estagiario";
  if (/Lista de especialistas/i.test(n)) return "divulga_especialidade";
  if (/laboratório de prótese/i.test(n)) return "laboratorio_protese";
  if (l.grupo === "pessoas" && !/^Contrato com dentista/.test(n)) return "empregados_clt";
  return null;
}

function certeza(t) {
  const m = t.match(/^([TPAV])\b/);
  return m ? m[1] : null;
}

const q = (s) => (s == null ? "null" : `'${String(s).replace(/'/g, "''")}'`);

// Nomes que vinham com nota da tabela.
function nome(n) {
  return n
    .replace(" (17 itens, abaixo)", " (17 itens)")
    .replace("Certidão estadual (Paraná)", "Certidão negativa estadual");
}

const contagem = {};
const valores = [];
for (const l of linhas) {
  if (/^Rotina:/i.test(l.nome)) continue;
  const owner = dono(l.dequem);
  if (owner === "paciente") continue;
  const cat = categoria(l);
  contagem[cat] = (contagem[cat] ?? 0) + 1;
  const codigo = `${PREFIXO[cat]}-${String(contagem[cat]).padStart(2, "0")}`;
  const [tipoValidade, dias] = validade(l);
  const peso = /^[135]$/.test(l.peso) ? Number(l.peso) : 1;
  valores.push(
    `  (${q(codigo)}, ${q(nome(l.nome))}, ${q(cat)}, ${q(familia(l.nome))}, ${q(owner)}, ` +
      `${q(tipoValidade)}, ${dias ?? "null"}, ${q(l.validade)}, ${peso}, ${q(l.base)}, ` +
      `${q(certeza(l.certeza))}, ${q(caracteristica(l))})`,
  );
}
if (valores.length < 70) throw new Error(`Só ${valores.length} tipos gerados — régua não confiável`);

process.stdout.write(
  `-- ${valores.length} tipos gerados por scripts/documentos-gerar-semente.mjs\n` +
    `insert into public.doc_types (code, name, category_id, family, owner_kind, validity_kind,\n` +
    `  validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic,\n` +
    `  is_proposal)\n` +
    `select v.code, v.name, c.id, v.family, v.owner_kind, v.validity_kind, v.validity_days::integer,\n` +
    `       v.validity_note, v.criticality::smallint, v.legal_basis, v.certainty,\n` +
    `       v.requires_characteristic, true\n` +
    `  from (values\n${valores.join(",\n")}\n  ) as v(code, name, category_key, family, owner_kind, validity_kind,\n` +
    `       validity_days, validity_note, criticality, legal_basis, certainty, requires_characteristic)\n` +
    `  join public.doc_categories c on c.key = v.category_key\n` +
    `on conflict (code) do nothing;\n`,
);
