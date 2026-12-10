
"use client";

import { useMemo, useState } from "react";

import ResumoPartidos from "./components/ResumoPartidos";

import {
  type VotoRow,
  type VoteFilter,
  CATEGORIAS,
  categoriaVoto,
  calcularPlacar,
  percentual,
  formatarPercentual,
  normalizarPartido,
  exportarCSV,
} from "./lib/votos";

type SortKey = keyof VotoRow;
type Aba = "individual" | "partidos";

export default function Page() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const [titulo, setTitulo] =
    useState<string | null>(null);

  const [idVotacao, setIdVotacao] =
    useState<string | null>(null);

  const [rows, setRows] = useState<VotoRow[]>([]);

  const [consultado, setConsultado] =
    useState(false);

  const [fallbackOptions, setFallbackOptions] =
    useState<{ id: string; descricao?: string }[]>([]);

  const [chosenId, setChosenId] = useState("");

  const [aba, setAba] =
    useState<Aba>("individual");

  const [q, setQ] = useState("");
  const [p, setP] = useState("");
  const [uf, setUf] = useState("");

  const [voto, setVoto] =
    useState<VoteFilter>("");

  const [sortKey, setSortKey] =
    useState<SortKey>("nome");

  const [sortDirection, setSortDirection] =
    useState<"asc" | "desc">("asc");

  const partidos = useMemo(
    () =>
      Array.from(
        new Set(
          rows.map(r => normalizarPartido(r.partido))
        )
      ).sort((a, b) => a.localeCompare(b, "pt-BR")),
    [rows]
  );

  const ufs = useMemo(
    () =>
      Array.from(new Set(rows.map(r => r.uf)))
        .filter(Boolean)
        .sort(),
    [rows]
  );

  const placar = useMemo(
    () => calcularPlacar(rows),
    [rows]
  );

  const filtered = useMemo(() => {
    const resultado = rows.filter(r =>
      (
        !q ||
        r.nome.toLowerCase().includes(
          q.trim().toLowerCase()
        )
      ) &&
      (
        !p ||
        normalizarPartido(r.partido) === p
      ) &&
      (!uf || r.uf === uf) &&
      (
        !voto ||
        categoriaVoto(r.tipoVoto) === voto
      )
    );

    return resultado.sort((a, b) => {
      const comparacao =
        (a[sortKey] ?? "").localeCompare(
          b[sortKey] ?? "",
          "pt-BR",
          {
            sensitivity: "base",
            numeric: true,
          }
        );

      return sortDirection === "asc"
        ? comparacao
        : -comparacao;
    });
  }, [
    rows,
    q,
    p,
    uf,
    voto,
    sortKey,
    sortDirection,
  ]);

  function ordenarPor(coluna: SortKey) {
    if (sortKey === coluna) {
      setSortDirection(
        d => d === "asc" ? "desc" : "asc"
      );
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
    setAba("individual");

    setVoto(
      atual => atual === tipo ? "" : tipo
    );
  }

  function selecionarPartido(partido: string) {
    limparFiltros();

    setP(partido);
    setAba("individual");
  }

  async function listarVotos(
    votoIdOverride?: string
  ) {
    setLoading(true);
    setError(null);
    setRows([]);
    setTitulo(null);
    setIdVotacao(null);
    setFallbackOptions([]);
    setConsultado(false);
    setAba("individual");

    if (!votoIdOverride) {
      setChosenId("");
      limparFiltros();
    }

    try {
      const res = await fetch("/api/votos", {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify({
          url: url.trim(),
          votoIdOverride,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data?.message ||
          "Falha ao consultar votos."
        );
      }

      if (
        data?.needChoice &&
        Array.isArray(data?.options)
      ) {
        setFallbackOptions(data.options);
        return;
      }

      setTitulo(data?.titulo || null);
      setIdVotacao(data?.idVotacao || null);

      setRows(
        Array.isArray(data?.rows)
          ? data.rows
          : []
      );

      setConsultado(true);

    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : String(e)
      );
    } finally {
      setLoading(false);
    }
  }

  function baixarCSV() {
    exportarCSV(
      `votos_${idVotacao ?? "dados"}.csv`,
      ["Nome", "Tipo de voto", "Partido", "UF"],
      filtered.map(r => [
        r.nome,
        r.tipoVoto,
        r.partido,
        r.uf,
      ])
    );
  }

  const colunas: {
    key: SortKey;
    label: string;
  }[] = [
    { key: "nome", label: "Nome" },
    { key: "tipoVoto", label: "Tipo de voto" },
    { key: "partido", label: "Partido" },
    { key: "uf", label: "UF" },
  ];

  return (
    <>
      <header className="hero">
        <div className="hero-top">
          <div
            className="brand-symbol"
            aria-hidden="true"
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 30 30"
              fill="none"
            >
              <rect
                x="3"
                y="17"
                width="6"
                height="10"
                rx="1"
                fill="currentColor"
              />

              <rect
                x="12"
                y="10"
                width="6"
                height="17"
                rx="1"
                fill="currentColor"
              />

              <rect
                x="21"
                y="3"
                width="6"
                height="24"
                rx="1"
                fill="currentColor"
              />
            </svg>
          </div>

          <span className="hero-label">
            DADOS ABERTOS · CÂMARA DOS DEPUTADOS
          </span>
        </div>

        <h1>Painel de Votações</h1>

        <p>
          Consulte, explore e exporte os votos
          nominais da Câmara dos Deputados.
        </p>
      </header>

      <main className="dashboard">
        <section className="card consulta">
          <h2>Consultar votação</h2>

          <p className="sub">
            Cole o endereço da página oficial
            da votação.
          </p>

          <form
            className="row consulta-form"
            onSubmit={e => {
              e.preventDefault();

              if (!loading && url.trim()) {
                listarVotos();
              }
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
              {loading
                ? "Consultando..."
                : "Consultar votação"}
            </button>
          </form>

          {loading && (
            <p
              className="loading-message"
              role="status"
            >
              Buscando dados da Câmara
              dos Deputados...
            </p>
          )}

          {error && (
            <div
              className="error-box"
              role="alert"
            >
              <strong>
                Não foi possível consultar a votação.
              </strong>

              <div>{error}</div>
            </div>
          )}

          {fallbackOptions.length > 0 && (
            <div className="choice-box">
              <p className="sub">
                Encontramos múltiplas votações
                neste evento. Selecione a
                votação desejada.
              </p>

              <div className="row">
                <select
                  className="select choice-select"
                  aria-label="Escolher votação"
                  value={chosenId}
                  onChange={e =>
                    setChosenId(e.target.value)
                  }
                >
                  <option value="">
                    Selecione uma votação...
                  </option>

                  {fallbackOptions.map(opt => (
                    <option
                      key={opt.id}
                      value={opt.id}
                    >
                      {opt.id}

                      {opt.descricao
                        ? ` | ${opt.descricao}`
                        : ""}
                    </option>
                  ))}
                </select>

                <button
                  className="button"
                  disabled={!chosenId || loading}
                  onClick={() =>
                    listarVotos(chosenId)
                  }
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}
        </section>

        {consultado && rows.length === 0 && (
          <section className="card empty-state">
            Nenhum voto nominal foi encontrado
            nesta votação.
          </section>
        )}

        {rows.length > 0 && (
          <>
            <section className="card resultado">
              <div className="section-heading">
                <h2>Resultado da votação</h2>

                <span className="badge">
                  {idVotacao
                    ? `Votação ${idVotacao}`
                    : "Votação"}
                </span>
              </div>

              {titulo && (
                <p className="votacao-titulo">
                  {titulo}
                </p>
              )}

              <div className="placar">
                {CATEGORIAS.map(item => (
                  <button
                    key={item.tipo}
                    className={
                      `score-card score-${item.tipo}` +
                      (
                        aba === "individual" &&
                        voto === item.tipo
                          ? " score-active"
                          : ""
                      )
                    }
                    aria-pressed={
                      aba === "individual" &&
                      voto === item.tipo
                    }
                    onClick={() =>
                      alternarFiltroVoto(item.tipo)
                    }
                    title={
                      `Filtrar votos: ${item.label}`
                    }
                  >
                    <span className="score-label">
                      {item.label}
                    </span>

                    <strong className="score-number">
                      {placar[item.tipo]}
                    </strong>

                    <span className="score-percent">
                      {formatarPercentual(
                        placar[item.tipo],
                        placar.total
                      )}
                    </span>
                  </button>
                ))}
              </div>

              <div
                className="proportion-bar"
                role="img"
                aria-label={
                  `${placar.sim} votos sim, ` +
                  `${placar.nao} votos não, ` +
                  `${placar.abstencao} abstenções e ` +
                  `${placar.outros} outros registros`
                }
              >
                {CATEGORIAS.map(item => (
                  <div
                    key={item.tipo}
                    className={`bar-${item.tipo}`}
                    style={{
                      width: `${
                        percentual(
                          placar[item.tipo],
                          placar.total
                        )
                      }%`,
                    }}
                  />
                ))}
              </div>

              <div className="placar-footer">
                <strong>
                  {placar.total} registros no total
                </strong>

                <span>
                  Clique no placar para filtrar
                  os votos.
                </span>
              </div>
            </section>

            <section className="card votos">
              <div
                className="view-tabs"
                role="group"
                aria-label="Visualização dos resultados"
              >
                <button
                  className={
                    aba === "individual"
                      ? "view-tab tab-active"
                      : "view-tab"
                  }
                  aria-pressed={aba === "individual"}
                  onClick={() =>
                    setAba("individual")
                  }
                >
                  Votos individuais
                </button>

                <button
                  className={
                    aba === "partidos"
                      ? "view-tab tab-active"
                      : "view-tab"
                  }
                  aria-pressed={aba === "partidos"}
                  onClick={() =>
                    setAba("partidos")
                  }
                >
                  Por partido
                </button>
              </div>

              {aba === "partidos" ? (
                <ResumoPartidos
                  rows={rows}
                  idVotacao={idVotacao}
                  onSelecionarPartido={
                    selecionarPartido
                  }
                />
              ) : (
                <>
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
                      onChange={e =>
                        setQ(e.target.value)
                      }
                    />

                    <select
                      className="select"
                      aria-label="Filtrar por partido"
                      value={p}
                      onChange={e =>
                        setP(e.target.value)
                      }
                    >
                      <option value="">
                        Todos os partidos
                      </option>

                      {partidos.map(pp => (
                        <option key={pp} value={pp}>
                          {pp}
                        </option>
                      ))}
                    </select>

                    <select
                      className="select"
                      aria-label="Filtrar por UF"
                      value={uf}
                      onChange={e =>
                        setUf(e.target.value)
                      }
                    >
                      <option value="">
                        Todas as UFs
                      </option>

                      {ufs.map(u => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>

                    <select
                      className="select"
                      aria-label="Filtrar por tipo de voto"
                      value={voto}
                      onChange={e =>
                        setVoto(
                          e.target.value as VoteFilter
                        )
                      }
                    >
                      <option value="">
                        Todos os votos
                      </option>

                      {CATEGORIAS.map(item => (
                        <option
                          key={item.tipo}
                          value={item.tipo}
                        >
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="filter-summary">
                    <span aria-live="polite">
                      Exibindo{" "}
                      <strong>{filtered.length}</strong>
                      {" "}de{" "}
                      <strong>{rows.length}</strong>
                      {" "}registros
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
                                onClick={() =>
                                  ordenarPor(coluna.key)
                                }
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
                                  {indicadorOrdem(
                                    coluna.key
                                  )}
                                </span>
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {filtered.map((r, i) => (
                          <tr
                            key={
                              `${r.nome}-${r.uf}-${i}`
                            }
                          >
                            <td className="deputado-nome">
                              {r.nome}
                            </td>

                            <td>
                              <span
                                className={
                                  `vote-tag vote-${
                                    categoriaVoto(
                                      r.tipoVoto
                                    )
                                  }`
                                }
                              >
                                {r.tipoVoto ||
                                  "Não informado"}
                              </span>
                            </td>

                            <td>
                              {normalizarPartido(
                                r.partido
                              )}
                            </td>

                            <td>{r.uf}</td>
                          </tr>
                        ))}

                        {filtered.length === 0 && (
                          <tr>
                            <td
                              colSpan={4}
                              className="empty-state"
                            >
                              Nenhum registro corresponde
                              aos filtros selecionados.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>

                  <p className="small">
                    O arquivo CSV respeita os filtros
                    e a ordenação da tabela.
                  </p>
                </>
              )}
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
            Painel de Votações · Projeto experimental
            e independente
          </div>
        </footer>
      </main>
    </>
  );
}
