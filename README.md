# 🐉 D&D Creator — Gerenciador de Personagens

Gerenciador de personagens de **Dungeons & Dragons**, mobile-first, em português, feito para jogadores iniciantes — e útil para veteranos também.

> **Nota:** este repositório é a versão **React + Vite** do gerenciador, igual à versão hospedada no Muse: mesmos recursos, visual de pergaminho com HUD escuro e dourado e retratos pintados das classes, pronta para publicar na Vercel. Não há servidor nem banco de dados — cada usuário salva os personagens **no próprio aparelho** (ver “Salvamento local” abaixo).
>
> **Compatibilidade:** as chaves de salvamento são as mesmas da versão estática anterior (`dnd-creator-chars-v1`, `dnd-creator-dice-history-v1`, `dnd-creator-draft-v1`) e o formato dos personagens/backups é o mesmo — quem já tinha personagens salvos neste navegador/endereço continua com eles, e backups antigos podem ser importados.

## Como rodar

Requer Node.js 18+.

```bash
npm install     # instala react, react-dom, vite
npm run dev     # desenvolvimento (http://localhost:5173)
npm run build   # gera a versão de produção em dist/
npm run preview # testa a versão de produção localmente
```

## Publicar na Vercel

1. Importe este repositório na Vercel (framework **Vite** é detectado automaticamente).
2. Build command: `npm run build` · Output directory: `dist` (padrões do Vite, não precisa mudar).
3. Não precisa de variáveis de ambiente, banco de dados nem login.
4. Atenção: os dados de cada usuário ficam no navegador dele **naquele endereço**. Se trocar o domínio depois, para o usuário é um salvamento novo — oriente a exportar o backup antes e importar no endereço novo.

Estrutura: `index.html` (entrada do Vite), `src/main.jsx`, `src/App.jsx` (telas), `src/data.js` (catálogos PT-BR), `src/rules.js` (motor de regras), `src/storage.js` (salvamento local e backup), `src/styles.css` (pergaminho claro + HUD escuro/dourado), `src/portraits.js` (pinturas originais embutidas como data URI: party na taverna, 13 retratos de classe e aventureiro — sem arte oficial de D&D).

## 💾 Salvamento local (importante — leia antes de publicar na Vercel)

Não há banco de dados, conta nem servidor guardando personagens. A Vercel só entrega os arquivos do site; **cada usuário salva os próprios dados no próprio aparelho**:

- Os personagens ficam no `localStorage` **deste navegador, neste aparelho, neste endereço (origem) do site** — por exemplo, o domínio da Vercel em que a pessoa abriu o link. Abrir por outro endereço/domínio, outro navegador ou outro aparelho é um salvamento separado, começando vazio. **Não sincroniza** entre aparelhos.
- Limpar os dados do navegador (ou desinstalar/trocar de aparelho) **apaga** os personagens daquele navegador.
- O espaço local é limitado (em geral ~5 MB por site). Por isso a imagem enviada é **reduzida/comprimida automaticamente** antes de salvar (máx. ~800 px, JPEG) e, se o espaço encher, o app mostra um aviso visível em vez de quebrar — exporte o backup e remova imagens/personagens antigos.
- **Backup é a forma de guardar e transferir**: na tela inicial, “Exportar backup (JSON)” baixa um arquivo com todos os personagens (e o histórico de dados); “Importar backup” lê esse arquivo em outro aparelho/navegador, com confirmação e opção de substituir ou mesclar. Faça isso de vez em quando e antes de trocar de aparelho.
- Tudo salva sozinho a cada alteração (PV, itens, magias, moedas, condições, notas, imagem, histórico de dados). Um rascunho de criação/edição não salvo também fica guardado neste navegador e é recuperado ao reabrir a criação/edição; cancelar descarta o rascunho.
- Chaves usadas (compatíveis com quem já usava): `dnd-creator-chars-v1` (personagens), `dnd-creator-dice-history-v1` (histórico) e `dnd-creator-draft-v1` (rascunho). Dados ilegíveis/corrompidos não são apagados de cara: uma cópia bruta fica guardada com o sufixo `-corrompido` para recuperação manual.

## O que ele faz

### Tela inicial
- Só dois botões: **Criar personagem** (largura toda) e **Biblioteca**. Não há botão aleatório na tela inicial.
- Os cartões da party mostram a **imagem do personagem no quadrado ao lado do nome**, com selo de nível sobreposto (imagem enviada pelo jogador ou ilustração da classe).

