# Réimplémentation Node.js de Rhisis — Design (MVP vertical slice)

**Date** : 2026-06-08
**Statut** : Validé (brainstorming) — en attente relecture spec avant plan d'implémentation
**Branche** : `feature/nodejs-port-spec`

## Contexte

Rhisis = émulateur de serveur FlyFF en C#/.NET. Mesuré : **649 fichiers C#, ~49k LOC, 8 projets source + 5 projets test, 27 systèmes de jeu, 3 serveurs** (Login / Cluster / World) + libs partagées (Network, Core, Database, Scripting).

Objectif : réimplémenter en **Node.js (JavaScript pur)**. Approche retenue : **MVP vertical slice d'abord** — construire toute la pile en mince (login → sélection perso → entrée en jeu → déplacement + chat), prouver la fondation réseau/paquet/DB/entité de bout en bout avec le vrai client FlyFF, puis étendre système par système.

## Décisions clés

| Sujet | Décision | Raison |
|---|---|---|
| Ambition | MVP vertical slice d'abord | Risque le plus bas, preuve rapide que la pile fonctionne |
| Langage | JavaScript pur (pas TypeScript) | Choix utilisateur. Validation runtime sur les offsets paquet |
| Base de données | Prisma (introspection) sur le schéma MySQL Rhisis existant | Comptes/persos existants fonctionnent tels quels, mapping auto |
| Emplacement | Nouveau dossier `node/` dans ce repo | Garde le code C# en référence côte-à-côte |
| Vérification e2e | Harnais client protocole headless en JS | Automatisable par agents background, répétable |
| Exécution `/batch` | Par vagues (pas single-shot) | Chaîne de dépendances trop profonde pour tout paralléliser d'emblée |

## Comment fonctionne le protocole FlyFF dans Rhisis (référence)

- **3 serveurs** sur Sylver.Network : Login, Cluster, World. Cluster ↔ World par canal interne (CoreClient).
- **Format fil** : octet magique `0x5E` démarre chaque paquet.
  - Sortant (`FFPacket`) : `[0]=0x5E [1..4]=longueur payload int32 (backpatch à l'envoi) [5..]=payload`. Le ctor écrit `0x5E` + placeholder `0` ; `BuildPacketBuffer()` seek offset 1, écrit `Length-5`.
  - Entrant (`FlyffPacketProcessor`) : en-tête 13 octets (`HeaderSize=13`), longueur lue à offset 5, corps remis à `FFPacket(buffer)` en lecture. `IncludeHeader=false`.
- **Sortant (serveur → client)** : pattern *packet factory*. `new FFPacket()` → `WriteHeader(PacketType.X)` → `Write(champs)` → `client.Send(packet)`. Factories = singletons DI, un par domaine (Chat, Mover, Inventory…).
- **World broadcast** : *snapshots* fusionnés. `FFPacket.StartNewMergedPacket(moverId, SnapshotType.X)` enveloppe dans la commande `0xFFFFFF00` + sous-commande par mover. `PacketFactoryBase.SendToVisible(packet, entity)` → envoi à chaque joueur visible ; `SendToPlayer` = cible unique.
- **Entrant (client → serveur)** : `WorldServerClient.HandleMessage` lit DPID (uint `0xFFFFFFFF`) + header → `PacketType` → `HandlerInvoker.Invoke` → méthode taggée `[HandlerAction(PacketType.X)]` dans classe `[Handler]`. Argument auto-désérialisé : classe `XxxPacket : IPacketDeserializer` avec `Deserialize(stream)`. Handlers = routeurs minces → appellent les *Systems* (logique) → appellent les *factories* (réponse).

Boucle complète :
```
octets socket → FlyffPacketProcessor → FFPacket(buffer)
  → HandleMessage → HandlerInvoker → méthode [HandlerAction]
  → XxxPacket.Deserialize → System (logique jeu)
  → IXxxPacketFactory.SendXxx → new FFPacket → Write champs
  → SendToVisible/SendToPlayer → client.Send → FFPacket.Buffer → socket
```

---

## § 1 — Structure monorepo + ordre de build

npm workspaces sous `node/`. Un package par frontière de projet Rhisis + harnais de test partagé.

```
node/
  package.json            # racine workspaces
  packages/
    net/            # serveur TCP + NetClient + flux paquet  (équiv Sylver.Network)
    protocol/       # FFPacket, FlyffPacketProcessor (cadrage 0x5E),
                    #   enums PacketType/SnapshotType, (dé)sérialiseur, registre handlers
    core/           # conteneur services (DI), chargeur config, logger, helpers, enums communs
    database/       # client Prisma (schéma introspecté) + dépôts
    resources/      # chargeurs données-jeu — MVP charge seulement defines + maps
    login-server/   # app Login  (auth, liste serveurs)
    cluster-server/ # app Cluster (liste/création perso, pre-join)
    world-server/   # app World  (entités, visibilité, mobilité, chat, handlers, factories)
    test-client/    # harnais protocole headless — partagé par tests de chaque package
```

