
export type VotoRow = {
  nome: string;
  tipoVoto: string;
  partido: string;
  uf: string;
};

export type CategoriaVoto =
  | "sim"
  | "nao"
  | "abstencao"
  | "outros";

export type VoteFilter = "" | CategoriaVoto;

export type Placar = {
  sim: number;
  nao: number;
  abstencao: number;
  outros: number;
  total: number;
};

export type PartidoResumo = Placar & {
  partido: string;
};

export const CATEGORIAS: {
  tipo: CategoriaVoto;
  label: string;
}[] = [
  { tipo: "sim", label: "Sim" },
  { tipo: "nao", label: "Não" },
  { tipo: "abstencao", label: "Abstenções" },
  { tipo: "outros", label: "Outros" },
];

export function categoriaVoto(voto: string): CategoriaVoto {
  const valor = (voto ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  if (valor === "sim") return "sim";
  if (valor === "nao") return "nao";

  if (valor === "abstencao" || valor === "abstencoes") {
    return "abstencao";
  }

  return "outros";
}

export function percentual(valor: number, total: number) {
  return total > 0 ? (valor / total) * 100 : 0;
}

export function formatarPercentual(
  valor: number,
  total: number
) {
  return (
    percentual(valor, total).toLocaleString("pt-BR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }) + "%"
  );
}

export function placarVazio(): Placar {
  return {
    sim: 0,
    nao: 0,
    abstencao: 0,
    outros: 0,
    total: 0,
  };
}

export function calcularPlacar(rows: VotoRow[]): Placar {
  const placar = placarVazio();

  for (const row of rows) {
    placar[categoriaVoto(row.tipoVoto)]++;
    placar.total++;
  }

  return placar;
}

export function normalizarPartido(partido: string) {
  return (partido ?? "").trim() || "Não informado";
}

export function agruparPorPartido(
  rows: VotoRow[]
): PartidoResumo[] {
  const grupos = new Map<string, PartidoResumo>();

  for (const row of rows) {
    const partido = normalizarPartido(row.partido);

    if (!grupos.has(partido)) {
      grupos.set(partido, {
        partido,
        ...placarVazio(),
      });
    }

    const grupo = grupos.get(partido)!;

    grupo[categoriaVoto(row.tipoVoto)]++;
    grupo.total++;
  }

  return Array.from(grupos.values());
}

export function exportarCSV(
  nomeArquivo: string,
  cabecalho: string[],
  dados: (string | number)[][]
) {
  const linhas = [cabecalho, ...dados]
    .map(colunas =>
      colunas.map(valor => {
        const texto = String(valor ?? "");

        return /[",\r\n]/.test(texto)
          ? `"${texto.replaceAll('"', '""')}"`
          : texto;
      }).join(",")
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF", linhas], {
    type: "text/csv;charset=utf-8;",
  });

  const downloadUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = downloadUrl;
  a.download = nomeArquivo;

  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => {
    URL.revokeObjectURL(downloadUrl);
  }, 1000);
}