### Criação — duas formas
- **Criar personagem** (direto): só os campos e os dados — raça, origem, classe, subclasse, antecedente, tendência e atributos, tudo por lista suspensa, sem explicações de iniciante.
- **Criar meu primeiro personagem** (guiado): criação em 3 passos com um cartão explicando cada escolha em linguagem simples — o que é, o que você ganha e como é jogar.
- **Personagem aleatório só existe na criação**: sorteia um herói completo no rascunho para revisar e salvar. Não existe na tela inicial nem na edição.

### Ficha (HUD de jogo, compacta — ~1,6 telas)
- **Imagem limpa**: só o retrato, sem botão “Gerar imagem”, sem selo “Imagem personalizada” e sem selo de tendência (“Luz heroica”).
- PV com barra, nível/XP, descansos curto e longo, bônus de proficiência, sentidos passivos (Percepção, Investigação, Intuição).
- 6 atributos com a salvaguarda embutida em cada um, e as **18 perícias** em grade, tudo rolável com um toque (vantagem/desvantagem).
- Condições e exaustão, efeitos aplicados e avisos.
- **Tudo que é exclusivo de combate fica na aba Ataques**, não na Ficha.

### Ataques (HUD escuro e dourado)
- CA, iniciativa rolável, deslocamento, dano/cura **por tipo de dano**, PV temporários, concentração e testes contra a morte.
- Ataques com rolagem de acerto e dano (com crítico), magias com CD, espaços como orbes e grimório com descrição completa.

### Dados
- Rolador gamificado: d4 a d100, expressões como `2d6+3` e `1d20+5`, vantagem/desvantagem, total em losango (dourado no crítico) e histórico.

### Mochila (HUD escuro e dourado)
- Moedas em discos, carga segmentada, sintonização (máx. 3), itens com equipar/sintonizar. Equipar aplica o efeito do item na ficha.

### História
- Guia “Entenda seu personagem” + história/notas com salvamento automático.

### Imagem — novo esquema
- **“Gerar imagem” não gera nada dentro do app**: só mostra um **prompt já estruturado** (em inglês, recomendado, ou português) para copiar e gerar a imagem onde o jogador quiser.
- **Trocar a imagem só na edição do personagem**: enviar JPG, PNG ou WebP (reduzida/comprimida automaticamente antes de salvar), ou remover para voltar à ilustração da classe.

### Biblioteca SRD (local, offline)
- **319 magias, 237 equipamentos e 362 itens mágicos existem no SRD 5.1.** Esta cópia inclui um **subconjunto representativo e completo em PT-BR, embutido no app**: **59 magias, 49 equipamentos e 40 itens mágicos** (148 entradas), todos com descrição completa, em `data.js` (`CATALOG`). Busca, filtros e descrições funcionam localmente, sem internet e sem servidor.
- **Descrições carregam automaticamente** ao abrir o personagem. Não há botão “Buscar descrição na biblioteca”.
- **Adicionar só pela Biblioteca**: não há botões “+ Item” nem “+ Magia”. Dentro da Biblioteca fica “Criar item/magia manualmente”, para suplementos e homebrew.
- **Limite honesto do SRD**: magias e itens de suplementos pagos não estão no SRD e não estão aqui — cadastre manualmente pela Biblioteca.

### Motor de regras (o jogo conectado)
Um único motor (`computeDerived` em `app.js`) recalcula a ficha inteira a partir de itens equipados/sintonizados, magias ativas, condições, exaustão, raça, classe, antecedente e efeitos manuais:
- Item que aumenta atributo entra sozinho nos atributos, salvaguardas, perícias, PV, CA, iniciativa, deslocamento, ataques e carga (ex.: Amuleto da Saúde deixa CON 19; Cinto de Força de Gigante deixa FOR 21).
- Conjurar consome espaço, ativa o efeito e respeita concentração (dano pede teste de concentração CD 10 ou metade do dano).
- Condições aplicam vantagem/desvantagem, deslocamento e falhas automáticas; exaustão aplica os 6 níveis.
- Dano por tipo respeita resistência (metade), imunidade (0) e vulnerabilidade (dobro).
- O que a regra deixa à escolha do jogador (tipo de energia, talento, fúria, homebrew) pode ser cadastrado como **efeito manual**, inclusive ligado a um item ou magia. A ficha lista todos os efeitos aplicados e avisos (sobrecarga, sintonização acima de 3).

## Catálogo incluído (`data.js`)

