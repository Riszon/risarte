// AP225, AP226 e AP227 (relatos OC-00055, OC-00054 e OC-00053; decisões do
// dono em 16/12/2026). Chamar em outra sala, dizer quem desmarcou e o sinal do
// envio de arquivos.

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CANCEL_ORIGINS,
  conferirCancelamento,
  contarPorQuemDesmarcou,
} from "@/lib/appointments";
import { avisoDeNaoEnviados, percentualDoEnvio, textoDoAndamento } from "@/lib/envio-de-arquivos";

const ler = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const MIGRACAO = ler("supabase/migrations/0447_sala_ao_chamar_e_quem_desmarcou.sql");
const ACOES = ler("src/app/(app)/agenda/actions.ts");

function arquivosTsx(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) out.push(...arquivosTsx(p));
    else if (/\.(tsx|ts)$/.test(n) && !p.includes("__tests__")) out.push(p);
  }
  return out;
}

describe("AP227 — quem desmarcou", () => {
  it("a origem é obrigatória e só aceita paciente, clínica ou comercial", () => {
    expect(conferirCancelamento(null).ok).toBe(false);
    expect(conferirCancelamento({ origem: "" }).ok).toBe(false);
    expect(conferirCancelamento({ origem: "dentista" }).ok).toBe(false);
    const ok = conferirCancelamento({ origem: "comercial", motivo: "  remarcou  " });
    expect(ok).toEqual({ ok: true, origem: "comercial", motivo: "remarcou" });
    expect(conferirCancelamento({ origem: "paciente", motivo: "   " })).toEqual({
      ok: true,
      origem: "paciente",
      motivo: null,
    });
    expect(conferirCancelamento({ origem: "clinica", motivo: "x".repeat(501) }).ok).toBe(false);
  });

  it("o banco aceita exatamente as mesmas origens", () => {
    const m = MIGRACAO.match(/cancel_origin in \(([^)]*)\)/);
    expect(m).not.toBeNull();
    const doBanco = m![1].split(",").map((s) => s.trim().replace(/'/g, ""));
    expect(doBanco).toEqual([...CANCEL_ORIGINS]);
  });

  it("a trava do banco cobra a origem de quem cancela pela API, e roda como quem chama", () => {
    const fn = MIGRACAO.slice(
      MIGRACAO.indexOf("create or replace function public.appointments_cancel_origin_guard"),
      MIGRACAO.indexOf("drop trigger if exists appointments_cancel_origin_guard")
    );
    expect(fn).toMatch(/security invoker/);
    expect(fn).toMatch(/current_user = 'authenticated' and new\.cancel_origin is null/);
    expect(fn).toMatch(/raise exception 'CANCEL_ORIGIN_REQUIRED'/);
  });

  it("o servidor confere a origem antes de cancelar", () => {
    const fn = ACOES.slice(ACOES.indexOf("export async function updateAppointmentStatus"));
    const corpo = fn.slice(0, fn.indexOf("\nexport "));
    expect(corpo).toMatch(/if \(status === "cancelled"\) \{\s*const c = conferirCancelamento\(cancelamento\)/);
  });

  it("toda tela que cancela manda quem desmarcou", () => {
    const sem: string[] = [];
    for (const f of arquivosTsx(path.join(process.cwd(), "src"))) {
      const s = readFileSync(f, "utf8");
      for (const m of s.matchAll(/updateAppointmentStatus\(\s*[^,()]+,\s*"cancelled"\s*\)/g)) {
        sem.push(`${path.relative(process.cwd(), f)}: ${m[0]}`);
      }
    }
    expect(sem).toEqual([]);
  });

  it("o detalhe lê quem desmarcou num efeito próprio (não no que roda de novo com as sessões)", () => {
    const d = ler("src/app/(app)/agenda/appointment-info-dialog.tsx");
    const efeitos = d.split("useEffect(").slice(1).map((e) => e.slice(0, e.indexOf("\n  }, [") + 80));
    const comQuem = efeitos.filter((e) => e.includes("quemDesmarcou("));
    expect(comQuem.length).toBe(1);
    expect(comQuem[0]).not.toMatch(/\[[^\]]*\bsessions\b[^\]]*\]/);
  });

  it("conta os cancelados por quem desmarcou; sem origem é 'sem registro'", () => {
    expect(
      contarPorQuemDesmarcou([
        { cancel_origin: "paciente" },
        { cancel_origin: "paciente" },
        { cancel_origin: "comercial" },
        { cancel_origin: null },
        { cancel_origin: "outro" },
      ])
    ).toEqual({ paciente: 2, clinica: 0, comercial: 1, sem_registro: 2 });
  });
});

