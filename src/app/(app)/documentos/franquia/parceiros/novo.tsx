"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ListaComBusca } from "@/components/ui/lista-com-busca";
import { EnviarParaAssinar } from "../enviar-para-assinar";

/**
 * "NOVO CONTRATO DE PARCERIA" (K10, L8): escolhe o parceiro no cadastro de
 * fornecedores e a franqueadora que contrata; o resto é a janela de envio.
 */
export function NovoContratoDeParceria({
  franqueadoras,
  fornecedores,
}: {
  franqueadoras: { id: string; name: string }[];
  fornecedores: { id: string; name: string }[];
}) {
  const [aberto, setAberto] = useState(false);
  const [fornecedor, setFornecedor] = useState<string>("");
  const [franqueadora, setFranqueadora] = useState<string>(franqueadoras[0]?.id ?? "");

  return (
    <>
      <Button size="sm" onClick={() => setAberto(true)}>
        <Plus className="mr-1 size-4" /> Novo contrato de parceria
      </Button>
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Novo contrato de parceria</DialogTitle>
            <DialogDescription>
              O parceiro vem do cadastro de fornecedores (razão social, CNPJ e endereço). Falta algum dado? Complete lá antes de enviar.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <Label>Parceiro</Label>
              <ListaComBusca
                options={fornecedores.map((f) => ({ value: f.id, label: f.name }))}
                value={fornecedor}
                onValueChange={setFornecedor}
                placeholder="Procure o fornecedor…"
              />
            </div>
            {franqueadoras.length > 1 && (
              <div className="space-y-1">
                <Label htmlFor="parc-franq">Quem contrata</Label>
                <select id="parc-franq" className="h-9 w-full rounded-md border bg-background px-2" value={franqueadora} onChange={(e) => setFranqueadora(e.target.value)}>
                  {franqueadoras.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {fornecedor && franqueadora ? (
              <EnviarParaAssinar alvo={{ tipo: "parceiro", supplierId: fornecedor, clinicId: franqueadora }} codigo={null} pequeno={false} />
            ) : (
              <p className="text-muted-foreground">Escolha o parceiro para continuar.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
