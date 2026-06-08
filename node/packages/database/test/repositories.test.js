'use strict';

const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { PrismaClient } = require('@prisma/client');
const { UserRepository, CharacterRepository } = require('..');

// Single shared client for the whole test file (runs against the live rhisis_test DB).
const prisma = new PrismaClient();
const users = new UserRepository(prisma);
const characters = new CharacterRepository(prisma);

before(async () => {
  // Fail fast with a clear message if the DB is unreachable / unseeded.
  await prisma.$connect();
});

after(async () => {
  await prisma.$disconnect();
});

test('findByUsername returns the seeded user', async () => {
  const user = await users.findByUsername('test');
  assert.ok(user, 'expected a user row for "test"');
  assert.equal(user.Username, 'test');
});

test('findByUsername returns null for an unknown user', async () => {
  const user = await users.findByUsername('nope');
  assert.equal(user, null);
});

test('validateCredentials returns the user for a matching password hash', async () => {
  const user = await users.validateCredentials('test', 'PLACEHOLDER_CONFIRM_HASH');
  assert.ok(user, 'expected a user row for valid credentials');
  assert.equal(user.Username, 'test');
});

test('validateCredentials returns null for a wrong password hash', async () => {
  const user = await users.validateCredentials('test', 'wrong');
  assert.equal(user, null);
});

test('validateCredentials returns null for an unknown user', async () => {
  const user = await users.validateCredentials('nope', 'PLACEHOLDER_CONFIRM_HASH');
  assert.equal(user, null);
});

test('listByUserId includes the seeded TestHero character', async () => {
  const list = await characters.listByUserId(1);
  assert.ok(Array.isArray(list));
  assert.ok(
    list.some((c) => c.Name === 'TestHero'),
    'expected TestHero in the character list for user 1'
  );
});

test('create + findById + listByUserId round-trip, then cleanup', async () => {
  const name = 'TmpHero_' + Date.now();
  let created;
  try {
    created = await characters.create(1, {
      Name: name,
      Slot: 1,
      MapId: 1,
      PosX: 0,
      PosY: 0,
      PosZ: 0,
    });

    assert.ok(created, 'expected create() to return the created row');
    assert.equal(created.Name, name);
    assert.equal(created.UserId, 1);
    assert.equal(created.Slot, 1);
    assert.equal(created.MapId, 1);
    assert.ok(Number.isInteger(created.Id));

    // It must appear in the owner's non-deleted character list.
    const list = await characters.listByUserId(1);
    assert.ok(
      list.some((c) => c.Id === created.Id && c.Name === name),
      'expected the created character to appear in listByUserId(1)'
    );

    // findById must return the same row.
    const fetched = await characters.findById(created.Id);
    assert.ok(fetched, 'expected findById to return the created row');
    assert.equal(fetched.Id, created.Id);
    assert.equal(fetched.Name, name);
  } finally {
    // Idempotent cleanup so the test is repeatable.
    if (created && created.Id) {
      await prisma.characters.delete({ where: { Id: created.Id } });
    }
  }
});

test('findById returns null for a missing character', async () => {
  const character = await characters.findById(99999999);
  assert.equal(character, null);
});
