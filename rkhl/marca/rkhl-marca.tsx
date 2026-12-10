/*
 * A assinatura da marca do RKHL Voice (molde aprovado em 09/12/2026): o logo ROCKHILL como
 * arquivo, seguido de "Voice" na tipografia do painel. Este arquivo mora em rkhl/marca/ e entra
 * na árvore como apps/panel/src/ui/rkhl-marca.tsx só na construção da imagem, pelo
 * rkhl/aplicar-marca.mjs: o código-fonte do original não muda.
 *
 * Os dois logos saem no HTML e o CSS (anexado a globals.css pelo mesmo script) mostra o do tema
 * ativo, seguindo o sistema e o data-theme forçado, como os tokens light-dark() fazem.
 */

const TAMANHOS = {
  /** Login: logo 120 px, "Voice" 28 px. */
  entrada: { logo: "w-[120px]", texto: "text-[28px]" },
  /** Convite e compartilhamento: logo 120 px, "Voice" 28 px. */
  pagina: { logo: "w-[120px]", texto: "text-[28px]" },
  /** Lateral (104 px) e cabeçalho no celular (100 px): "Voice" 22 px. */
  painel: { logo: "w-[100px] lg:w-[104px]", texto: "text-[22px]" },
  /** Tela de suspensão: logo 104 px, "Voice" 22 px. */
  suspensa: { logo: "w-[104px]", texto: "text-[22px]" },
} as const;

export function RkhlMarca({ tamanho }: { tamanho: keyof typeof TAMANHOS }) {
  const t = TAMANHOS[tamanho];
  return (
    <>
      <img src="/rkhl-claro.svg" alt="" className={`rkhl-logo-claro block ${t.logo}`} />
      <img src="/rkhl-escuro.svg" alt="" className={`rkhl-logo-escuro block ${t.logo}`} />
      <span className={`${t.texto} leading-none font-bold tracking-[-0.01em]`}>Voice</span>
    </>
  );
}
