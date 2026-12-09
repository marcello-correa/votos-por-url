
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painel de Votações | Câmara dos Deputados",
  description:
    "Consulte, explore e exporte os votos nominais da Câmara dos Deputados. Uma ferramenta independente baseada em dados abertos.",
  applicationName: "Painel de Votações",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
