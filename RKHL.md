# RKHL Voice

Este repositório é o **RKHL Voice**: um fork do [DeskVoice](https://github.com/DeskLabs-OpenSource/DeskVoice)
que publica as mesmas imagens com a marca ROCKHILL. Baseado no DeskVoice (MIT); a licença original
está intacta em [`LICENSE`](LICENSE). O código-fonte do produto não muda: a marca entra só na hora
de construir a imagem, por um script sobre uma lista fechada de pontos. É isso que mantém a
sincronização com o original barata: um `git merge` da tag dele, quase sempre sem conflito.

A especificação que governa este fork mora no cérebro do Luciano, em
`01 Projetos/RKHL Voice/Especificações/RKHL Voice — Especificação V1 — Implantação com a marca ROCKHILL.md`.

## O que é nosso e onde mora

| Caminho | O que é |
|---|---|
| [`rkhl/marca/`](rkhl/marca) | Os SVGs do molde aprovado, o componente da assinatura, o CSS de troca de tema e o [`marca.json`](rkhl/marca/marca.json) |
| [`rkhl/pontos-da-marca.json`](rkhl/pontos-da-marca.json) | A lista fechada de pontos onde a marca entra: arquivos, contagens e substituições exatas |
| [`rkhl/aplicar-marca.mjs`](rkhl/aplicar-marca.mjs) | Aplica a lista na árvore do runner, na hora do build. Falha se um ponto sumiu ou mudou de contagem |
| [`rkhl/cerca-marca.mjs`](rkhl/cerca-marca.mjs) | A cerca: confere a árvore trocada (`--arvore`) e a imagem construída (`--imagem`), e reprova "DeskVoice" sobrevivente |
| [`rkhl/capturas/`](rkhl/capturas) | Os testes de tela que fotografam a marca nas cinco telas, nos dois temas e nas duas larguras |
| [`.github/workflows/rkhl-release.yml`](.github/workflows/rkhl-release.yml) | Constrói, confere e publica as imagens com a marca, e cria a release do fork |
| [`.github/workflows/rkhl-sincronizar.yml`](.github/workflows/rkhl-sincronizar.yml) | Toda segunda busca a última release estável do original e abre o PR de sync |
| [`RKHL.md`](RKHL.md) | Este arquivo |

## Arquivos do original que mudaram

Um só: [`deploy/images.env`](deploy/images.env), onde `DESKVOICE_IMAGE_PREFIX` passou a apontar
para `ghcr.io/pu2wxp-hash`. É a linha que o próprio arquivo diz que um fork muda. Todo o resto da
árvore é idêntico ao original, e o `rkhl-sincronizar` avisa no PR de sync quando o original mexe
num caminho sensível.

O ramo de trabalho do fork é o **`rkhl`**. A `main` do fork não é usada nem sincronizada.

## Versões e quarentena

- O fork usa **o mesmo número de versão do original**, sem sufixo: a imagem
  `ghcr.io/pu2wxp-hash/deskvoice-panel:0.59.1` é o DeskVoice 0.59.1 com a marca.
- Só entra release **estável** do original (tag `vX.Y.Z`, sem rascunho nem pré-versão) com
  **7 dias ou mais** de publicada: a quarentena deixa o original consertar uma versão quebrada
  antes de ela chegar aqui.
- A tag do fork nasce **só** pelo `rkhl-release.yml`, via API (`gh release create --target`),
  nunca por `git push` de tag. As travas R1–R6 do workflow conferem prefixo, ancestralidade da
  tag do original, ausência da tag no fork, quarentena, ancestralidade no `rkhl` e o número do
  `CHANGELOG.md` antes de publicar.
- A imagem publicada é **a mesma** construída e conferida no job de build: passa de um job ao
  outro por `docker save`/`docker load`, com o Id comparado, e nunca é reconstruída.

## Como conferir depois de cada sync

O PR de sync (`sync/vX.Y.Z`) já roda tudo sozinho; a conferência humana é ler o que ele diz:

1. **O ensaio do `rkhl-release` está verde?** Ele constrói as três imagens com a marca e roda a
   cerca. Se o original moveu um texto da marca, o `aplicar-marca` falha ali, antes do merge: a
   correção é atualizar [`rkhl/pontos-da-marca.json`](rkhl/pontos-da-marca.json) no próprio PR.
2. **O corpo do PR avisa workflow novo?** Workflow novo do original nasce ligado no fork. Revise
   e desligue nas configurações do repositório se for de publicação ou só servir ao original.
3. **O corpo avisa migration nova ou caminho sensível** (`db/migrations`, `deploy/`, `install/`,
   `Dockerfile`, `package.json`, `tokens.css`)? Leia o diff desses arquivos antes de juntar.
4. **Junte com "Create a merge commit"**, nunca squash nem rebase: a trava R2 exige a tag do
   original como ancestral do commit publicado.
5. Depois do merge, rode o `rkhl-release` por `workflow_dispatch` com a versão e `ensaio: true`;
   verde, rode de novo com `ensaio: false` para publicar e criar a release.
6. Na instalação, a atualização é a do produto: [`install/update.sh`](install/update.sh), e a
   saúde se lê com [`install/healthcheck.sh`](install/healthcheck.sh).

## Crédito

RKHL Voice é baseado no [DeskVoice](https://github.com/DeskLabs-OpenSource/DeskVoice), central
telefônica open source operada por agentes de IA, publicado sob a licença MIT pela comunidade
DeskLabs. A visão do produto está em [`VISION.md`](VISION.md). Obrigado a quem o constrói.
