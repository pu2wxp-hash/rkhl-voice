/**
 * Aplica a marca do RKHL Voice sobre a árvore de trabalho, na CONSTRUÇÃO da imagem
 * (especificação V1, D1). O código-fonte do repositório não muda: o rkhl-release.yml roda este
 * script no runner, constrói as imagens a partir da árvore trocada e descarta a troca.
 *
 * A lista de pontos é FECHADA (rkhl/pontos-da-marca.json). Se um ponto não é encontrado, ou a
 * contagem não bate, o script FALHA: é assim que uma versão nova do original que moveu um texto
 * da marca aparece, no próprio PR de sync, antes de qualquer publicação.
 *
 *   node rkhl/aplicar-marca.mjs [--raiz <pasta>]   aplica a lista sobre a árvore (padrão: a raiz
 *                                                  do repositório deste script)
 *   node rkhl/aplicar-marca.mjs --texto            troca o nome em texto solto (stdin → stdout),
 *                                                  sem tocar em URL; usado nas notas da release.
 *                                                  Aqui a regra "falha se não achar" não vale:
 *                                                  notas sem o nome são normais.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname);
const PONTOS = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "pontos-da-marca.json"), "utf8"));

const out = (line) => process.stdout.write(`${line}\n`);
const fail = (message) => {
  process.stderr.write(`aplicar-marca: ${message}\n`);
  process.exit(1);
};

/** Quantas vezes `needle` aparece em `text`, sem regex: os pontos têm caracteres especiais. */
function countOf(text, needle) {
  let count = 0;
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) count += 1;
  return count;
}

/**
 * Troca o nome do produto em texto solto, preservando URLs e caminhos de repositório:
 * uma ocorrência precedida de "/" (como em DeskLabs-OpenSource/DeskVoice/pull/…) fica como está.
 */
export function trocarNomeEmTexto(text) {
  const { de, para } = PONTOS.nomeDoProduto;
  let result = "";
  let last = 0;
  for (let i = text.indexOf(de); i !== -1; i = text.indexOf(de, i + de.length)) {
    const keep = i > 0 && text[i - 1] === "/";
    result += text.slice(last, i) + (keep ? de : para);
    last = i + de.length;
  }
  return result + text.slice(last);
}

function aplicar(root) {
  const changed = [];
  const readText = (file) => {
    const abs = path.join(root, file);
    if (!fs.existsSync(abs)) fail(`${file}: o arquivo não existe. A lista fechada está desatualizada?`);
    return fs.readFileSync(abs, "utf8");
  };
  const writeText = (file, text) => fs.writeFileSync(path.join(root, file), text);

  // 1. As substituições pontuais (telas, título da aba, tokens do acento, repositório): primeiro,
  //    porque algumas consomem ocorrências de "DeskVoice" que a troca de nome não deve ver.
  for (const ponto of PONTOS.substituicoes) {
    const vezes = ponto.vezes ?? 1;
    const text = readText(ponto.arquivo);
    const found = countOf(text, ponto.de);
    if (found !== vezes) {
      fail(`${ponto.arquivo} (${ponto.ponto}): esperava ${vezes} ocorrência(s) do texto original, achei ${found}. O original moveu este ponto: atualize rkhl/pontos-da-marca.json.`);
    }
    writeText(ponto.arquivo, text.split(ponto.de).join(ponto.para));
    changed.push(`${ponto.arquivo}: ${ponto.ponto}`);
  }

  // 2. A troca do nome do produto, arquivo a arquivo, com a contagem conferida.
  const { de, para, arquivos } = PONTOS.nomeDoProduto;
  for (const { arquivo, vezes } of arquivos) {
    const text = readText(arquivo);
    const found = countOf(text, de);
    if (found !== vezes) {
      fail(`${arquivo}: esperava ${vezes} ocorrência(s) de "${de}", achei ${found}. O original mudou este texto: atualize rkhl/pontos-da-marca.json.`);
    }
    writeText(arquivo, text.split(de).join(para));
    changed.push(`${arquivo}: "${de}" → "${para}" (${vezes}x)`);
  }

  // 3. Os arquivos da marca (logos, ícone, componente).
  for (const { de: origem, para: destino } of PONTOS.arquivos) {
    const from = path.join(root, origem);
    if (!fs.existsSync(from)) fail(`${origem}: o arquivo da marca não existe.`);
    const to = path.join(root, destino);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
    changed.push(`${destino}: copiado de ${origem}`);
  }

  // 4. Os anexos (o CSS do logo por tema, no fim do globals.css).
  for (const { arquivo, deArquivo } of PONTOS.anexos) {
    const extra = fs.readFileSync(path.join(root, deArquivo), "utf8");
    const text = readText(arquivo);
    if (text.includes(extra)) fail(`${arquivo}: o anexo de ${deArquivo} já está lá. O script rodou duas vezes sobre a mesma árvore?`);
    writeText(arquivo, `${text}\n${extra}`);
    changed.push(`${arquivo}: anexado ${deArquivo}`);
  }

  out(`A marca foi aplicada: ${changed.length} ponto(s).`);
  for (const line of changed) out(`  ${line}`);
}

function main() {
  const args = process.argv.slice(2);
  if (args[0] === "--texto") {
    let input = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (input += chunk));
    process.stdin.on("end", () => process.stdout.write(trocarNomeEmTexto(input)));
    return;
  }
  const raizAt = args.indexOf("--raiz");
  const root = raizAt === -1 ? path.resolve(SCRIPT_DIR, "..") : path.resolve(args[raizAt + 1] ?? fail("--raiz espera uma pasta"));
  aplicar(root);
}

main();