**Ordre build/dépendances (bottom-up — colonne vertébrale séquentielle) :**
```
1. net          (aucune dép)
2. protocol     → net
3. core         → (autonome : conteneur/config/logger)
4. database     → core, prisma
5. resources    → core
6. test-client  → protocol         (util test, utilisé partout)
7. login-server   → net, protocol, core, database
8. cluster-server → net, protocol, core, database
9. world-server   → net, protocol, core, database, resources
```

**Idiomes C# absents en JS pur — remplacements :**

| C# (Rhisis) | Remplacement JS pur |
|---|---|
| Microsoft DI + `[Injectable]` | Conteneur léger **awilix** (enregistrement de modules ; câblage manuel seulement en dernier recours si awilix pèse trop) |
| réflexion attributs `[Handler]`/`[HandlerAction]` | **Registre handlers** explicite : chaque module enregistre `PacketType → fn` ; classes paquet exposent `deserialize(stream)` |

Pas de décorateurs/réflexion — maps d'enregistrement simples, débogables en JS vanilla.

---

## § 2 — Périmètre du MVP slice

Objectif : un vrai client FlyFF se connecte → login → liste/création perso → entre en jeu → bouge + chat. Rien d'autre.

### Flux & paquets par serveur

**Login server**
```
client → connect           server → WELCOME(sessionId)
client → CERTIFY(user,pwd) server → SRVR_LIST(clusters/worlds)  | ERROR(type)
client → PING              server → PONG(time)
```
Valide user/pwd via table `users` (Prisma). Hash mot de passe = même algo que Rhisis (à vérifier au build : MD5/clair selon config).

**Cluster server**
```
client → WELCOME
client → GETPLAYERLIST     server → liste persos du compte (depuis `characters`)
client → CREATE_PLAYER     server → crée perso en DB, renvoie liste maj
client → PRE_JOIN          server → valide perso + handoff vers World
client → PING / QUERYTICKCOUNT
```
`DEL_PLAYER` = hors MVP (ajout trivial après).

**World server**
```
client → WELCOME
client → JOIN(charId,...)  server → spawn snapshots :
                             - données joueur (apparence min, position, stats base)
                             - entités visibles autour
                             - set visibilité (système Visibility)
client → DESTPOS(x,y,z)    server → maj position entité
                             → broadcast MOVE snapshot aux joueurs visibles (SendToVisible)
client → CHAT(msg)         server → broadcast CHAT snapshot aux visibles
client → KEEP_ALIVE
```

### Systèmes World inclus (3 sur 27)
- **Visibility** — grille régions, qui voit qui (requis pour spawn + broadcast)
- **Mobility** — maj position sur DESTPOS
- **Chat** — broadcast message

### Ressources chargées (minimal)
- `DefineLoader` — constantes/enums
- chargeur **map** — la map de départ (grille terrain/régions pour visibilité + point spawn)
- Stub : item/mover/skill/quest/npc defs → **différés**

### Différé explicitement (24 systèmes — phases ultérieures)
```
Battle, Inventory, Skills, Quest, NpcShop, NpcDialog, Drop, Experience,
Statistics, Death, Respawn, Recovery, Trade, Mail(bank), Job, Customization,
Projectile, Follow, Interaction, RegionTrigger, SpecialEffect, SystemMessage,
Taskbar, Teleport, PlayerData(partiel)
```

### Point dur (à surveiller)
Le paquet **JOIN/spawn** doit être valide octet-près sinon le vrai client refuse d'afficher le perso. Pièce la plus délicate du slice — le harnais compare les octets de sortie à des fixtures « golden » dérivées des défs paquet C# de `WorldSpawnPacketFactory`.

---

## § 3 — Harnais de test protocole

Package `test-client/` = client FlyFF headless réutilisable. Deux niveaux, tous deux lançables par agent en autonomie (`npm test`).

### API `test-client`
```js
const c = await connect(host, port);        // socket + cadrage 0x5E
c.send(buildCertify(user, pwd));             // construit octets FFPacket, envoie
const pkt = await c.recv();                   // lit 1 paquet cadré, retourne {header, stream}
expectBytes(pkt, golden('welcome.bin'));      // égalité octet-près vs fixture
c.close();
```
Builders : `buildCertify`, `buildGetPlayerList`, `buildCreatePlayer`, `buildPreJoin`, `buildJoin`, `buildDestPos`, `buildChat`, `buildPing`.

### Niveau 1 — Unitaire (sans socket)
- **protocol** : round-trip — écrire champs → `BuildPacketBuffer` (backpatch longueur offset 1) → relire → égal. Cadrage processeur (offset 5, en-tête 13). Registre handlers : dispatch `PacketType → fn`.
- **database** : dépôts Prisma sur DB test (find user, create character).
- **resources** : DefineLoader + chargeur map parse fixture.

### Niveau 2 — Intégration e2e (avec socket)
Serveur réel démarré **in-process** sur port éphémère, harnais joue le flux :
```
login-server.test:    boot login  → CERTIFY → assert SRVR_LIST octets
cluster-server.test:  boot cluster→ GETPLAYERLIST → assert liste
                                  → CREATE_PLAYER → PRE_JOIN
world-server.test:    boot world  → JOIN → assert spawn octets (golden)
                                  → DESTPOS → assert MOVE broadcast
                                  → CHAT → assert CHAT broadcast (2e client visible)
```
Broadcast testé avec **2 clients harnais** : client B doit recevoir le MOVE/CHAT de client A.

