-- Test seed for the Node MVP slice.
-- Schema columns mirror the Rhisis C# entities (src/Rhisis.Database/Entities).
-- The database package runs `prisma db pull` against this to generate schema.prisma,
-- so the real authoritative shape comes from the live Rhisis MySQL schema. This file is
-- the minimal subset required to test: 1 account + 1 character on the start map.
--
-- NOTE: the password value below is a PLACEHOLDER. The real hash algorithm used by Rhisis
-- must be confirmed at build time (see plan task 3.1) before seeding a credential that the
-- login server's validateCredentials() will accept.

CREATE TABLE IF NOT EXISTS users (
  Id INT AUTO_INCREMENT PRIMARY KEY,
  Username VARCHAR(64) NOT NULL UNIQUE,
  Password VARCHAR(255) NOT NULL,
  Email VARCHAR(255) NOT NULL,
  EmailConfirmed TINYINT(1) NOT NULL DEFAULT 0,
  CreatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  LastConnectionTime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  Authority INT NOT NULL DEFAULT 0,
  IsDeleted TINYINT(1) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS characters (
  Id INT AUTO_INCREMENT PRIMARY KEY,
  Name VARCHAR(64) NOT NULL,
  Gender TINYINT UNSIGNED NOT NULL DEFAULT 0,
  Level INT NOT NULL DEFAULT 1,
  Experience BIGINT NOT NULL DEFAULT 0,
  JobId INT NOT NULL DEFAULT 0,
  Gold INT NOT NULL DEFAULT 0,
  Slot TINYINT UNSIGNED NOT NULL DEFAULT 0,
  Strength INT NOT NULL DEFAULT 15,
  Stamina INT NOT NULL DEFAULT 15,
  Dexterity INT NOT NULL DEFAULT 15,
  Intelligence INT NOT NULL DEFAULT 15,
  Hp INT NOT NULL DEFAULT 100,
  Mp INT NOT NULL DEFAULT 100,
  Fp INT NOT NULL DEFAULT 100,
  SkinSetId INT NOT NULL DEFAULT 0,
  HairId INT NOT NULL DEFAULT 0,
  HairColor INT NOT NULL DEFAULT 0,
  FaceId INT NOT NULL DEFAULT 0,
  MapId INT NOT NULL DEFAULT 1,
  MapLayerId INT NOT NULL DEFAULT 1,
  PosX FLOAT NOT NULL DEFAULT 0,
  PosY FLOAT NOT NULL DEFAULT 0,
  PosZ FLOAT NOT NULL DEFAULT 0,
  Angle FLOAT NOT NULL DEFAULT 0,
  BankCode INT NOT NULL DEFAULT 0,
  StatPoints INT NOT NULL DEFAULT 0,
  SkillPoints INT NOT NULL DEFAULT 0,
  LastConnectionTime DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PlayTime BIGINT NOT NULL DEFAULT 0,
  IsDeleted TINYINT(1) NOT NULL DEFAULT 0,
  UserId INT NOT NULL,
  CONSTRAINT fk_characters_user FOREIGN KEY (UserId) REFERENCES users(Id)
);

INSERT INTO users (Username, Password, Email)
VALUES ('test', 'PLACEHOLDER_CONFIRM_HASH', 'test@example.com');

INSERT INTO characters (Name, Slot, MapId, PosX, PosY, PosZ, UserId)
VALUES ('TestHero', 0, 1, 100.0, 0.0, 100.0, 1);