- **27 raças**, **13 classes** com **55 subclasses**, **14 origens**, **13 antecedentes**, **9 tendências** — todos com explicação para iniciantes.
- **18 perícias** do D&D 5e, **15 condições**, 13 tipos de dano.
- Magias iniciais por classe conjuradora, armas e ganchos de história.
- Biblioteca SRD embutida: 59 magias, 49 equipamentos e 40 itens mágicos (subconjunto representativo; totais do SRD: 319 / 237 / 362).

## Modelo de dados

Um personagem salvo em `localStorage` (chave `dnd-creator-chars-v1`) é um objeto JSON, por exemplo:

```json
{
  "id": "c...",
  "name": "Thamior Sombrio",
  "raceId": "elfo", "originId": "floresta", "classId": "barbaro",
  "subclass": "Caminho do Berserker",
  "backgroundId": "forasteiro", "alignment": "CM",
  "level": 1, "xp": 0,
  "attrs": { "for": 16, "des": 14, "con": 15, "int": 10, "sab": 12, "car": 8 },
  "hp": 13, "maxHp": 13, "baseMaxHp": 13, "tempHp": 0,
  "skills": { "Atletismo": { "prof": true, "exp": false } },
  "saves": ["Força", "Constituição"],
  "attacks": [{ "name": "Machado de batalha", "damage": "1d8", "mod": "for", "type": "Cortante" }],
  "spells": [{ "name": "Bola de Fogo", "lv": 3, "school": "Evocação", "desc": "..." }],
  "slots": { "total": 2, "used": 0 },
  "items": [{ "name": "Amuleto da Saúde", "qty": 1, "weight": 0.5, "equipped": true, "attuned": true, "requiresAttunement": true, "effect": [{ "k": "attrSet", "attr": "con", "v": 19 }] }],
  "coins": { "ouro": 15, "prata": 8, "cobre": 12 },
  "conditions": ["envenenado"], "exhaustion": 0,
  "activeSpells": ["Bênção"], "concentrating": null,
  "manualEffects": [{ "name": "Fúria", "effects": [{ "k": "damageBonus", "v": 2 }], "linkedTo": null }],
  "image": null,
  "story": "Procura alguém que desapareceu...",
  "deathSaves": { "ok": 0, "fail": 0 }
}
```

Os valores derivados (CA, PV máximo, modificadores, perícias, iniciativa, carga, CD de magia) **não são salvos**: são recalculados pelo motor de regras a cada abertura, a partir dos dados acima.

## Arquivos

| Arquivo | Papel |
|---|---|
| `index.html` | Estrutura: party, escolha de criação, criação em 3 passos, edição, Biblioteca, ficha em abas, prompt de imagem |
| `styles.css` | Visual mobile-first: pergaminho/carmesim + HUD escuro e dourado; alvos de toque com no mínimo 44 px |
| `app.js` | Toda a lógica: CRUD, criação, aleatório (só na criação), motor de regras, ficha, Biblioteca, dados |
| `data.js` | Catálogo: 27 raças, 13 classes / 55 subclasses, origens, antecedentes, tendências, perícias, condições e Biblioteca SRD embutida |
| `README.md` | Este arquivo |

## O que é simplificado em relação ao app hospedado

- **Só `localStorage`**: os dados ficam neste navegador, não sincronizam entre aparelhos e não há servidor nem banco de dados.
- **Sem geração de imagem dentro do app**: o botão “Gerar imagem” só entrega o prompt; a imagem é gerada fora do app e enviada na edição. Sem imagem enviada, o retrato é a pintura original da classe (13 retratos embutidos no app, mais a party da tela inicial), com clima por tendência.
- **Biblioteca SRD parcial**: 59 magias, 49 equipamentos e 40 itens mágicos incluídos (o SRD completo tem 319 / 237 / 362). O restante pode ser cadastrado manualmente dentro da Biblioteca.
- **Motor de regras com efeitos conhecidos mapeados**: magias e itens fora do catálogo embutido caem no efeito manual ligado ao item ou magia.

## Roadmap

- [x] Exportar/importar personagens em JSON (backup na tela inicial)
- [ ] Ampliar a Biblioteca SRD embutida até os 319 / 237 / 362
- [ ] Fichas de NPC e monstros rápidos para o mestre
- [ ] Modo mesa: compartilhar a party por link

## Licença

Conteúdo original do projeto. Dungeons & Dragons é marca da Wizards of the Coast; este projeto não usa arte, texto ou material oficial da WotC. O conteúdo SRD usado na Biblioteca é o System Reference Document 5.1, sob a Open Game License.
