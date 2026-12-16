import Link from "next/link";
import { BookOpenCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";

/**
 * "PARA LER" NO INÍCIO (DOC4a, G1). Só aparece quando há algo publicado para
 * a pessoa e ainda não confirmado — também no portal (quem é novo lê os POPs
 * antes de tudo). Falhar na leitura some com o cartão: o Início não cai por
 * causa dele.
 */
export async function ParaLerNoInicio() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("doc_my_reading");
  if (error || !data || data.length === 0) return null;
  const lista = data as { atrasada: boolean }[];
  const atrasadas = lista.filter((l) => l.atrasada).length;
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          <BookOpenCheck className="size-5 text-gold-tinta" />
          <div>
            <p className="text-sm font-medium">
              {lista.length === 1 ? "1 documento da rede para ler" : `${lista.length} documentos da rede para ler`}
            </p>
            <p className="text-xs text-muted-foreground">
              {atrasadas === 0
                ? "Leia e confirme dentro de 15 dias da publicação."
                : atrasadas === 1
                  ? "1 já passou do prazo."
                  : `${atrasadas} já passaram do prazo.`}
            </p>
          </div>
        </div>
        <Button size="sm" nativeButton={false} render={<Link href="/documentos/leitura" />}>
          Ler agora
        </Button>
      </CardContent>
    </Card>
  );
}
