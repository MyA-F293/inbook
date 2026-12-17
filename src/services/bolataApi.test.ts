import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBolataCatalog,
  orderBolataColumnKeys,
  parseBolataDataset,
} from './bolataApi';

test('normalizeBolataCatalog preserves colliding IDs across bda, kda, and reguler', () => {
  const catalog = normalizeBolataCatalog([
    {
      id: 457,
      judul: 'Persentase Pengeluaran per Kapita 2025  ',
      skpd: 'Badan Pusat Statistik Kabupaten Barru',
      kategori: 'STATISTIK',
      tahun: 2026,
      jenis_data: 'bda_kda',
      tipe: 'BDA',
    },
    {
      id: 457,
      judul: 'Jumlah RW dan RT menurut Desa di Kecamatan Tanete Riaja 2024',
      skpd: 'Kecamatan Tanete Riaja',
      kategori: 'WILAYAH ADMINISTRATIF',
      tahun: 2024,
      jenis_data: 'reguler',
      tipe: null,
    },
    {
      id: 356,
      judul: 'Jumlah Tenaga Medis di Kecamatan Soppeng Riaja, 2025',
      skpd: 'Dinas Kesehatan',
      kategori: 'KESEHATAN',
      tahun: 2026,
      jenis_data: 'bda_kda',
      tipe: 'KDA',
    },
    // Exact duplicate uid should still be deduplicated
    {
      id: 457,
      judul: 'Duplicate BDA 457',
      jenis_data: 'bda_kda',
      tipe: 'BDA',
    },
  ]);

  assert.equal(catalog.length, 3);
  assert.equal(catalog[0].uid, 'bda:457');
  assert.equal(catalog[0].title, 'Persentase Pengeluaran per Kapita 2025');
  assert.equal(catalog[0].skpd, 'Badan Pusat Statistik Kabupaten Barru');
  assert.equal(catalog[0].year, 2026);
  assert.equal(catalog[1].uid, 'reguler:457');
  assert.equal(catalog[1].datasetType, 'reguler');
  assert.equal(catalog[2].uid, 'kda:356');
  assert.equal(catalog[2].datasetType, 'kda');
});

test('orderBolataColumnKeys moves descriptive label column before numeric year keys', () => {
  const rows = [
    { '2025': '8,72', '2024': '8,50', 'Kelompok Komoditas': 'Umbi-umbian' },
    { '2025': '12,10', '2024': '11,80', 'Kelompok Komoditas': 'Padi-padian' },
  ];
  // Object.keys in JS hoists integer keys first: ['2024', '2025', 'Kelompok Komoditas']
  const ordered = orderBolataColumnKeys(Object.keys(rows[0]), rows);
  assert.deepEqual(ordered, ['Kelompok Komoditas', '2024', '2025']);
});

test('parseBolataDataset preserves datasetType, puts label column first, and fills SKPD source', () => {
  const block = parseBolataDataset(
    {
      id: 457,
      datasetType: 'bda',
      title: 'Persentase Pengeluaran per Kapita, 2025',
    },
    {
      status: 'success',
      dataset: {
        id: 457,
        judul: 'Persentase Pengeluaran per Kapita, 2025',
        skpd: 'Badan Pusat Statistik Kabupaten Barru',
        keterangan: 'Survei Sosial Ekonomi Nasional (Susenas) Maret 2025',
        tipe: 'BDA',
      },
      data: [
        { '2025': '8,72', 'Kelompok Komoditas': 'Padi-padian' },
        { '2025': '100,00', 'Kelompok Komoditas': 'Jumlah' },
      ],
    },
  );

  assert.equal(block.datasetId, 457);
  assert.equal(block.datasetType, 'bda');
  assert.equal(block.columns[0].sourceKey, 'Kelompok Komoditas');
  assert.equal(block.columns[1].sourceKey, '2025');
  assert.match(block.sourceId, /Badan Pusat Statistik Kabupaten Barru/);
  assert.match(block.notesId, /Susenas/);
  assert.equal(block.rows[1].isTotalRow, true);
});