### Fixtures « golden »
Séquences octets attendues, dérivées des défs paquet C# + `docs/packets/*.md`. Stockées `__fixtures__/*.bin` par package. Le paquet spawn = fixture générée depuis le layout champ-par-champ de `WorldSpawnPacketFactory`.

### Dépendance DB pour tests
Niveau 2 a besoin de MySQL. **MySQL dockerisé** (`node/test/docker-compose.yml`) seedé avec 1 compte + 1 perso. Agent lance le conteneur avant `npm test`. Schéma = `prisma db push` depuis le schéma introspecté.

### Recette e2e par worker (pour /batch)
```
1. cd node && npm ci
2. docker compose -f test/docker-compose.yml up -d   # MySQL test
3. npm test -w packages/<son-package>                 # unit + e2e du package
4. exit 0 = vert
```

### Top-level smoke
`npm run e2e` boote login+cluster+world ensemble + DB test, joue tout le flux login→world→move→chat d'un trait. Garde-fou anti-régression inter-packages.

---

## § 4 — Mapping sur l'exécution `/batch`

**Le `/batch` single-shot (tous les agents en parallèle d'un coup) NE marche PAS en Phase 1.** Chaîne de dépendances trop profonde. Solution : **`/batch` par vagues** — le coordinateur lance la vague N en parallèle, attend le merge de ses PRs, puis lance N+1 qui branche depuis le résultat mergé.

### Pré-requis : Vague 0 doit merger en premier
Les agents worktree branchent tous depuis `develop`. Sans squelette mergé d'abord, chaque agent recrée `node/` → conflits.
```
Vague 0 — SCAFFOLD (1 unité, séquentielle, MERGE AVANT TOUT)
  node/ workspaces + package.json racine + eslint
  10 squelettes packages : package.json + index.js stub + SIGNATURES API publiques (impls vides)
  → fige les contrats pour que les agents parallèles ne se marchent pas dessus
```

### Vagues Phase 1 (MVP)

| Vague | Unités (agents //) | Dépend de | Parallélisme |
|---|---|---|---|
| **0** | scaffold | develop | 1 (séquentiel) |
| **1** | `net`, `core`, `database`, `resources` | V0 | **4 //** |
| **2** | `protocol` → puis `test-client` | V1 (net) | 2 (quasi-séq) |
| **3** | `login-server`, `cluster-server` | V2 | **2 //** |
| **4** | `world-server` (entités+visibility+mobility+chat+join/spawn+handlers) | V3 | 1–2 |

**~10–12 unités, 5 vagues.** Parallélisme MVP modeste — normal, c'est une colonne vertébrale.

### Où `/batch` brille = Phase 2
`world-server` stable → contrats figés (entité, factory, registre handler) → les **24 systèmes différés deviennent des feuilles quasi-indépendantes** :
```
Phase 2 : 1 système = 1 agent. Battle | Inventory | Skills | Quest | NpcShop | ...
  → jusqu'à 24 agents PARALLÈLES, chacun :
     - ajoute son(ses) PacketType + packet classes
     - ajoute son System + Handler + PacketFactory
     - branche le handler au registre (point d'extension)
     - test e2e isolé via harnais
  → PR mergeable indépendamment. Ici le /batch single-shot marche.
```

### Boucle d'exécution par vague
```
pour chaque vague :
  1. spawn 1 agent background/worktree par unité (en parallèle, 1 seul bloc)
  2. chaque agent : implémente → code-review → npm test (unit+e2e) → push → PR
  3. coordinateur attend les lignes « PR: <url> », rend le tableau de suivi
  4. user reviews/merge les PRs (ou autorise merge auto)
  5. vague suivante branche depuis develop mergé
```

### Exemple unité (format passé verbatim à l'agent)
```
Titre   : net — serveur TCP + NetClient + flux paquet
Fichiers: node/packages/net/{index.js, server.js, client.js, packet-stream.js, *.test.js}
Change  : Implémenter serveur TCP (équiv Sylver.Network) : accept connexions,
          NetServerClient(socket), flux lecture/écriture binaire (LE), événements
          message via IPacketProcessor injecté. API = signatures figées en V0.
E2e     : npm test -w packages/net  (unit : round-trip flux ; pas de DB)
```

---

## Hors périmètre (rappel)
- Les 24 systèmes de jeu listés § 2 → Phase 2+.
- TypeScript (JS pur retenu).
- Nouveau schéma DB (réutilisation schéma Rhisis existant via introspection).
- Scripting (Rhisis.Scripting) → évalué en Phase 2 si nécessaire.

## Prochaines étapes
1. Relecture de cette spec par l'utilisateur.
2. Génération du plan d'implémentation (skill `writing-plans`) découpant chaque vague en unités prêtes pour agents.
3. Exécution `/batch` par vagues à partir de la Vague 0.
