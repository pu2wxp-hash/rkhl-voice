/**
 * Cerca da marca do RKHL Voice (especificação V1, D1).
 * dono: @pu2wxp-hash
 * motivo: a imagem publicada tem de ser a que carrega a marca; sem esta cerca, um ponto movido
 *   pelo original sairia publicado com "DeskVoice" na tela, e ninguém veria antes de quem usa.
 * revisar em: 2027-06-10, ou quando o original mudar o Dockerfile do painel.
 *
 * Confere duas coisas, depois do rkhl/aplicar-marca.mjs e da construção:
 *   1. a ÁRVORE trocada (--arvore), que é a que entra nas imagens de voz e de rotinas:
 *      cada ponto da lista fechada com o texto original ausente e o novo presente;
 *   2. a IMAGEM do painel (--imagem): docker create e cópia de /app/apps/panel/.next e
 *      /app/apps/panel/public (Dockerfile:41-43). No .next, sem os *.map (eles trazem o
 *      código-fonte com comentários), nenhuma ocorrência de "DeskVoice" com essa grafia exata
 *      fora da lista de permitidos; o repositório do fork presente no bundle; o logo em public/;
 *      o ícone como rota compilada de app/icon.svg no manifesto de rotas do app.
 *
 * A cerca NÃO procura "DeskVoice" solto nas imagens de voz e de rotinas: elas levam comentários
 * e testes do original, que ninguém vê.
 *
 *   node rkhl/cerca-marca.mjs --arvore <pasta trocada> --imagem <ref da imagem do painel>
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname);
const PONTOS = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "pontos-da-marca.json"), "utf8"));

/** Fechada: só o identificador do worklet de áudio, que é código e não texto de tela.
 *  Ocorrência fora da lista reprova e vira ponto novo em pontos-da-marca.json, ou um permitido
 *  novo, com motivo, no PR. */
const PERMITIDOS = ["DeskVoiceCapture"];

const out = (line) => process.stdout.write(`${line}\n`);
const problems = [];
const check = (ok, label, detail) => {
  if (ok) out(`  ok: ${label}`);
  else problems.push(detail ? `${label}: ${detail}` : label);
};

function countOf(text, needle) {
  let count = 0;
  for (let i = text.indexOf(needle); i !== -1; i = text.indexOf(needle, i + needle.length)) count += 1;
  return count;
}

function walk(dir, keep) {
  const found = [];
  const visit = (rel) => {
    for (const entry of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const child = rel === "" ? entry.name : `${rel}/${entry.name}`;
      if (entry.isDirectory()) visit(child);
      else if (entry.isFile() && keep(child)) found.push(child);
    }
  };
  visit("");
  return found;
}

function conferirArvore(root) {
  out("A árvore trocada (vai para as imagens de voz e de rotinas):");
  const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
  for (const ponto of PONTOS.substituicoes) {
    const text = read(ponto.arquivo);
    check(countOf(text, ponto.de) === 0 && countOf(text, ponto.para) >= 1, `${ponto.arquivo}: ${ponto.ponto}`, "o texto original ainda está lá, ou o novo não está");
  }
  const { de, para, arquivos } = PONTOS.nomeDoProduto;
  for (const { arquivo, vezes } of arquivos) {
    const text = read(arquivo);
    check(countOf(text, de) === 0 && countOf(text, para) >= vezes, `${arquivo}: "${para}" (${vezes}x) sem "${de}"`, `sobrou "${de}", ou "${para}" não chegou a ${vezes}`);
  }
  for (const { de: origem, para: destino } of PONTOS.arquivos) {
    const equal = fs.existsSync(path.join(root, destino)) && fs.readFileSync(path.join(root, destino)).equals(fs.readFileSync(path.join(SCRIPT_DIR, "..", origem)));
    check(equal, `${destino}: igual a ${origem}`, "não existe ou difere do arquivo da marca");
  }
  for (const { arquivo, deArquivo } of PONTOS.anexos) {
    check(read(arquivo).includes(fs.readFileSync(path.join(root, deArquivo), "utf8")), `${arquivo}: carrega o anexo de ${deArquivo}`, "o anexo não está lá");
  }
}

