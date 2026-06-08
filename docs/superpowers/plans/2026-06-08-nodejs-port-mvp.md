# Réimplémentation Node.js Rhisis — Plan MVP (Phase 1)

> **Pour workers agentiques :** chaque unité ci-dessous = 1 agent `/batch` (worktree, background). L'agent implémente son unité en **TDD interne** (test rouge → impl → vert → commit), puis code-review → `npm test` → push → PR. Les contrats publics (§ Contrats figés) sont **immuables** : un agent ne les modifie pas, il les implémente.

**Goal :** Porter Rhisis (C#) vers Node.js (JS pur) en tranche verticale MVP — un vrai client FlyFF peut se connecter, s'authentifier, lister/créer un perso, entrer en jeu, se déplacer et chatter.

**Architecture :** Monorepo npm workspaces sous `node/`, 10 packages en couches (net → protocol → core/database/resources → 3 serveurs → world-server). DI via awilix, registre handlers explicite (pas de réflexion). DB = Prisma introspecté sur le schéma MySQL Rhisis existant. Vérif = harnais client protocole headless, comparaison octet-près sur fixtures golden.

**Tech Stack :** Node.js, JavaScript pur, npm workspaces, awilix (DI), Prisma (MySQL), node:net (TCP), node:test + node:assert (tests), Docker (MySQL de test).

**Exécution :** `/batch` par vagues. Spec source : `docs/superpowers/specs/2026-06-08-nodejs-port-design.md`.

---

## Vagues & ordre

| Vague | Unités | Dépend de | // |
|---|---|---|---|
| 0 | scaffold | develop | 1 |
| 1 | net · core · database · resources | V0 mergée | 4 |
| 2 | protocol · test-client | V1 mergée | 2 (séq interne) |
| 3 | login-server · cluster-server | V2 mergée | 2 |
| 4 | world-server | V3 mergée | 1 |

Règle : **une vague ne démarre qu'après merge de la précédente.** Les agents d'une vague branchent depuis `develop` à jour.

---

## Contrats figés (créés en Vague 0, immuables ensuite)

Ces signatures sont écrites comme **stubs** en V0 (`throw new Error('not implemented')` + JSDoc). Les vagues suivantes remplissent les corps sans changer les signatures.

### `packages/net` — API publique
```js
// server.js
class NetServer {
  constructor({ host, port, packetProcessor, clientFactory, logger })
  start()                       // bind + listen, retourne Promise
  stop()                        // close
  // émet 'connect'(client), 'disconnect'(client)
}

// client.js
class NetServerClient {
  constructor(socket)
  get id()                      // identifiant connexion
  get socket()
  send(packet)                  // packet = objet avec .buffer (Buffer) ; écrit sur socket
  disconnect()
  handleMessage(packetStream)   // override par sous-classe serveur
}

// packet-stream.js — lecture/écriture binaire little-endian
class PacketStream {
  constructor(buffer = null)    // buffer => mode lecture ; null => mode écriture
  // écriture
  writeInt8(v) writeUInt8(v) writeInt16(v) writeUInt16(v)
  writeInt32(v) writeUInt32(v) writeFloat(v) writeString(v) // string: len int32 + octets cp1252
  // lecture
  readInt8() readUInt8() readInt16() readUInt16()
  readInt32() readUInt32() readFloat() readString()
  get buffer()                  // Buffer courant
  get position() set position(p)
  get length()
}

// packet-processor interface (Sylver IPacketProcessor)
// { headerSize:number, includeHeader:boolean, getMessageLength(buffer):number, createPacket(buffer):PacketStream }
```

### `packages/protocol` — API publique
```js
// ff-packet.js
const FF_HEADER = 0x5E;        // octet magique
const NULL_ID   = 0xFFFFFFFF;
class FFPacket extends PacketStream {
  constructor(header = null)    // écrit 0x5E + placeholder longueur(int32) ; si header => writeHeader
  writeHeader(header)           // writeUInt32(header)
  get buffer()                  // backpatch longueur à offset 1 (= length-5) puis retourne Buffer
  startNewMergedPacket(moverId, command, mainCommand = 0xFFFFFF00) // snapshot fusionné
}

// flyff-packet-processor.js  (implémente l'interface processor)
// headerSize = 13 ; includeHeader = false
// getMessageLength(buffer): if buffer[0]===0x5E => readInt32 à offset 5, sinon 0
// createPacket(buffer): new FFPacket(buffer)  (mode lecture)

// packet-types.js  (enum, valeurs exactes du C#)
const PacketType = {
  WELCOME:0x00000000, QUERYTICKCOUNT:0x0000000B, PING:0x00000014, KEEP_ALIVE:0x00000018,
  CREATE_PLAYER:0x000000F4, DEL_PLAYER:0x000000F5, GETPLAYERLIST:0x000000F6,
  CERTIFY:0x000000FC, SRVR_LIST:0x000000FD, ERROR:0x000000FE,
  JOIN:0x0000FF00, PRE_JOIN:0x0000FF05,
};
// snapshot-types.js
const SnapshotType = { CHAT:0x0001, SETPOS:0x0010, MOTION:0x0098, DESTPOS:0x00C1 /* + ajouts world */ };

// handler-registry.js — remplace [Handler]/[HandlerAction]
class HandlerRegistry {
  register(packetType, deserializerClass, handlerFn) // handlerFn(client, deserializedPacket)
  invoke(packetType, client, packetStream)           // déserialise puis appelle ; throw si inconnu
}

// packet-deserializer base : classe avec deserialize(stream) qui peuple ses champs
```

### `packages/core` — API publique
```js
// container.js : createContainer() -> awilix container ; helpers register/resolve
// config.js    : loadConfig(path) -> objet config (login/cluster/world/database)
// logger.js    : createLogger(name) -> { info, warn, error, debug, trace }
```

### `packages/database` — API publique
```js
// prisma client généré + dépôts :
// user-repository.js     : findByUsername(name), validateCredentials(name, hash)
// character-repository.js: listByUserId(userId), create(userId, dto), findById(id)
// (DTO colonnes : voir § Schéma DB)
```

### `packages/resources` — API publique
```js
// define-loader.js : loadDefines(dir) -> Map<string, number>
// map-loader.js    : loadMap(id) -> { id, regions, revivalPoint:{x,y,z}, bounds }
```

---

## Schéma DB (colonnes réelles, pour Prisma introspect)

```
users:      Username, Password, Email, EmailConfirmed, CreatedAt,
            LastConnectionTime, Authority, IsDeleted
characters: Name, Gender(byte), Level, Experience(long), JobId, Gold, Slot(byte),
            Strength, Stamina, Dexterity, Intelligence, Hp, Mp, Fp,
            SkinSetId, HairId, HairColor, FaceId, MapId, MapLayerId,
            PosX/PosY/PosZ(float), Angle(float), BankCode, StatPoints, SkillPoints,
            LastConnectionTime, PlayTime(long), IsDeleted, UserId(FK)
```
Hash mot de passe : **à confirmer au build** en lisant `Rhisis.Login` handler CERTIFY (algo Rhisis). Tâche net-1 du login-server inclut cette vérif AVANT d'implémenter `validateCredentials`.

---

## Recette e2e commune (chaque worker)
```
1. cd node && npm ci
2. docker compose -f test/docker-compose.yml up -d        # MySQL test seedé (vagues ≥ database)
3. npx prisma db push                                       # si package touche la DB
4. npm test -w packages/<son-package>                       # node:test, unit + e2e in-process
5. exit 0 attendu
```
Vagues net/protocol/core/resources : **pas de DB** → sauter étapes 2-3.

---

# VAGUE 0 — Scaffold (séquentiel, merge avant tout)

### Tâche 0.1 : Squelette monorepo + contrats figés

**Files — Create :**
- `node/package.json` (workspaces: `packages/*`), `node/.gitignore`, `node/.eslintrc.json`, `node/README.md`
- `node/test/docker-compose.yml` (MySQL 8, db `rhisis_test`, user/pass de test, port 3307)
- `node/test/seed.sql` (1 user `test/test`, 1 character slot 0 sur map de départ)
- Pour **chaque** package (`net protocol core database resources test-client login-server cluster-server world-server`) :
  - `node/packages/<pkg>/package.json` (name `@rhisis/<pkg>`, deps internes déclarées)
  - `node/packages/<pkg>/index.js` (ré-exporte l'API publique)
  - fichiers stub des classes/fns du § Contrats figés avec corps `throw new Error('not implemented')` + JSDoc des signatures

**Étapes :**
- [ ] Créer racine workspaces + lint + gitignore.
- [ ] Créer les 9 dossiers packages avec `package.json` + `index.js` + stubs des contrats figés (signatures exactes du § Contrats, corps non-implémentés).
- [ ] Créer `test/docker-compose.yml` + `seed.sql`.
- [ ] `cd node && npm install` → vérifier que les workspaces se lient sans erreur.
- [ ] `npm ls --workspaces` → graphe deps cohérent.
- [ ] Commit : `chore(node): scaffold monorepo + contrats figés` ; push ; PR.

**Acceptance :** `npm install` OK, chaque `require('@rhisis/<pkg>')` charge sans crash (les méthodes throw 'not implemented' tant que non implémentées). Aucune logique métier.

**Prompt agent (verbatim) :** voir bloc `AGENT-TEMPLATE` en fin de doc, unité = « 0.1 scaffold ».

---

# VAGUE 1 — Fondation (4 agents //)

### Tâche 1.1 : `net` — serveur TCP + client + flux binaire

**Files :**
- Create : `node/packages/net/{server.js, client.js, packet-stream.js}`
- Test : `node/packages/net/test/{packet-stream.test.js, server.test.js}`

**Contrat :** implémenter les corps de `NetServer`, `NetServerClient`, `PacketStream` (§ Contrats figés) sans changer les signatures.
- `PacketStream` : encodage **little-endian**, chaînes = `int32 longueur` + octets **cp1252** (utiliser `iconv-lite` ou Buffer latin1 — cp1252≈latin1 pour le slice MVP, documenter).
- `NetServer` : `node:net`, accumulateur d'octets par socket, découpe via `packetProcessor.getMessageLength` + `headerSize`, crée `PacketStream`/paquet, appelle `client.handleMessage`. Émet `connect`/`disconnect`.

**Test (TDD) :**
- Round-trip : écrire chaque type (int8/16/32, float, string) → relire → égalité.
- Backpatch longueur géré par FFPacket (pas ici) ; ici tester offset/position.
- `server.test.js` : démarrer serveur avec processor factice, ouvrir socket client `node:net`, envoyer 2 messages collés → asserter 2 `handleMessage`.

**Acceptance :** `npm test -w packages/net` vert. Aucune dép DB.

### Tâche 1.2 : `core` — container DI + config + logger

**Files :**
- Create : `node/packages/core/{container.js, config.js, logger.js}`
- Test : `node/packages/core/test/{config.test.js, container.test.js}`

**Contrat :** `createContainer()` (awilix), `loadConfig(path)` (JSON → objet, défauts host/port par serveur), `createLogger(name)` (console structuré + niveau via env `LOG_LEVEL`).

**Test :** loadConfig parse un fixture + applique défauts ; container register/resolve une dép factice ; logger n'émet pas sous le niveau.

**Acceptance :** `npm test -w packages/core` vert.

### Tâche 1.3 : `database` — Prisma introspect + dépôts

**Files :**
- Create : `node/packages/database/{prisma/schema.prisma, user-repository.js, character-repository.js}`
- Test : `node/packages/database/test/repositories.test.js`

**Contrat :** `prisma db pull` contre la DB de test (schéma seedé) → `schema.prisma`. Dépôts : `UserRepository.findByUsername`, `CharacterRepository.listByUserId/create/findById` (colonnes § Schéma DB).

**Test (avec Docker MySQL) :** `docker compose up -d` + `prisma db push` + seed → findByUsername('test') retourne la ligne ; create un perso slot 1 → listByUserId longueur +1.

**Acceptance :** `npm test -w packages/database` vert avec conteneur MySQL test.

### Tâche 1.4 : `resources` — define + map loaders

**Files :**
- Create : `node/packages/resources/{define-loader.js, map-loader.js}`
- Test : `node/packages/resources/test/loaders.test.js` + `node/packages/resources/test/__fixtures__/` (mini define + 1 map de départ minimale : revivalPoint + bounds)

**Contrat :** `loadDefines(dir)` → Map nom→valeur (parse format `#define NAME val`). `loadMap(id)` → `{id, regions:[], revivalPoint, bounds}` depuis fixture JSON (le vrai format world FlyFF est différé ; MVP = JSON simplifié décrivant la map de départ).

**Test :** loadDefines lit fixture → Map attendue ; loadMap('startmap') → revivalPoint correct.

**Acceptance :** `npm test -w packages/resources` vert. Pas de DB.

---

# VAGUE 2 — Protocole (séquentiel interne : protocol puis test-client)

### Tâche 2.1 : `protocol` — FFPacket + processor + enums + registre

**Files :**
- Create : `node/packages/protocol/{ff-packet.js, flyff-packet-processor.js, packet-types.js, snapshot-types.js, handler-registry.js, packet-deserializer.js}`
- Test : `node/packages/protocol/test/{ff-packet.test.js, processor.test.js, registry.test.js}`

**Contrat :** implémenter § Contrats figés `protocol`. Points critiques :
- `FFPacket` ctor : `writeUInt8(0x5E)` puis `writeInt32(0)` (placeholder). `get buffer` : sauver position, `position=1`, `writeInt32(length-5)`, restaurer, retourner Buffer.
- `flyff-packet-processor` : `headerSize=13`, `includeHeader=false`, `getMessageLength` lit int32 à offset 5 si `buffer[0]===0x5E`.
- `startNewMergedPacket` : reproduire la logique C# (compteur fusion `_mergedPacketCount`, écriture mainCommand/0/count puis moverId + (short)command).
- `HandlerRegistry.invoke` : déserialise via la classe enregistrée puis appelle handlerFn ; throw `UnknownPacketError` si non enregistré.

**Test (TDD, golden) :**
- FFPacket : header CERTIFY + champs → `buffer` → asserter octets `[0]=0x5E`, `[1..4]=length-5`, header à offset 5.
- processor : buffer construit → getMessageLength == payload length.
- merged snapshot CHAT : asserter layout fusionné.
- registry : register CHAT + deserializer + fn → invoke appelle fn avec champs déserialisés ; packet inconnu → throw.

**Acceptance :** `npm test -w packages/protocol` vert. Génère les **fixtures golden** réutilisées en V3/V4 (`__fixtures__/*.bin`).

### Tâche 2.2 : `test-client` — harnais protocole headless

**Files :**
- Create : `node/packages/test-client/{connect.js, builders.js, expect-bytes.js}`
- Test : `node/packages/test-client/test/harness.test.js`

**Contrat :** `connect(host,port)` → client socket avec `send(buffer)`, `recv()` (lit 1 paquet cadré 0x5E, retourne `{header, stream}`), `close()`. `builders.js` : `buildCertify/buildGetPlayerList/buildCreatePlayer/buildPreJoin/buildJoin/buildDestPos/buildChat/buildPing` (construisent les octets attendus côté client). `expectBytes(pkt, goldenBuffer)`.

**Test :** lancer un mini serveur echo cadré 0x5E, `connect`→`send`→`recv` round-trip ; `expectBytes` égalité/diff lisible.

**Acceptance :** `npm test -w packages/test-client` vert. Devient la dépendance test des serveurs.

---

# VAGUE 3 — Login & Cluster (2 agents //)

### Tâche 3.1 : `login-server`

**Files :**
- Create : `node/packages/login-server/{index.js, login-server.js, login-client.js, handlers/certify.js, handlers/ping.js, packets/server-list-factory.js, packets/welcome-factory.js, deserializers/certify-packet.js}`
- Test : `node/packages/login-server/test/login.e2e.test.js`

**Comportement :**
- Au connect → `SendWelcome(sessionId)` : `FFPacket(WELCOME)` + `writeUInt32(sessionId)`.
- CERTIFY (deserializer : lire username, password selon layout client — **confirmer l'algo hash en lisant `src/Rhisis.Login` handler CERTIFY avant impl**) → `UserRepository.validateCredentials` → succès : `SendServerList` (layout exact de `LoginPacketFactory.SendServerList` : `0`, `byte 1`, username, count, puis par cluster : `-1, id, name, host, 0,0,1,0` puis par world `clusterId, worldId, name, host, 0,0,1,100`) ; échec : `ERROR(type)`.
- PING → PONG (`PING` header + time).

**Test e2e :** boot in-process port éphémère → `buildCertify('test','test')` → asserter octets SRVR_LIST (golden) ; mauvais mdp → ERROR.

**Acceptance :** `npm test -w packages/login-server` vert (Docker MySQL).

### Tâche 3.2 : `cluster-server`

**Files :**
- Create : `node/packages/cluster-server/{index.js, cluster-server.js, cluster-client.js, handlers/{get-player-list.js, create-player.js, pre-join.js, ping.js}, packets/player-list-factory.js, deserializers/{create-player-packet.js, pre-join-packet.js}}`
- Test : `node/packages/cluster-server/test/cluster.e2e.test.js`

**Comportement :**
- WELCOME au connect.
- GETPLAYERLIST → `CharacterRepository.listByUserId` → factory liste persos (layout = `ClusterPacketFactory` C#, reproduire champs : count + par perso slot/name/level/job/gender/apparence/map/pos…).
- CREATE_PLAYER → valider (nom libre, slot libre) → `CharacterRepository.create` → renvoyer liste maj.
- PRE_JOIN → valider perso appartient au compte → réponse handoff (sessionId/charId pour World).
- PING / QUERYTICKCOUNT.

**Test e2e :** boot → GETPLAYERLIST → asserter liste contient le perso seedé ; CREATE_PLAYER slot 1 → liste longueur 2 ; PRE_JOIN perso valide → réponse OK.

**Acceptance :** `npm test -w packages/cluster-server` vert (Docker MySQL).

---

# VAGUE 4 — World (1 agent)

### Tâche 4.1 : `world-server` (join/spawn + mobility + chat + visibility)

**Files :**
- Create :
  - `node/packages/world-server/{index.js, world-server.js, world-client.js}`
  - `node/packages/world-server/game/{entity.js, player-entity.js, world-map.js, region.js}`
  - `node/packages/world-server/systems/{visibility.js, mobility.js, chat.js}`
  - `node/packages/world-server/handlers/{join.js, dest-pos.js, chat.js, keep-alive.js}`
  - `node/packages/world-server/packets/{spawn-factory.js, mover-factory.js, chat-factory.js, packet-factory-base.js}`
  - `node/packages/world-server/deserializers/{join-packet.js, dest-pos-packet.js, chat-packet.js}`
- Test : `node/packages/world-server/test/world.e2e.test.js`

**Comportement :**
- WELCOME au connect.
- JOIN(charId) → `CharacterRepository.findById` → créer `PlayerEntity` (pos depuis DB, map via `resources.loadMap`) → **spawn snapshot** : données joueur (apparence min, pos, stats base) ; ajouter à la map ; `Visibility` calcule entités visibles → envoyer leurs spawns ; envoyer le spawn du joueur aux visibles.
- DESTPOS(x,y,z) → `Mobility` maj position entité → `MoverFactory` broadcast `startNewMergedPacket(id, SnapshotType.DESTPOS)` + coords via `SendToVisible`.
- CHAT(msg) → `ChatFactory.SendChat` : `startNewMergedPacket(id, SnapshotType.CHAT)` + writeString(msg) → `SendToVisible(sendToPlayer:true)`.
- KEEP_ALIVE → no-op/refresh.
- `packet-factory-base.js` : `SendToVisible(packet, entity, sendToPlayer)` + `SendToPlayer`.

**Test e2e (2 clients) :** boot in-process → client A JOIN (perso seedé) → asserter octets spawn (golden) ; client B JOIN à portée → A reçoit spawn de B ; A DESTPOS → B reçoit MOVE ; A CHAT → B reçoit CHAT.

**Acceptance :** `npm test -w packages/world-server` vert (Docker MySQL). **Point dur** : spawn octet-près — fixture golden dérivée de `WorldSpawnPacketFactory` C#.

### Smoke top-level (inclus dans 4.1 ou tâche 4.2 légère)
- `node/package.json` script `e2e` : boot login+cluster+world + DB test, jouer login→world→move→chat d'un trait.

---

## AGENT-TEMPLATE (instructions verbatim passées à chaque agent `/batch`)

```
OBJECTIF GLOBAL : Porter Rhisis (émulateur serveur FlyFF C#) vers Node.js (JS pur),
tranche MVP : login → sélection/création perso → entrée monde → déplacement + chat.
Code C# de référence dans src/ (ne pas modifier). Spec : docs/superpowers/specs/2026-06-08-nodejs-port-design.md
Plan : docs/superpowers/plans/2026-06-08-nodejs-port-mvp.md

TON UNITÉ : <copier Titre + Files + Contrat/Comportement + Test + Acceptance de la tâche>

CONVENTIONS :
- JS pur (pas TypeScript). node:test + node:assert. Modules ESM ou CJS = suivre le scaffold.
- NE PAS changer les signatures du § « Contrats figés » : les implémenter.
- DI = awilix. Pas de réflexion ; handlers via HandlerRegistry.
- Binaire little-endian ; chaînes cp1252 ; FFPacket = 0x5E + longueur backpatch offset 1.
- TDD : test rouge → impl minimale → vert → commit fréquent.

RECETTE E2E (ton package) :
1. cd node && npm ci
2. (si DB) docker compose -f test/docker-compose.yml up -d && npx prisma db push
3. npm test -w packages/<ton-package>
4. exit 0 attendu

APRÈS IMPLÉMENTATION :
1. Code review — invoque la Skill code-review ; corrige les findings.
2. Tests unitaires — npm test du package ; corrige si rouge.
3. Test e2e — suis la recette ci-dessus (saute le Docker si package sans DB).
4. Commit + push + PR via gh pr create (titre descriptif).
5. Termine par une seule ligne : PR: <url>  (ou PR: none — <raison>).
```

---

## Self-review (couverture spec)

- § 1 structure/build order → Vague 0 (scaffold + 10 packages) + ordre des vagues. ✓
- § 1 idiomes (awilix, registre handlers) → contrats figés + AGENT-TEMPLATE. ✓
- § 2 flux Login → 3.1 ; Cluster → 3.2 ; World JOIN/DESTPOS/CHAT → 4.1. ✓
- § 2 systèmes Visibility/Mobility/Chat → 4.1. ✓
- § 2 ressources defines+map → 1.4. ✓
- § 2 point dur spawn octet-près → 4.1 acceptance + golden. ✓
- § 3 harnais 2 niveaux → test-client 2.2 + tests e2e par serveur. ✓
- § 3 Docker MySQL → scaffold 0.1 + recette commune. ✓
- § 4 /batch par vagues → en-tête Vagues + AGENT-TEMPLATE. ✓
- Différé (24 systèmes, TS, scripting) → hors plan (Phase 2). ✓

Unknown assumé : algo hash mot de passe → vérif explicite en tâche 3.1 avant impl.
