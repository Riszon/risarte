"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CERTEZA_ROTULO,
  DONO_ROTULO,
  DONOS_NO_CHECKLIST,
  FAMILIA_ROTULO,
  PESO_ROTULO,
  SIGILO_ROTULO,
  VALIDADE_ROTULO,
} from "@/lib/documentos/regras";
import { salvarTipo, type TipoParaSalvar } from "../../actions";

const CAMPO = "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm";

export type OpcaoDeCategoria = { id: string; nome: string };
export type OpcaoDeCaracteristica = { key: string; label: string };

/** O formulário do tipo. Salvar valida o tipo: ele deixa de ser proposta. */
export function TipoForm({
  id,
  inicial,
  categorias,
  caracteristicas,
  podeEditar,
}: {
  id: string | null;
  inicial: TipoParaSalvar;
  categorias: OpcaoDeCategoria[];
  caracteristicas: OpcaoDeCaracteristica[];
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [t, setT] = useState<TipoParaSalvar>(inicial);
  const [alertas, setAlertas] = useState(inicial.alert_days.join(", "));
  const [pendente, iniciar] = useTransition();
  const mudar = <K extends keyof TipoParaSalvar>(k: K, v: TipoParaSalvar[K]) => setT((x) => ({ ...x, [k]: v }));

  function salvar() {
    const dias = alertas
      .split(/[,\s]+/)
      .map((x) => Number(x))
      .filter((n) => Number.isInteger(n) && n > 0 && n <= 730);
    iniciar(async () => {
      const r = await salvarTipo(id, { ...t, alert_days: dias.length ? dias : [90, 60, 30] });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Tipo salvo. O checklist das unidades já usa a versão nova.");
      if (!id) router.push(`/documentos/tipos/${r.id}`);
      else router.refresh();
    });
  }

  return (
    <fieldset disabled={!podeEditar || pendente} className="grid gap-4 sm:grid-cols-2">
      <div className="grid gap-1.5">
        <Label htmlFor="t-codigo">Código</Label>
        <Input id="t-codigo" value={t.code} disabled={Boolean(id)} placeholder="SAN-22" onChange={(e) => mudar("code", e.target.value.toUpperCase())} />
        {id && <p className="text-xs text-muted-foreground">O código acompanha o tipo para sempre.</p>}
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-nome">Nome</Label>
        <Input id="t-nome" value={t.name} onChange={(e) => mudar("name", e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-cat">Categoria</Label>
        <select id="t-cat" className={CAMPO} value={t.category_id} onChange={(e) => mudar("category_id", e.target.value)}>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-familia">Família</Label>
        <select id="t-familia" className={CAMPO} value={t.family} onChange={(e) => mudar("family", e.target.value)}>
          {Object.entries(FAMILIA_ROTULO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-dono">De quem é</Label>
        <select id="t-dono" className={CAMPO} value={t.owner_kind} onChange={(e) => mudar("owner_kind", e.target.value)}>
          {Object.entries(DONO_ROTULO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
              {DONOS_NO_CHECKLIST.includes(k as never) ? "" : " (entra no checklist numa etapa futura)"}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-peso">Peso</Label>
        <select id="t-peso" className={CAMPO} value={t.criticality} onChange={(e) => mudar("criticality", Number(e.target.value))}>
          {([5, 3, 1] as const).map((p) => (
            <option key={p} value={p}>
              {p} — {PESO_ROTULO[p]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-validade">Validade</Label>
        <select id="t-validade" className={CAMPO} value={t.validity_kind} onChange={(e) => mudar("validity_kind", e.target.value)}>
          {Object.entries(VALIDADE_ROTULO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-dias">Prazo padrão (dias)</Label>
        <Input
          id="t-dias"
          type="number"
          min={1}
          max={7300}
          value={t.validity_days ?? ""}
          onChange={(e) => mudar("validity_days", e.target.value ? Number(e.target.value) : null)}
        />
        <p className="text-xs text-muted-foreground">365 = 1 ano; 730 = 2 anos. Estado ou cidade com prazo diferente: use as regras abaixo.</p>
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor="t-nota">Validade de referência (texto que a unidade lê)</Label>
        <Input id="t-nota" value={t.validity_note ?? ""} onChange={(e) => mudar("validity_note", e.target.value || null)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-alertas">Avisar com quantos dias de antecedência</Label>
        <Input id="t-alertas" value={alertas} onChange={(e) => setAlertas(e.target.value)} />
        <p className="text-xs text-muted-foreground">Os avisos começam na próxima etapa (DOC2).</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-sigilo">Quem vê</Label>
        <select id="t-sigilo" className={CAMPO} value={t.secrecy} onChange={(e) => mudar("secrecy", e.target.value)}>
          {Object.entries(SIGILO_ROTULO).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-carac">Só se a unidade…</Label>
        <select
          id="t-carac"
          className={CAMPO}
          value={t.requires_characteristic ?? ""}
          onChange={(e) => mudar("requires_characteristic", e.target.value || null)}
        >
          <option value="">Toda unidade</option>
          {caracteristicas.map((c) => (
            <option key={c.key} value={c.key}>
              {c.label}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="t-certeza">Certeza da pesquisa</Label>
        <select id="t-certeza" className={CAMPO} value={t.certainty ?? ""} onChange={(e) => mudar("certainty", e.target.value || null)}>
          <option value="">—</option>
          {Object.entries(CERTEZA_ROTULO).map(([k, v]) => (
            <option key={k} value={k}>
              {k} — {v}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor="t-base">Base legal</Label>
        <Input id="t-base" value={t.legal_basis ?? ""} onChange={(e) => mudar("legal_basis", e.target.value || null)} />
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor="t-como">Como conseguir este documento</Label>
        <textarea
          id="t-como"
          className="min-h-24 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm"
          value={t.how_to ?? ""}
          onChange={(e) => mudar("how_to", e.target.value || null)}
        />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={t.requires_file} onChange={(e) => mudar("requires_file", e.target.checked)} />
        Exige arquivo (sem marcar, aceita texto escrito no sistema)
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={t.active} onChange={(e) => mudar("active", e.target.checked)} />
        Ativo (desativado some do checklist; o histórico fica)
      </label>
      {podeEditar && (
        <div className="sm:col-span-2">
          <Button onClick={salvar} disabled={pendente}>
            {pendente ? "Salvando…" : "Salvar tipo"}
          </Button>
        </div>
      )}
    </fieldset>
  );
}