/** Copia /app/apps/panel/.next e /app/apps/panel/public da imagem para uma pasta temporária. */
function extrairPainel(image) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "rkhl-cerca-"));
  const container = execFileSync("docker", ["create", image], { encoding: "utf8" }).trim();
  try {
    // O `docker cp` direto para uma pasta recusa, em Dockers mais novos (o do runner do GitHub),
    // os symlinks do standalone do Next que apontam para fora da pasta copiada ("invalid
    // symlink"). O stream tar (`docker cp … -`) não passa por essa validação, e o tar os grava
    // como symlinks comuns; a varredura nunca os segue (walk só visita arquivos).
    for (const [de, para] of [["/app/apps/panel/.next", ".next"], ["/app/apps/panel/public", "public"]]) {
      const destino = path.join(dir, para);
      const tarFile = path.join(dir, `${para}.tar`);
      fs.mkdirSync(destino);
      const fd = fs.openSync(tarFile, "w");
      try {
        execFileSync("docker", ["cp", `${container}:${de}`, "-"], { stdio: ["ignore", fd, "inherit"] });
      } finally {
        fs.closeSync(fd);
      }
      execFileSync("tar", ["-xf", tarFile, "-C", destino, "--strip-components=1"]);
      fs.rmSync(tarFile);
    }
  } finally {
    execFileSync("docker", ["rm", "-f", container], { stdio: "ignore" });
  }
  return dir;
}

function conferirPainel(image, treeRoot) {
  out(`A imagem do painel (${image}):`);
  const dir = extrairPainel(image);

  // 1. Nenhum "DeskVoice" com essa grafia exata no .next, fora dos *.map e da lista de permitidos.
  const marca = Buffer.from(PONTOS.nomeDoProduto.de);
  const foras = [];
  for (const file of walk(path.join(dir, ".next"), (f) => !f.endsWith(".map"))) {
    const data = fs.readFileSync(path.join(dir, ".next", file));
    for (let i = data.indexOf(marca); i !== -1; i = data.indexOf(marca, i + marca.length)) {
      const rest = data.toString("utf8", i, Math.min(i + 40, data.length));
      if (!PERMITIDOS.some((allowed) => rest.startsWith(allowed))) foras.push(`.next/${file}: …${rest.slice(0, 30)}…`);
    }
  }
  check(foras.length === 0, `nenhum "${PONTOS.nomeDoProduto.de}" no .next fora da lista de permitidos (${PERMITIDOS.join(", ")})`, `ocorrência(s) fora da lista — ponto novo da marca ou permitido novo, com motivo, no PR:\n    ${foras.slice(0, 20).join("\n    ")}`);

  // 2. O repositório do fork no bundle: é o campo `repository` do package.json trocado, que a
  //    tela de atualização lê; sem ele a tela consultaria as releases do original.
  const repository = JSON.parse(fs.readFileSync(path.join(treeRoot, "package.json"), "utf8")).repository.replace(/^github:/, "");
  const bundled = walk(path.join(dir, ".next"), (f) => !f.endsWith(".map")).some((file) => fs.readFileSync(path.join(dir, ".next", file)).includes(Buffer.from(repository)));
  check(bundled, `o repositório ${repository} está no bundle do painel`, "não está: a tela de atualização consultaria outro repositório");

  // 3. O logo nos dois temas, byte a byte igual ao da marca, em public/.
  for (const { de: origem, para: destino } of PONTOS.arquivos) {
    if (!destino.startsWith("apps/panel/public/")) continue;
    const inImage = path.join(dir, "public", destino.slice("apps/panel/public/".length));
    const equal = fs.existsSync(inImage) && fs.readFileSync(inImage).equals(fs.readFileSync(path.join(SCRIPT_DIR, "..", origem)));
    check(equal, `${destino.slice("apps/panel/".length)}: o logo está na imagem, igual a ${origem}`, "não está na imagem ou difere");
  }

  // 4. O ícone como rota compilada de app/icon.svg: a rota `icon` no manifesto de rotas do app.
  const manifestPath = path.join(dir, ".next", "server", "app-paths-manifest.json");
  const manifest = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, "utf8")) : {};
  const iconRoute = Object.keys(manifest).find((route) => /\/icon\.svg\/route$|\/icon\/route$/.test(route));
  check(Boolean(iconRoute), `a rota do ícone está no manifesto de rotas do app (${iconRoute ?? "ausente"})`, `o manifesto ${fs.existsSync(manifestPath) ? "não tem rota de ícone" : "não existe"}`);

  fs.rmSync(dir, { recursive: true, force: true });
}

function main() {
  const args = process.argv.slice(2);
  const value = (flag) => {
    const at = args.indexOf(flag);
    return at === -1 ? null : (args[at + 1] ?? null);
  };
  const tree = value("--arvore");
  const image = value("--imagem");
  if (!tree) {
    process.stderr.write("uso: node rkhl/cerca-marca.mjs --arvore <pasta trocada> [--imagem <ref da imagem do painel>]\n");
    process.exit(2);
  }
  conferirArvore(path.resolve(tree));
  if (image) conferirPainel(image, path.resolve(tree));
  if (problems.length > 0) {
    process.stderr.write(`cerca-marca: ${problems.length} problema(s):\n${problems.map((p) => `  - ${p}`).join("\n")}\n`);
    process.exit(1);
  }
  out("cerca-marca: tudo conferido.");
}

main();
