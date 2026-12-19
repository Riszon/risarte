"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { salvarConfiguracaoDaFranquia, salvarConfiguracaoDeEquipamentos, salvarConfiguracaoDePessoas } from "../actions";

/**
 * DOCUMENTOS DA EQUIPE: A IMPLANTAÇÃO (DOC5a, H9 e D2). Duas chaves da rede:
 * a data em que as linhas de pessoa passam a contar na nota, e a liberação de
 * "Meus documentos" para a equipe. O banco confere quem pode
 * (`doc_save_people_settings`: quem configura o módulo).
 */
export function Implantacao({
  contaDesde,
  liberado,
  podeEditar,
}: {
  contaDesde: string | null;
  liberado: boolean;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState(contaDesde ?? "");
  const [meus, setMeus] = useState(liberado);
  const [pendente, iniciar] = useTransition();
  const mudou = data !== (contaDesde ?? "") || meus !== liberado;

  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        Os documentos por pessoa (CRO de cada dentista, ASO, vacinação…) aparecem no checklist de cada unidade com a contagem. Enquanto a data
        abaixo estiver em branco ou no futuro, eles ficam <strong>em implantação</strong> e não derrubam a nota de ninguém.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Contam na nota a partir de</span>
          <Input type="date" className="w-44" disabled={!podeEditar || pendente} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 pb-2">
          <input type="checkbox" disabled={!podeEditar || pendente} checked={meus} onChange={(e) => setMeus(e.target.checked)} />
          Liberar &quot;Meus documentos&quot; para a equipe (cada um vê e envia os próprios)
        </label>
      </div>
      {podeEditar && (
        <Button
          size="sm"
          disabled={!mudou || pendente}
          onClick={() =>
            iniciar(async () => {
              const r = await salvarConfiguracaoDePessoas(data || null, meus);
              if (!r.ok) return void toast.error(r.error);
              toast.success("Configuração salva.");
              router.refresh();
            })
          }
        >
          {pendente ? "Salvando…" : "Salvar"}
        </Button>
      )}
    </div>
  );
}

/**
 * EQUIPAMENTOS: A IMPLANTAÇÃO (DOC5b, I4). Uma data própria, separada da da
 * equipe: a unidade precisa de tempo para cadastrar. O banco confere quem
 * pode (`doc_save_equipment_settings`).
 */
export function ImplantacaoDosEquipamentos({ contaDesde, podeEditar }: { contaDesde: string | null; podeEditar: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(contaDesde ?? "");
  const [pendente, iniciar] = useTransition();
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        Os laudos dos equipamentos (autoclave, raio X, avental…) aparecem no checklist de cada unidade com a contagem, e o que falta cadastrar
        aparece como pendente. Enquanto a data abaixo estiver em branco ou no futuro, eles ficam <strong>em implantação</strong> e não derrubam
        a nota.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Contam na nota a partir de</span>
          <Input type="date" className="w-44" disabled={!podeEditar || pendente} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        {podeEditar && (
          <Button
            size="sm"
            disabled={data === (contaDesde ?? "") || pendente}
            onClick={() =>
              iniciar(async () => {
                const r = await salvarConfiguracaoDeEquipamentos(data || null);
                if (!r.ok) return void toast.error(r.error);
                toast.success("Configuração salva.");
                router.refresh();
              })
            }
          >
            {pendente ? "Salvando…" : "Salvar"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * A data de início dos documentos do franqueado (DOC6a, J11): antes dela,
 * COF, contrato de franquia e anexos aparecem como "em implantação" e não
 * derrubam a nota da unidade franqueada.
 */
export function ImplantacaoDaFranquia({ contaDesde, podeEditar }: { contaDesde: string | null; podeEditar: boolean }) {
  const router = useRouter();
  const [data, setData] = useState(contaDesde ?? "");
  const [pendente, iniciar] = useTransition();
  return (
    <div className="space-y-3 text-sm">
      <p className="text-muted-foreground">
        Os documentos do franqueado (recibo da COF, pré-contrato, contrato de franquia, anexo de proteção de dados, termo do Asaas e
        confidencialidade) aparecem no checklist das unidades franqueadas. Enquanto a data abaixo estiver em branco ou no futuro, eles
        ficam <strong>em implantação</strong> e não derrubam a nota.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-xs text-muted-foreground">Contam na nota a partir de</span>
          <Input type="date" className="w-44" disabled={!podeEditar || pendente} value={data} onChange={(e) => setData(e.target.value)} />
        </label>
        {podeEditar && (
          <Button
            size="sm"
            disabled={data === (contaDesde ?? "") || pendente}
            onClick={() =>
              iniciar(async () => {
                const r = await salvarConfiguracaoDaFranquia(data || null);
                if (!r.ok) return void toast.error(r.error);
                toast.success("Configuração salva.");
                router.refresh();
              })
            }
          >
            {pendente ? "Salvando…" : "Salvar"}
          </Button>
        )}
      </div>
    </div>
  );
}
