"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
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
import { formatIsoDateBr } from "@/lib/dates";
import { dataMaisCedo, type CartaoDoFranqueado } from "@/lib/documentos/franquia";
import type { Qualificacao } from "@/lib/documentos/modelos";
import { DialogoDeMotivo } from "../dispensa";
import {
  desmarcarEtapaDaImplantacao,
  encerrarFranqueado,
  ligarFranqueadoAUnidade,
  marcarAnteriorAoSistema,
  marcarEtapaDaImplantacao,
  registrarDatasDaFranquia,
  salvarFranqueado,
  salvarQualificacao,
} from "./actions";

const CAMPO = "grid gap-1.5 text-sm";
const SELECT = "h-9 rounded-lg border border-input bg-background px-2 text-sm";

/**
 * O CADASTRO DO FRANQUEADO (DOC6a, J2): criar (sem `franqueado`) ou editar os
 * dados da parte. A franqueadora é escolhida na criação: é onde os documentos
 * do candidato ficam enquanto ele não tem unidade.
 */
export function CadastroDeFranqueado({
  franqueadoras,
  franqueado = null,
}: {
  franqueadoras: { id: string; name: string }[];
  franqueado?: CartaoDoFranqueado | null;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [franqueadora, setFranqueadora] = useState(franqueado?.franchisor_clinic_id ?? franqueadoras[0]?.id ?? "");
  const [tipo, setTipo] = useState<"pessoa" | "empresa">(franqueado?.party_kind ?? "pessoa");
  const [nome, setNome] = useState(franqueado?.name ?? "");
  const [documento, setDocumento] = useState(franqueado?.document ?? "");
  const [email, setEmail] = useState(franqueado?.email ?? "");
  const [telefone, setTelefone] = useState(franqueado?.phone ?? "");
  const [cidade, setCidade] = useState(franqueado?.intended_city ?? "");

  function salvar() {
    if (nome.trim().length < 3) return void toast.error("Escreva o nome.");
    if (!franqueadora) return void toast.error("Escolha a franqueadora.");
    iniciar(async () => {
      const r = await salvarFranqueado({
        id: franqueado?.id ?? null,
        franqueadoraId: franqueadora,
        tipo,
        nome,
        documento,
        email,
        telefone,
        cidade,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success(franqueado ? "Dados salvos." : `Franqueado cadastrado${r.codigo ? ` (${r.codigo})` : ""}.`);
      setAberto(false);
      if (!franqueado && r.codigo) router.push(`/documentos/franquia/${r.codigo}`);
      else router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant={franqueado ? "outline" : "default"} onClick={() => setAberto(true)}>
        {franqueado ? "Editar dados" : (
          <>
            <Plus className="size-4" /> Novo franqueado
          </>
        )}
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{franqueado ? `Editar ${franqueado.code}` : "Novo franqueado"}</DialogTitle>
            <DialogDescription>
              O candidato entra aqui antes de receber a COF. A etapa anda sozinha, pelas datas e pelos documentos.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            {!franqueado && franqueadoras.length > 1 && (
              <label className={CAMPO}>
                <span>Franqueadora</span>
                <select className={SELECT} value={franqueadora} onChange={(e) => setFranqueadora(e.target.value)}>
                  {franqueadoras.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className={CAMPO}>
                <span>Pessoa ou empresa</span>
                <select className={SELECT} value={tipo} onChange={(e) => setTipo(e.target.value as "pessoa" | "empresa")}>
                  <option value="pessoa">Pessoa (CPF)</option>
                  <option value="empresa">Empresa (CNPJ)</option>
                </select>
              </label>
              <label className={CAMPO}>
                <span>{tipo === "pessoa" ? "CPF" : "CNPJ"} (opcional)</span>
                <Input value={documento} onChange={(e) => setDocumento(e.target.value)} />
              </label>
            </div>
            <label className={CAMPO}>
              <span>Nome</span>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={CAMPO}>
                <span>E-mail</span>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className={CAMPO}>
                <span>Celular</span>
                <Input value={telefone} onChange={(e) => setTelefone(e.target.value)} />
              </label>
            </div>
            <label className={CAMPO}>
              <span>Cidade pretendida</span>
              <Input value={cidade} onChange={(e) => setCidade(e.target.value)} />
            </label>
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

/**
 * AS DATAS DA FRANQUIA (J3). A tela mostra a data mais cedo; quem recusa é o
 * banco (`_doc_franchise_guard`), com a mesma conta.
 */
export function DatasDaFranquia({ franqueado, hoje }: { franqueado: CartaoDoFranqueado; hoje: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [cof, setCof] = useState(franqueado.cof_delivered_on ?? "");
  const [meio, setMeio] = useState(franqueado.cof_means ?? "");
  const [pre, setPre] = useState(franqueado.precontract_signed_on ?? "");
  const [contrato, setContrato] = useState(franqueado.contract_signed_on ?? "");
  const [pagamento, setPagamento] = useState(franqueado.first_payment_on ?? "");
  const maisCedo = franqueado.legacy ? null : dataMaisCedo(cof || null);

  function salvar() {
    iniciar(async () => {
      const r = await registrarDatasDaFranquia({
        id: franqueado.id,
        entregaDaCof: cof || null,
        meioDaEntrega: meio || null,
        preContrato: pre || null,
        contrato: contrato || null,
        primeiroPagamento: pagamento || null,
      });
      if (!r.ok) return void toast.error(r.error);
      toast.success("Datas registradas.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" onClick={() => setAberto(true)}>
        Registrar datas
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Datas da franquia · {franqueado.code}</DialogTitle>
            <DialogDescription>
              {franqueado.legacy
                ? "Franqueado anterior ao sistema: sem a trava dos 10 dias."
                : "A lei da franquia exige entregar a COF pelo menos 10 dias antes de assinar o pré-contrato ou o contrato e de receber qualquer pagamento. O sistema não aceita datas antes disso."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <label className={CAMPO}>
                <span>Entrega da COF</span>
                <Input type="date" max={hoje} value={cof} onChange={(e) => setCof(e.target.value)} />
              </label>
              <label className={CAMPO}>
                <span>Como foi entregue</span>
                <Input placeholder="em mãos, e-mail com confirmação…" value={meio} onChange={(e) => setMeio(e.target.value)} />
              </label>
            </div>
            {maisCedo && (
              <p className="rounded-md bg-muted/60 px-2 py-1.5 text-xs">
                Pré-contrato, contrato e 1º pagamento: a partir de <strong>{formatIsoDateBr(maisCedo)}</strong>.
              </p>
            )}
            <div className="grid grid-cols-3 gap-3">
              <label className={CAMPO}>
                <span>Pré-contrato</span>
                <Input type="date" max={hoje} min={maisCedo ?? undefined} value={pre} onChange={(e) => setPre(e.target.value)} />
              </label>
              <label className={CAMPO}>
                <span>Contrato</span>
                <Input type="date" max={hoje} min={maisCedo ?? undefined} value={contrato} onChange={(e) => setContrato(e.target.value)} />
              </label>
              <label className={CAMPO}>
                <span>1º pagamento</span>
                <Input type="date" max={hoje} min={maisCedo ?? undefined} value={pagamento} onChange={(e) => setPagamento(e.target.value)} />
              </label>
            </div>
            <p className="text-xs text-muted-foreground">
              A entrega da COF grava qual versão da COF estava em vigor naquele dia. Os documentos (recibo, pré-contrato,
              contrato) são enviados na lista abaixo, como os demais.
            </p>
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

export function AnteriorAoSistema({ id, codigo }: { id: string; codigo: string }) {
  return (
    <DialogoDeMotivo
      titulo={`${codigo}: anterior ao sistema`}
      descricao="Para a unidade que já operava antes do sistema: as datas entram sem a trava dos 10 dias. Fica registrado quem marcou e quando, e não volta atrás."
      rotulo="Motivo (por exemplo, &quot;unidade inaugurada em 2024&quot;)"
      minimo={5}
      confirmar="Marcar"
      sucesso="Marcado como anterior ao sistema."
      aoConfirmar={(m) => marcarAnteriorAoSistema(id, m)}
    >
      {(abrir) => (
        <Button size="sm" variant="outline" onClick={abrir}>
          Anterior ao sistema
        </Button>
      )}
    </DialogoDeMotivo>
  );
}

export function LigarAUnidade({ id, unidades }: { id: string; unidades: { id: string; name: string }[] }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [unidade, setUnidade] = useState(unidades[0]?.id ?? "");

  if (unidades.length === 0) return null;

  function salvar() {
    if (!unidade) return void toast.error("Escolha a unidade.");
    iniciar(async () => {
      const r = await ligarFranqueadoAUnidade(id, unidade);
      if (!r.ok) return void toast.error(r.error);
      toast.success("Ligado à unidade. Os documentos passaram para o checklist dela.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Ligar à unidade
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ligar à unidade</DialogTitle>
            <DialogDescription>
              Só unidade franqueada, sem outro franqueado em aberto. Os documentos do franqueado passam a ser da unidade e
              entram no checklist dela.
            </DialogDescription>
          </DialogHeader>
          <label className={CAMPO}>
            <span>Unidade</span>
            <select className={SELECT} value={unidade} onChange={(e) => setUnidade(e.target.value)}>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </label>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Ligar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EncerrarFranqueado({ id, codigo, hoje }: { id: string; codigo: string; hoje: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [tipo, setTipo] = useState<"desistiu" | "rescindido" | "encerrado">("desistiu");
  const [quando, setQuando] = useState(hoje);
  const [motivo, setMotivo] = useState("");

  function salvar() {
    if (motivo.trim().length < 5) return void toast.error("Escreva o motivo.");
    iniciar(async () => {
      const r = await encerrarFranqueado(id, tipo, quando, motivo.trim());
      if (!r.ok) return void toast.error(r.error);
      toast.success("Encerrado. Os documentos ficaram no histórico do franqueado.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Encerrar
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Encerrar {codigo}</DialogTitle>
            <DialogDescription>
              Os documentos ficam no histórico do franqueado e saem do checklist da unidade, que volta a pedir os dela.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            <label className={CAMPO}>
              <span>O que aconteceu</span>
              <select className={SELECT} value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
                <option value="desistiu">Desistiu</option>
                <option value="rescindido">Contrato rescindido</option>
                <option value="encerrado">Contrato encerrado</option>
              </select>
            </label>
            <label className={CAMPO}>
              <span>Em que data</span>
              <Input type="date" max={hoje} value={quando} onChange={(e) => setQuando(e.target.value)} />
            </label>
            <label className={CAMPO}>
              <span>Motivo</span>
              <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={pendente} onClick={() => setAberto(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" disabled={pendente} onClick={salvar}>
              {pendente ? "Salvando…" : "Encerrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Etapa da implantação dada como pronta à mão (J9), com o motivo. */
export function MarcarEtapa({ clinicId, etapa, nome }: { clinicId: string; etapa: number; nome: string }) {
  return (
    <DialogoDeMotivo
      titulo={`Dar "${nome}" como pronta`}
      descricao="Use quando o sistema não consegue medir esta etapa neste caso. O motivo fica registrado e aparece na tela."
      rotulo="Motivo"
      minimo={5}
      confirmar="Dar como pronta"
      sucesso="Etapa dada como pronta."
      aoConfirmar={(m) => marcarEtapaDaImplantacao(clinicId, etapa, m)}
    >
      {(abrir) => (
        <Button size="xs" variant="outline" onClick={abrir}>
          Dar como pronta
        </Button>
      )}
    </DialogoDeMotivo>
  );
}

export function DesmarcarEtapa({ clinicId, etapa }: { clinicId: string; etapa: number }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          const r = await desmarcarEtapaDaImplantacao(clinicId, etapa);
          if (!r.ok) return void toast.error(r.error);
          toast.success("A etapa volta a ser medida pelo sistema.");
          router.refresh();
        })
      }
    >
      {pendente ? "Salvando…" : "Desfazer"}
    </Button>
  );
}

/**
 * A QUALIFICAÇÃO (DOC6b1, K4): o que o contrato pede de cada parte. Pessoa:
 * nacionalidade, estado civil, profissão, RG e endereço. Empresa: razão
 * social, sede e quem a representa (nome, CPF e cargo).
 */
export function QualificacaoDoFranqueado({
  id,
  codigo,
  empresa,
  atual,
}: {
  id: string;
  codigo: string;
  empresa: boolean;
  atual: Qualificacao;
}) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const [d, setD] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(atual).map(([k, v]) => [k, v ?? ""])) as Record<string, string>,
  );
  const campo = (k: string, rotulo: string, extra?: { placeholder?: string; max?: number }) => (
    <label className={CAMPO}>
      <span>{rotulo}</span>
      <Input
        value={d[k] ?? ""}
        placeholder={extra?.placeholder}
        maxLength={extra?.max}
        onChange={(e) => setD((x) => ({ ...x, [k]: e.target.value }))}
      />
    </label>
  );

  function salvar() {
    iniciar(async () => {
      const r = await salvarQualificacao({ id, dados: d });
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      toast.success("Qualificação salva.");
      setAberto(false);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setAberto(true)}>
        Qualificação
      </Button>
      <Dialog open={aberto} onOpenChange={(v) => !pendente && setAberto(v)}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Qualificação · {codigo}</DialogTitle>
            <DialogDescription>
              É o que os contratos da franquia escrevem sobre {empresa ? "a empresa franqueada" : "o franqueado"}. Sem ela completa, o contrato
              não sai para assinatura.
            </DialogDescription>
          </DialogHeader>
          <div className="grid max-h-[65vh] gap-3 overflow-y-auto pr-1">
            {empresa ? (
              <>
                {campo("legal_name", "Razão social")}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {campo("rep_name", "Representante legal (nome)")}
                  {campo("rep_cpf", "CPF do representante", { max: 14 })}
                  {campo("rep_role", "Cargo", { placeholder: "sócio-administrador" })}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {campo("nationality", "Nacionalidade", { placeholder: "brasileira" })}
                {campo("marital_status", "Estado civil", { placeholder: "casada" })}
                {campo("profession", "Profissão", { placeholder: "cirurgiã-dentista" })}
                {campo("rg", "RG (com o órgão)", { placeholder: "0.000.000-0 SSP/PR" })}
              </div>
            )}
            <p className="text-xs font-medium text-muted-foreground">{empresa ? "Sede" : "Endereço"}</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">{campo("address_street", "Rua")}</div>
              {campo("address_number", "Número")}
              {campo("address_complement", "Complemento")}
              {campo("address_district", "Bairro")}
              {campo("address_city", "Cidade")}
              <div className="grid grid-cols-2 gap-3">
                {campo("address_state", "UF", { max: 2 })}
                {campo("address_zip", "CEP", { max: 9 })}
              </div>
            </div>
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
