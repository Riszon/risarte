"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EQUIPAMENTO_ROTULO, TIPOS_DE_EQUIPAMENTO, type CartaoDoEquipamento } from "@/lib/documentos/equipamentos";
import {
  baixarEquipamento,
  desfazerBaixaDoEquipamento,
  mudarEquipamentoDeUnidade,
  salvarEquipamento,
} from "../actions";
import { DialogoDeMotivo } from "../dispensa";

const CAMPO = "grid gap-1.5 text-sm";
const SELECT = "h-9 rounded-lg border border-input bg-background px-2 text-sm";

/**
 * CADASTRO DE EQUIPAMENTO (DOC5b). Criar (sem `equipamento`) ou editar. Quem
 * decide é o banco (`doc_equipment_save`): a permissão, a lista fechada e o
 * "que é" travado depois do primeiro laudo.
 */
export function CadastroDeEquipamento({
  clinicId,
  equipamento = null,
  bens = null,
}: {
  clinicId: string;
  equipamento?: CartaoDoEquipamento | null;
  /** Os bens do Financeiro da unidade; nulo = quem abre não vê o Financeiro. */
  bens?: { id: string; code: string; name: string }[] | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [kind, setKind] = useState<string>(equipamento?.kind ?? "autoclave");
  const [name, setName] = useState(equipamento?.name ?? "");
  const [brand, setBrand] = useState(equipamento?.brand ?? "");
  const [model, setModel] = useState(equipamento?.model ?? "");
  const [serial, setSerial] = useState(equipamento?.serial_number ?? "");
  const [anvisa, setAnvisa] = useState(equipamento?.anvisa_registration ?? "");
  const [room, setRoom] = useState(equipamento?.room ?? "");
  const [bem, setBem] = useState<string>(equipamento?.fixed_asset_id ?? "");

  function salvar() {
    if (name.trim().length < 2) return void toast.error("Dê um nome ao equipamento (por exemplo, \"Autoclave da sala 2\").");
    iniciar(async () => {
      const r = await salvarEquipamento(equipamento?.equipment_id ?? null, clinicId, {
        kind,
        name,
        brand,
        model,
        serial,
        anvisa,
        room,
        fixedAssetId: bens === null ? (equipamento?.fixed_asset_id ?? null) : bem || null,
      });
      if (!r.ok) return void toast.error(r.error);
      setAberto(false);
      if (!equipamento && r.codigo) {
        toast.success(`Equipamento cadastrado: ${r.codigo}. Agora envie os laudos dele.`);
        router.push(`/documentos/equipamentos/${r.codigo}`);
      } else {
        toast.success("Equipamento salvo.");
        router.refresh();
      }
    });
  }

  return (
    <>
      <Button size="sm" variant={equipamento ? "outline" : "default"} onClick={() => setAberto(true)}>
        {equipamento ? "Editar" : "Cadastrar equipamento"}
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{equipamento ? `Editar ${equipamento.equipment_code}` : "Cadastrar equipamento"}</DialogTitle>
            <DialogDescription>
              O que é define quais laudos o sistema pede. Depois do primeiro laudo, o que é não muda: se errou, dê baixa e cadastre outro.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className={CAMPO}>
              O que é
              <select className={SELECT} value={kind} onChange={(e) => setKind(e.target.value)}>
                {TIPOS_DE_EQUIPAMENTO.map((k) => (
                  <option key={k} value={k}>
                    {EQUIPAMENTO_ROTULO[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className={CAMPO}>
              Nome
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Autoclave da sala 2" maxLength={120} />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={CAMPO}>
                Marca
                <Input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={80} />
              </label>
              <label className={CAMPO}>
                Modelo
                <Input value={model} onChange={(e) => setModel(e.target.value)} maxLength={80} />
              </label>
              <label className={CAMPO}>
                Número de série
                <Input value={serial} onChange={(e) => setSerial(e.target.value)} maxLength={80} />
              </label>
              <label className={CAMPO}>
                Registro na Anvisa
                <Input value={anvisa} onChange={(e) => setAnvisa(e.target.value)} maxLength={40} />
              </label>
            </div>
            <label className={CAMPO}>
              Sala
              <Input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Sala 2" maxLength={80} />
            </label>
            {bens !== null && (
              <label className={CAMPO}>
                Bem do Financeiro (opcional)
                <select className={SELECT} value={bem} onChange={(e) => setBem(e.target.value)}>
                  <option value="">Sem ligação</option>
                  {bens.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} · {b.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Baixa (nunca apaga): sai do checklist; os laudos ficam no histórico. */
export function BaixaDoEquipamento({ id, codigo }: { id: string; codigo: string }) {
  return (
    <DialogoDeMotivo
      titulo={`Dar baixa em ${codigo}`}
      descricao="O equipamento sai do checklist da unidade; os laudos ficam guardados no histórico dele. Se foi engano, dá para desfazer."
      rotulo="Motivo (por exemplo, &quot;trocada por uma nova&quot;)"
      minimo={5}
      confirmar="Dar baixa"
      sucesso="Baixa registrada. Os laudos ficaram no histórico."
      variante="destructive"
      aoConfirmar={(m) => baixarEquipamento(id, null, m)}
    >
      {(abrir) => (
        <Button size="sm" variant="outline" onClick={abrir}>
          Dar baixa
        </Button>
      )}
    </DialogoDeMotivo>
  );
}

export function DesfazerBaixa({ id }: { id: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await desfazerBaixaDoEquipamento(id);
          if (!r.ok) return void toast.error(r.error);
          toast.success("O equipamento voltou a ficar em uso.");
          router.refresh();
        })
      }
    >
      {pendente ? "Salvando…" : "Desfazer a baixa"}
    </Button>
  );
}

/** Muda o equipamento de unidade, com os laudos (I6). */
export function MudarDeUnidade({
  id,
  codigo,
  unidades,
}: {
  id: string;
  codigo: string;
  unidades: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [destino, setDestino] = useState(unidades[0]?.id ?? "");
  const [motivo, setMotivo] = useState("");

  if (unidades.length === 0) return null;

  function salvar() {
    if (!destino) return void toast.error("Escolha a unidade.");
    if (motivo.trim().length < 5) return void toast.error("Escreva o motivo.");
    iniciar(async () => {
      const r = await mudarEquipamentoDeUnidade(id, destino, motivo.trim());
      if (!r.ok) return void toast.error(r.error);
      toast.success("Equipamento mudou de unidade, com os laudos.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Mudar de unidade
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Mudar {codigo} de unidade</DialogTitle>
            <DialogDescription>
              Os laudos vão junto. A mudança fica no histórico do equipamento. Precisa poder cadastrar equipamentos nas duas unidades.
            </DialogDescription>
          </DialogHeader>
          <label className={CAMPO}>
            Para a unidade
            <select className={SELECT} value={destino} onChange={(e) => setDestino(e.target.value)}>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <label className={CAMPO}>
            Motivo
            <textarea
              className="min-h-20 rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Mudar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
