
"use client";

import { useMemo, useState } from "react";

import {
  type VotoRow,
  type PartidoResumo,
  CATEGORIAS,
  agruparPorPartido,
  calcularPlacar,
  percentual,
  formatarPercentual,
  exportarCSV,
} from "../lib/votos";

type Props = {
  rows: VotoRow[];
  idVotacao: string | null;
  onSelecionarPartido: (partido: string) => void;
};

type SortKey =
  | keyof PartidoResumo
  | "percentualSim"
  | "percentualNao";

type ModoBarra = "proporcional" | "volume";

const COLUNAS: {
  key: SortKey;
  label: string;
  classe?: string;
}[] = [
  { key: "partido", label: "Partido" },
  { key: "sim", label: "Sim", classe: "numero-sim" },
  { key: "nao", label: "Não", classe: "numero-nao" },
  {
    key: "abstencao",
    label: "Abs.",
    classe: "numero-abstencao",
  },
  {
    key: "outros",
    label: "Outros",
    classe: "numero-outros",
  },
  { key: "total", label: "Total" },
];

export default function ResumoPartidos({
  rows,
  idVotacao,
  onSelecionarPartido,
}: Props) {
  const [modo, setModo] =
    useState<ModoBarra>("proporcional");

  const [sortKey, setSortKey] =
    useState<SortKey>("total");

  const [sortDirection, setSortDirection] =
    useState<"asc" | "desc">("desc");

  const grupos = useMemo(
    () => agruparPorPartido(rows),
    [rows]
  );

  const placar = useMemo(
    () => calcularPlacar(rows),
    [rows]
  );

  const maiorBancada = useMemo(
    () => Math.max(1, ...grupos.map(g => g.total)),
    [grupos]
  );

  const partidosOrdenados = useMemo(() => {
    function valor(grupo: PartidoResumo) {
      if (sortKey === "percentualSim") {
        return percentual(grupo.sim, grupo.total);
      }

      if (sortKey === "percentualNao") {
        return percentual(grupo.nao, grupo.total);
      }

      return grupo[sortKey];
    }

    return [...grupos].sort((a, b) => {
      const va = valor(a);
      const vb = valor(b);

      let comparacao: number;

      if (typeof va === "string") {
        comparacao = va.localeCompare(
          String(vb),
          "pt-BR"
        );
      } else {
        comparacao = va - Number(vb);
      }

      if (comparacao === 0) {
        return a.partido.localeCompare(
          b.partido,
          "pt-BR"
        );
      }

      return sortDirection === "asc"
        ? comparacao
        : -comparacao;
    });
  }, [grupos, sortKey, sortDirection]);

  function ordenarPor(coluna: SortKey) {
    if (sortKey === coluna) {
      setSortDirection(
        atual => atual === "asc" ? "desc" : "asc"
      );
    } else {
      setSortKey(coluna);
      setSortDirection(
        coluna === "partido" ? "asc" : "desc"
      );
    }
  }

  function indicadorOrdem(coluna: SortKey) {
    if (sortKey !== coluna) return "↕";

    return sortDirection === "asc" ? "↑" : "↓";
  }

  function baixarResumoCSV() {
    const cabecalho = [
      "Partido",
      "Sim",
      "Não",
      "Abstenções",
      "Outros",
      "Total de registros",
      "% Sim",
      "% Não",
      "% Abstenções",
      "% Outros",
    ];

    const dados = partidosOrdenados.map(g => [
      g.partido,
      g.sim,
      g.nao,
      g.abstencao,
      g.outros,
      g.total,
      percentual(g.sim, g.total).toFixed(2),
      percentual(g.nao, g.total).toFixed(2),
      percentual(g.abstencao, g.total).toFixed(2),
      percentual(g.outros, g.total).toFixed(2),
    ]);

    exportarCSV(
      `votos_por_partido_${idVotacao ?? "dados"}.csv`,
      cabecalho,
      dados
    );
  }

  return (
    <div className="partidos-panel">
      <div className="section-heading">
        <div>
          <h2>Como votaram os partidos</h2>

          <p className="sub partidos-sub">
            Distribuição dos registros por legenda.
          </p>
        </div>

        <button
          className="button"
          onClick={baixarResumoCSV}
          disabled={grupos.length === 0}
        >
          ↓ Baixar CSV por partido
        </button>
      </div>

      <div className="partidos-controles">
        <div className="mode-control">
          <button
            className={
              modo === "proporcional"
                ? "mode-button mode-active"
                : "mode-button"
            }
            aria-pressed={modo === "proporcional"}
            onClick={() => setModo("proporcional")}
          >
            Proporcional
          </button>

          <button
            className={
              modo === "volume"
                ? "mode-button mode-active"
                : "mode-button"
            }
            aria-pressed={modo === "volume"}
            onClick={() => setModo("volume")}
          >
            Volume de votos
          </button>
        </div>

        <select
          className="select"
          aria-label="Ordenar partidos"
          value={sortKey}
          onChange={e => {
            const chave = e.target.value as SortKey;

            setSortKey(chave);
            setSortDirection(
              chave === "partido" ? "asc" : "desc"
            );
          }}
        >
          <option value="total">
            Ordenar por total
          </option>

          <option value="partido">
            Ordem alfabética
          </option>

          <option value="sim">
            Mais votos Sim
          </option>

          <option value="nao">
            Mais votos Não
          </option>

          <option value="abstencao">
            Mais abstenções
          </option>

          <option value="outros">
            Mais registros em Outros
          </option>

          <option value="percentualSim">
            Maior percentual de Sim
          </option>

          <option value="percentualNao">
            Maior percentual de Não
          </option>
        </select>
      </div>

      <p className="chart-description">
        {modo === "proporcional"
          ? "Cada barra representa 100% dos registros do partido."
          : "O comprimento das barras representa o volume de registros em relação ao partido com mais registros."}
      </p>

      <div className="chart-legend">
        {CATEGORIAS.map(categoria => (
          <span
            className="legend-item"
            key={categoria.tipo}
          >
            <span
              className={
                `legend-dot bar-${categoria.tipo}`
              }
            />

            {categoria.label}
          </span>
        ))}
      </div>

      <div className="tableWrap">
        <table className="table party-table">
          <thead>
            <tr>
              {COLUNAS.map(coluna => (
                <th
                  key={coluna.key}
                  scope="col"
                  className={
                    coluna.key === "partido"
                      ? "party-name-column"
                      : "numeric-column"
                  }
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
                    <span className={coluna.classe}>
                      {coluna.label}
                    </span>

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
            {partidosOrdenados.map(grupo => (
              <tr key={grupo.partido}>
                <td className="party-name-column">
                  <button
                    className="party-link"
                    onClick={() =>
                      onSelecionarPartido(
                        grupo.partido
                      )
                    }
                    title={
                      `Ver votos individuais de ${grupo.partido}`
                    }
                  >
                    {grupo.partido}

                    <span aria-hidden="true">
                      →
                    </span>
                  </button>

                  <div
                    className="party-bar"
                    role="img"
                    aria-label={
                      `${grupo.partido}: ` +
                      `${grupo.sim} Sim, ` +
                      `${grupo.nao} Não, ` +
                      `${grupo.abstencao} abstenções, ` +
                      `${grupo.outros} outros registros`
                    }
                  >
                    {CATEGORIAS.map(categoria => (
                      <div
                        key={categoria.tipo}
                        className={
                          `bar-${categoria.tipo}`
                        }
                        style={{
                          width: `${
                            percentual(
                              grupo[categoria.tipo],
                              modo === "proporcional"
                                ? grupo.total
                                : maiorBancada
                            )
                          }%`,
                        }}
                        title={
                          `${categoria.label}: ` +
                          `${grupo[categoria.tipo]} ` +
                          `(${formatarPercentual(
                            grupo[categoria.tipo],
                            grupo.total
                          )})`
                        }
                      />
                    ))}
                  </div>
                </td>

                {CATEGORIAS.map(categoria => (
                  <td
                    key={categoria.tipo}
                    className={
                      `numeric-column numero-${categoria.tipo}`
                    }
                  >
                    <div
                      className={
                        grupo[categoria.tipo] === 0
                          ? "party-number zero-value"
                          : "party-number"
                      }
                    >
                      {grupo[categoria.tipo]}
                    </div>

                    <div className="party-percent">
                      {formatarPercentual(
                        grupo[categoria.tipo],
                        grupo.total
                      )}
                    </div>
                  </td>
                ))}

                <td className="numeric-column party-total">
                  {grupo.total}
                </td>
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr>
              <th scope="row">Total geral</th>

              {CATEGORIAS.map(categoria => (
                <td
                  key={categoria.tipo}
                  className={
                    `numeric-column numero-${categoria.tipo}`
                  }
                >
                  <strong>
                    {placar[categoria.tipo]}
                  </strong>
                </td>
              ))}

              <td className="numeric-column">
                <strong>{placar.total}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="partidos-footer">
        <strong>
          {grupos.length} legendas ou grupos
          identificados
        </strong>

        <span>
          Clique em uma sigla para consultar
          os votos individuais.
        </span>
      </div>

      <div className="methodology-note">
        <strong>Sobre os dados</strong>

        <p>
          Os percentuais são calculados sobre os
          registros retornados pela API para cada
          partido, e não sobre o tamanho total da
          bancada. Parlamentares ausentes podem
          não estar representados.
        </p>

        <p>
          A categoria Outros inclui registros
          como Art. 17 e demais classificações
          diferentes de Sim, Não e Abstenção.
          A distribuição não representa
          necessariamente a orientação oficial
          das lideranças partidárias.
        </p>
      </div>
    </div>
  );
}