describe("AP225 — chamar em outra sala", () => {
  it("a sala ocupada volta com o prefixo que abre a escolha da sala", () => {
    expect(ACOES).toMatch(/const SALA_OCUPADA =\s*"ROOM_BUSY: /);
    const fn = ACOES.slice(ACOES.indexOf("export async function updateAttendance"));
    expect(fn.slice(0, fn.indexOf("\nexport "))).toMatch(
      /includes\("ROOM_BUSY"\)\) \{\s*return \{ ok: false, error: SALA_OCUPADA \}/
    );
    const painel = ler("src/app/(app)/atendimento/attendance-panel.tsx");
    expect(painel).toMatch(/startsWith\("ROOM_BUSY:"\)\) \{[\s\S]{0,200}motivo: "ocupada"/);
    expect(painel).toMatch(/Chamar em outra sala/);
  });

  it("as salas vêm do banco, com a régua de 'reservada' do gatilho (o encaixe passa)", () => {
    expect(ACOES).toMatch(/rpc\("rooms_for_call"/);
    expect(MIGRACAO).toMatch(/v_encaixe := v_appt\.type::text in \('urgency', 'emergency'\)/);
    expect(MIGRACAO).toMatch(/not v_encaixe and exists \(/);
    expect(MIGRACAO).toMatch(/revoke execute on function public\.rooms_for_call\(uuid\) from public, anon, authenticated/);
  });

  it("a janela só deixa escolher sala livre", () => {
    const janela = ler("src/app/(app)/atendimento/sala-ao-chamar.tsx");
    expect(janela).toMatch(/disabled=\{isPending \|\| !livre\}/);
  });
});

describe("AP226 — o sinal do envio de arquivos", () => {
  it("o texto do andamento", () => {
    expect(textoDoAndamento(2, 5, "foto.jpg")).toBe("Enviando 2 de 5 · foto.jpg");
    expect(textoDoAndamento(1, 1, null)).toBe("Enviando o arquivo");
    expect(textoDoAndamento(9, 3, "")).toBe("Enviando 3 de 3");
    expect(percentualDoEnvio(1, 4)).toBe(25);
    expect(percentualDoEnvio(0, 0)).toBe(0);
    expect(avisoDeNaoEnviados(0, "Enviar")).toBeNull();
    expect(avisoDeNaoEnviados(3, "Enviar 3 arquivos")).toBe(
      'Os 3 arquivos escolhidos ainda não foram salvos. Clique em "Enviar 3 arquivos" para salvar.'
    );
  });

  it("o envio de vários arquivos mostra o andamento e avisa o que não foi salvo", () => {
    for (const p of [
      "src/app/(app)/avaliacao/[clientId]/clinical-tools.tsx",
      "src/app/(app)/prontuarios/[id]/clinical-section.tsx",
    ]) {
      const s = ler(p);
      expect(s, p).toMatch(/setAndamento\(\{ atual: indice \+ 1/);
      expect(s, p).toMatch(/<AndamentoDoEnvioView andamento=\{andamento\} \/>/);
      expect(s, p).toMatch(/<AvisoDeNaoEnviados/);
      expect(s, p).toMatch(/useAvisoAoSair\(picked\.length > 0 \|\| andamento !== null\)/);
    }
    expect(ler("src/app/(app)/prontuarios/[id]/requests-section.tsx")).toMatch(
      /<AndamentoDoEnvioView andamento=\{andamento\} \/>/
    );
  });
});
