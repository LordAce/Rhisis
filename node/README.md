# rhisis-node

Node.js (plain JavaScript) port of the [Rhisis](../) FlyFF server emulator — **MVP vertical slice**.

Scope of the slice: login → character list/create → enter world → move + chat. See:

- Design spec: [`docs/superpowers/specs/2026-06-08-nodejs-port-design.md`](../docs/superpowers/specs/2026-06-08-nodejs-port-design.md)
- Implementation plan: [`docs/superpowers/plans/2026-06-08-nodejs-port-mvp.md`](../docs/superpowers/plans/2026-06-08-nodejs-port-mvp.md)

## Layout

npm workspaces monorepo. Build order (bottom-up):

```
net          TCP server + client + binary packet stream   (Sylver.Network equivalent)
protocol     FFPacket, FlyffPacketProcessor, enums, handler registry  → net
core         DI container (awilix), config, logger
database     Prisma client (introspected MySQL) + repositories  → core
resources    game-data loaders (defines, maps)  → core
test-client  headless protocol test harness  → protocol
login-server   auth, server list  → net, protocol, core, database
cluster-server char list/create, pre-join  → net, protocol, core, database
world-server   entities, visibility, mobility, chat, join/spawn  → net, protocol, core, database, resources
```

## Module system

CommonJS (`require`/`module.exports`). No build step.

## Frozen contracts

The public APIs created in this scaffold (Wave 0) are **immutable**. Later waves fill in the
bodies (currently `throw new Error('not implemented')`) without changing the signatures.

## Tests

```bash
npm ci
# packages that hit the DB also need the test MySQL:
docker compose -f test/docker-compose.yml up -d
npx prisma db push --schema packages/database/prisma/schema.prisma
npm test -w packages/<name>      # per package
npm test                         # everything
```

External dependencies (awilix, @prisma/client, iconv-lite, eslint) are added by the wave that
first needs them, to keep the scaffold install offline-friendly.
