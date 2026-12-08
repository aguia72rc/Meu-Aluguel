import { useEffect, useState } from "react";
import { useToast } from "../context/ToastContext";
import {
  generateNadaConstaPdfBlob,
  type NadaConstaCategoria,
} from "../lib/nadaConstaPdf";
import { PROPRIETARIO_NOME } from "../lib/receipts";
import { supabase } from "../lib/supabase";
import type { Contract, Tenant } from "../types";
import { today } from "../utils/format";
import Modal from "./Modal";

interface Props {
  contract: Contract;
  tenant: Tenant | undefined;
  onClose: () => void;
}

const CATEGORIAS: { key: NadaConstaCategoria; label: string; verificavel: boolean }[] = [
  { key: "aluguel", label: "Aluguel", verificavel: true },
  { key: "fianca", label: "Fiança", verificavel: false },
  { key: "agua_esgoto", label: "Água e Esgoto", verificavel: true },
];

export default function NadaConstaModal({ contract, tenant, onClose }: Props) {
  const toast = useToast();
  const [loadingPendencias, setLoadingPendencias] = useState(true);
  const [pendencias, setPendencias] = useState<Record<string, number>>({});
  const [selecionadas, setSelecionadas] = useState<Record<NadaConstaCategoria, boolean>>({
    aluguel: false,
    fianca: false,
    agua_esgoto: false,
  });
  const [emitindo, setEmitindo] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("payments")
        .select("tipo")
        .eq("contract_id", contract.id)
        .in("status", ["pendente", "atrasado"]);
      if (!active) return;
      if (error) {
        toast.error("Não foi possível verificar pendências de pagamento.");
      } else {
        const counts: Record<string, number> = {};
        for (const row of data ?? []) {
          counts[row.tipo] = (counts[row.tipo] ?? 0) + 1;
        }
        setPendencias(counts);
      }
      setLoadingPendencias(false);
    })();
    return () => {
      active = false;
    };
  }, [contract.id, toast]);

  function toggle(key: NadaConstaCategoria) {
    setSelecionadas((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  const categoriasSelecionadas = CATEGORIAS.filter((c) => selecionadas[c.key]).map((c) => c.key);
  const podeEmitir = categoriasSelecionadas.length > 0 && !loadingPendencias && !emitindo;

  async function handleEmitir() {
    setEmitindo(true);
    try {
      const blob = generateNadaConstaPdfBlob({
        dataEmissao: today(),
        proprietarioNome: PROPRIETARIO_NOME,
        tenantNome: contract.tenant_nome,
        tenantCpf: tenant?.cpf,
        propertyNome: contract.property_nome,
        propertyEndereco: contract.property_endereco,
        categorias: categoriasSelecionadas,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nada-consta-${contract.tenant_nome.replace(/\s+/g, "-").toLowerCase()}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Nada consta emitido.");
      onClose();
    } catch {
      toast.error("Não foi possível gerar o documento.");
    } finally {
      setEmitindo(false);
    }
  }

  return (
    <Modal title="Emitir nada consta" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-ink-secondary">
          Selecione os itens que deseja certificar para <strong>{contract.tenant_nome}</strong> ·{" "}
          {contract.property_nome}. Para aluguel e água/esgoto, o sistema confere automaticamente
          se não há pagamentos em aberto antes de permitir a emissão.
        </p>

        <div className="space-y-3">
          {CATEGORIAS.map((c) => {
            const pendCount = pendencias[c.key] ?? 0;
            const bloqueado = c.verificavel && pendCount > 0;
            return (
              <label
                key={c.key}
                className={`flex items-start gap-3 p-3 rounded-lg border transition ${
                  bloqueado
                    ? "border-status-critical/30 bg-status-critical/5 cursor-not-allowed"
                    : "border-surface-border hover:bg-surface-page cursor-pointer"
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={selecionadas[c.key]}
                  disabled={bloqueado || loadingPendencias}
                  onChange={() => toggle(c.key)}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{c.label}</p>
                  {loadingPendencias && c.verificavel ? (
                    <p className="text-xs text-ink-muted mt-0.5">Verificando pendências...</p>
                  ) : bloqueado ? (
                    <p className="text-xs text-status-critical mt-0.5">
                      {pendCount} pagamento{pendCount === 1 ? "" : "s"} em aberto — quite antes de
                      emitir o nada consta para este item.
                    </p>
                  ) : c.key === "fianca" ? (
                    <p className="text-xs text-ink-muted mt-0.5">
                      Não controlada pelo sistema — marque apenas se confirma que não há pendência.
                    </p>
                  ) : (
                    <p className="text-xs text-status-good mt-0.5">Sem pendências registradas.</p>
                  )}
                </div>
              </label>
            );
          })}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">
            Cancelar
          </button>
          <button type="button" onClick={handleEmitir} disabled={!podeEmitir} className="btn-primary">
            {emitindo ? "Emitindo..." : "Emitir nada consta"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
