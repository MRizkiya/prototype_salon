-- Skema database Salon Sri Ratu. Menghapus dan membuat ulang tabel.
CREATE DATABASE IF NOT EXISTS salon_sri_ratu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE salon_sri_ratu;

DROP TABLE IF EXISTS transaksi, harian;

CREATE TABLE harian (
  tgl         DATE PRIMARY KEY,
  status      ENUM('Buka','Buka (Nihil Omzet)','Libur / Tutup') NOT NULL,
  omzet       INT UNSIGNED NOT NULL DEFAULT 0,
  opex        INT UNSIGNED NOT NULL DEFAULT 0,
  qris        INT UNSIGNED NOT NULL DEFAULT 0,
  tf          INT UNSIGNED NOT NULL DEFAULT 0,
  saldo       INT NULL,
  kapster_off VARCHAR(255) NOT NULL DEFAULT '',
  keterangan  TEXT
) ENGINE=InnoDB;

CREATE TABLE transaksi (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  tgl         DATE NOT NULL,
  keterangan  VARCHAR(255) NOT NULL,
  kategori    VARCHAR(100) NOT NULL,
  kelompok    VARCHAR(50)  NOT NULL,
  debit       INT UNSIGNED NOT NULL DEFAULT 0,
  kredit      INT UNSIGNED NOT NULL DEFAULT 0,
  saldo       INT NULL,
  kapster_off VARCHAR(255) NOT NULL DEFAULT '',
  INDEX (tgl),
  FOREIGN KEY (tgl) REFERENCES harian(tgl) ON DELETE CASCADE
) ENGINE=InnoDB;
