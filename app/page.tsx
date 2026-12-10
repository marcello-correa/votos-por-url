
"use client";

import { useMemo, useState } from "react";

type VotoRow = {
  nome: string;
  tipoVoto: string;
  partido: string;
  uf: string;
};

type SortKey = keyof VotoRow;
type VoteFilter = "" | "sim" | "nao" | "abstencao" | "outros";

function categoriaVoto(voto: string): Exclude<VoteFilter, ""> {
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

function percentual(valor: number, total: number) {
  return total > 0 ? (valor / total) * 100 : 0;
}

function formatarPercentual(valor: number, total: number) {
  return percentual(valor, total).toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }) + "%";
}

export default function Page() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [titulo, setTitulo] = useState<string | null>(null);
  const [idVotacao, setIdVotacao] = useState<string | null>(null);
  const [rows, setRows] = useState<VotoRow[]>([]);
  const [consultado, setConsultado] = useState(false);

  const [fallbackOptions, setFallbackOptions] = useState<
    { id: string; descricao?: string }[]
  >([]);

  const [chosenId, setChosenId] = useState("");

  const [q, setQ] = useState("");
  const [p, setP] = useState("");
  const [uf, setUf] = useState("");
  const [voto, setVoto] = useState<VoteFilter>("");

  const [sortKey, setSortKey] = useState<SortKey>("nome");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const partidos = useMemo(
    () => Array.from(new Set(rows.map(r => r.partido))).filter(Boolean).sort(),
    [rows]
  );

  const ufs = useMemo(
    () => Array.from(new Set(rows.map(r => r.uf))).filter(Boolean).sort(),
    [rows]
  );

 const placar = useMemo(() => {
  const sim = rows.filter(
    r => categoriaVoto(r.tipoVoto) === "sim"
  ).length;

  const nao = rows.filter(
    r => categoriaVoto(r.tipoVoto) === "nao"
  ).length;

  const abstencao = rows.filter(
    r => categoriaVoto(r.tipoVoto) === "abstencao"
  ).length;

  return {
    sim,
    nao,
    abstencao,
    outros: rows.length - sim - nao - abstencao,
    total: rows.length,
  };
}, [rows]);

  const filtered = useMemo(() => {
    const resultado = rows.filter(r =>
      (!q || r.nome.toLowerCase().includes(q.trim().toLowerCase())) &&
      (!p || r.partido === p) &&
      (!uf || r.uf === uf) &&
      (!voto || categoriaVoto(r.tipoVoto) === voto)
    );

    return resultado.sort((a, b) => {
      const comparacao = (a[sortKey] ?? "").localeCompare(
        b[sortKey] ?? "",
        "pt-BR",
        { sensitivity: "base", numeric: true }
      );

      return sortDirection === "asc" ? comparacao : -comparacao;
    });
  }, [rows, q, p, uf, voto, sortKey, sortDirection]);

  function ordenarPor(coluna: SortKey) {
    if (sortKey === coluna) {
      setSortDirection(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortKey(coluna);
      setSortDirection("asc");
    }
  }

  function indicadorOrdem(coluna: SortKey) {
    if (sortKey !== coluna) return "↕";
    return sortDirection === "asc" ? "↑" : "↓";
  }

  function limparFiltros() {
    setQ("");
    setP("");
    setUf("");
    setVoto("");
  }

  function alternarFiltroVoto(tipo: VoteFilter) {
    setVoto(atual => atual === tipo ? "" : tipo);
  }

  async function listarVotos(votoIdOverride?: string) {
    setLoading(true);
    setError(null);
    setRows([]);
    setTitulo(null);
    setIdVotacao(null);
    setFallbackOptions([]);
    setConsultado(false);

    if (!votoIdOverride) {
      setChosenId("");
      limparFiltros();
    }

    try {
      const res = await fetch("/api/votos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          votoIdOverride,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.message || "Falha ao consultar votos.");
      }

      if (data?.needChoice && Array.isArray(data?.options)) {
        setFallbackOptions(data.options);
        return;
      }

      setTitulo(data?.titulo || null);
      setIdVotacao(data?.idVotacao || null);
      setRows(data?.rows || []);
      setConsultado(true);

    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  function baixarCSV() {
    const header = ["Nome", "Tipo de voto", "Partido", "UF"];

    const lines = [
      header,
      ...filtered.map(r => [r.nome, r.tipoVoto, r.partido, r.uf]),
    ]
      .map(cols =>
        cols.map(v => {
          const s = (v ?? "").toString();
          return /[",\r\n]/.test(s)
            ? `"${s.replaceAll('"', '""')}"`
            : s;
        }).join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF", lines], {
      type: "text/csv;charset=utf-8;",
    });

    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = downloadUrl;
    a.download = `votos_${idVotacao ?? "dados"}.csv`;

    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
  }

  const colunas: { key: SortKey; label: string }[] = [
    { key: "nome", label: "Nome" },
    { key: "tipoVoto", label: "Tipo de voto" },
    { key: "partido", label: "Partido" },
    { key: "uf", label: "UF" },
  ];

  return (
    <>
      <header className="hero">
        <div className="hero-top">
          <div className="brand-symbol" aria-hidden="true">
            <svg
              width="30"
              height="30"
              viewBox="0 0 30 30"
              fill="none"
            >
              <rect x="3" y="17" width="6" height="10" rx="1" fill="currentColor" />
              <rect x="12" y="10" width="6" height="17" rx="1" fill="currentColor" />
              <rect x="21" y="3" width="6" height="24" rx="1" fill="currentColor" />
            </svg>
          </div>

          <span className="hero-label">
            DADOS ABERTOS
          </span>
        </div>

        <h1>Painel de Votações</h1>

        <p>
          Consulte, explore e exporte os votos nominais
          da Câmara dos Deputados.
        </p>
      </header>

      <main className="dashboard">

        <section className="card consulta">
          <h2>Consultar votação</h2>

          <p className="sub">
            Cole o endereço da página oficial da votação.
          </p>

          <form
            className="row consulta-form"
            onSubmit={e => {
              e.preventDefault();
              if (!loading && url.trim()) listarVotos();
            }}
          >
            <input
              className="input"
              aria-label="URL da votação"
              placeholder="https://www.camara.leg.br/..."
              value={url}
              onChange={e => setUrl(e.target.value)}
            />

            <button
              className="button"
              type="submit"
              disabled={loading || !url.trim()}
            >
              {loading ? "Consultando..." : "Consultar votação"}
            </button>
          </form>

          {loading && (
            <p className="loading-message" role="status">
              Buscando dados da Câmara dos Deputados...
            </p>
          )}

          {error && (
            <div className="error-box" role="alert">
              <strong>Não foi possível consultar a votação.</strong>
              <div>{error}</div>
            </div>
          )}

          {fallbackOptions.length > 0 && (
            <div className="choice-box">
              <p className="sub">
                Encontramos múltiplas votações neste evento.
                Selecione a votação desejada.
              </p>

              <div className="row">
                <select
                  className="select choice-select"
                  aria-label="Escolher votação"
                  value={chosenId}
                  onChange={e => setChosenId(e.target.value)}
                >
                  <option value="">Selecione uma votação...</option>

                  {fallbackOptions.map(opt => (
                    <option key={opt.id} value={opt.id}>
                      {opt.id}
                      {opt.descricao ? ` | ${opt.descricao}` : ""}
                    </option>
                  ))}
                </select>

                <button
                  className="button"
                  disabled={!chosenId || loading}
                  onClick={() => listarVotos(chosenId)}
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
        </section>

        {consultado && rows.length === 0 && (
          <section className="card empty-state">
            Nenhum voto nominal foi encontrado nesta votação.
          </section>
        )}

        {rows.length > 0 && (
          <>
            <section className="card resultado">
              <div className="section-heading">
                <h2>Resultado da votação</h2>

                <span className="badge">
                  {idVotacao ? `Votação ${idVotacao}` : "Votação"}
                </span>
              </div>

              {titulo && (
                <p className="votacao-titulo">{titulo}</p>
              )}

              <div className="placar">
                {([
{ tipo: "sim", label: "Sim", total: placar.sim },
{ tipo: "nao", label: "Não", total: placar.nao },
{ tipo: "abstencao", label: "Abstenções", total: placar.abstencao },
{ tipo: "outros", label: "Outros", total: placar.outros },
                ] as const).map(item => (
                  <button
                    key={item.tipo}
                    className={
                      `score-card score-${item.tipo}` +
                      (voto === item.tipo ? " score-active" : "")
                    }
                    aria-pressed={voto === item.tipo}
                    onClick={() => alternarFiltroVoto(item.tipo)}
                    title={`Filtrar votos: ${item.label}`}
                  >
                    <span className="score-label">{item.label}</span>

                    <strong className="score-number">
                      {item.total}
                    </strong>

                    <span className="score-percent">
                      {formatarPercentual(item.total, placar.total)}
                    </span>
                  </button>
                ))}
              </div>

              <div
                className="proportion-bar"
                role="img"
                aria-label={
                  `${placar.sim} votos sim, ` +
                  `${placar.nao} votos não e ` +
                  `${placar.outros} outros registros`
                }
              >
                <div
                  className="bar-sim"
                  style={{
                    width: `${percentual(placar.sim, placar.total)}%`,
                  }}
                />

                <div
                  className="bar-nao"
                  style={{
                    width: `${percentual(placar.nao, placar.total)}%`,
                  }}
                />

                <div
                  className="bar-outros"
                  style={{
                    width: `${percentual(placar.outros, placar.total)}%`,
                  }}
                />
              </div>

              <div className="placar-footer">
                <strong>{placar.total} registros no total</strong>
                <span>Clique no placar para filtrar os votos.</span>
              </div>
            </section>

            <section className="card votos">
              <div className="section-heading">
                <h2>Votos individuais</h2>

                <button
                  className="button"
                  onClick={baixarCSV}
                  disabled={filtered.length === 0}
                >
                  ↓ Baixar CSV
                </button>
              </div>

              <div className="toolbar">
                <input
                  className="search"
                  aria-label="Filtrar por nome"
                  placeholder="Buscar deputado..."
                  value={q}
                  onChange={e => setQ(e.target.value)}
                />

                <select
                  className="select"
                  aria-label="Filtrar por partido"
                  value={p}
                  onChange={e => setP(e.target.value)}
                >
                  <option value="">Todos os partidos</option>
                  {partidos.map(pp => (
                    <option key={pp} value={pp}>{pp}</option>
                  ))}
                </select>

                <select
                  className="select"
                  aria-label="Filtrar por UF"
                  value={uf}
                  onChange={e => setUf(e.target.value)}
                >
                  <option value="">Todas as UFs</option>
                  {ufs.map(u => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>

                <select
                  className="select"
                  aria-label="Filtrar por tipo de voto"
                  value={voto}
                  onChange={e => setVoto(e.target.value as VoteFilter)}
                >
<option value="">Todos os votos</option>
<option value="sim">Sim</option>
<option value="nao">Não</option>
<option value="abstencao">Abstenções</option>
<option value="outros">Outros</option>
                </select>
              </div>

              <div className="filter-summary">
                <span aria-live="polite">
                  Exibindo <strong>{filtered.length}</strong> de{" "}
                  <strong>{rows.length}</strong> registros
                </span>

                {(q || p || uf || voto) && (
                  <button
                    className="text-button"
                    onClick={limparFiltros}
                  >
                    Limpar filtros
                  </button>
                )}
              </div>

              <div className="tableWrap">
                <table className="table">
                  <thead>
                    <tr>
                      {colunas.map(coluna => (
                        <th
                          key={coluna.key}
                          scope="col"
                          aria-sort={
                            sortKey === coluna.key
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                        >
                          <button
                            className="sort-button"
                            onClick={() => ordenarPor(coluna.key)}
                          >
                            {coluna.label}

                            <span
                              aria-hidden="true"
                              className={
                                sortKey === coluna.key
                                  ? "sort-active"
                                  : "sort-icon"
                              }
                            >
                              {indicadorOrdem(coluna.key)}
                            </span>
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {filtered.map((r, i) => (
                      <tr key={`${r.nome}-${r.uf}-${i}`}>
                        <td className="deputado-nome">{r.nome}</td>

                        <td>
                          <span
                            className={`vote-tag vote-${categoriaVoto(r.tipoVoto)}`}
                          >
                            {r.tipoVoto || "Não informado"}
                          </span>
                        </td>

                        <td>{r.partido}</td>
                        <td>{r.uf}</td>
                      </tr>
                    ))}

                    {filtered.length === 0 && (
                      <tr>
                        <td colSpan={4} className="empty-state">
                          Nenhum registro corresponde aos filtros selecionados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <p className="small">
                O arquivo CSV respeita os filtros e a ordenação da tabela.
              </p>
            </section>
          </>
        )}

        <footer className="footer">
          <div>
            Fonte:{" "}
            <a
              href="https://dadosabertos.camara.leg.br/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Dados Abertos da Câmara dos Deputados
            </a>
          </div>

          <div>
            Painel de Votações
          </div>
        </footer>
      </main>
    </>
  );
}
