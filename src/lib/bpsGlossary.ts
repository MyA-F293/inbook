/**
 * Penerjemah istilah tabel statistik BPS (Indonesia → Inggris).
 *
 * API Bolata hanya menyimpan judul dan label kolom dalam bahasa Indonesia,
 * sedangkan template buku BPS mewajibkan judul dan header bilingual. Modul ini
 * menghasilkan padanan Inggris dari istilah baku yang dipakai berulang pada
 * tabel BPS, sehingga tabel baru langsung mengikuti template tanpa input manual.
 *
 * Terjemahan ini best-effort: pengguna tetap dapat menyunting judul/label
 * Inggris lewat Table Workbench, dan suntingan manual tidak pernah ditimpa.
 */

export interface BilingualLabel {
  id: string;
  en: string;
}

/** Satuan dan singkatan yang muncul di dalam tanda kurung. */
const UNIT_RULES: Array<[RegExp, string]> = [
  [/km\s*persegi\s*\/?\s*(?:sq\.?\s*km|km\s*2|km²)?/gi, 'km²/sq.km'],
  [/km\s*persegi/gi, 'km²'],
  [/sq\.?\s*km/gi, 'sq.km'],
  [/km\s*2|km²/gi, 'km²'],
  [/m\s*persegi|m²/gi, 'm²'],
  [/hektar|\bha\b/gi, 'ha'],
  [/jiwa|orang/gi, 'people'],
  [/persen|%/gi, '%'],
  [/rupiah|\brp\b/gi, 'Rp'],
  [/ton/gi, 'tons'],
  [/kilogram|\bkg\b/gi, 'kg'],
  [/liter/gi, 'liters'],
  [/meter|\bm\b/gi, 'm'],
  [/satuan/gi, 'unit'],
];

/**
 * Frasa baku Indonesia → Inggris. Diurutkan dari frasa terpanjang agar
 * "jumlah penduduk" tidak diterjemahkan kata per kata lebih dulu.
 */
const PHRASES: Array<[string, string]> = [
  ['persentase terhadap luas kabupaten/kota', 'Percentage of Regency/Municipality Area'],
  ['persentase terhadap luas kabupaten kota', 'Percentage of Regency/Municipality Area'],
  ['persentase terhadap luas kabupate kota', 'Percentage of Regency/Municipality Area'],
  ['persentase terhadap luas kabupaten', 'Percentage of Regency Area'],
  ['rasio jenis kelamin', 'Sex Ratio'],
  ['angka harapan hidup', 'Life Expectancy'],
  ['tingkat partisipasi angkatan kerja', 'Labor Force Participation Rate'],
  ['tingkat pengangguran terbuka', 'Open Unemployment Rate'],
  ['produk domestik regional bruto', 'Gross Regional Domestic Product'],
  ['pendapatan per kapita', 'Per Capita Income'],
  ['laju pertumbuhan', 'Growth Rate'],
  ['kepadatan penduduk', 'Population Density'],
  ['jumlah penduduk', 'Population'],
  ['kepala keluarga', 'Households'],
  ['rumah tangga', 'Households'],
  ['ibu kota kecamatan', 'Capital of District'],
  ['ibukota kecamatan', 'Capital of District'],
  ['ibu kota kabupaten', 'Capital of Regency'],
  ['jumlah pulau', 'Number of Islands'],
  ['luas daerah', 'Total Area'],
  ['luas panen', 'Harvested Area'],
  ['luas lahan', 'Land Area'],
  ['luas wilayah', 'Total Area'],
  ['luas total area', 'Total Area'],
  ['panjang jalan', 'Road Length'],
  ['jumlah sekolah', 'Number of Schools'],
  ['jumlah murid', 'Number of Students'],
  ['jumlah guru', 'Number of Teachers'],
  ['jumlah kendaraan', 'Number of Vehicles'],
  ['jumlah wisatawan', 'Number of Tourists'],
  ['jumlah sarana', 'Number of Facilities'],
  ['jumlah desa', 'Number of Villages'],
  ['jumlah kelurahan', 'Number of Subdistricts'],
  ['tenaga kesehatan', 'Health Workers'],
  ['tenaga kerja', 'Labor Force'],
  ['angkatan kerja', 'Labor Force'],
  ['air bersih', 'Clean Water'],
  ['rumah sakit', 'Hospital'],
  ['curah hujan', 'Rainfall'],
  ['hari hujan', 'Rainy Days'],
  ['suhu udara', 'Air Temperature'],
  ['kelembaban udara', 'Air Humidity'],
  ['kecepatan angin', 'Wind Speed'],
  ['jenis kelamin', 'Sex'],
  ['jumlah', 'Total'],
  ['kecamatan', 'District'],
  ['kelurahan', 'Subdistrict'],
  ['kabupaten/kota', 'Regency/Municipality'],
  ['kabupaten', 'Regency'],
  ['provinsi', 'Province'],
  ['kota', 'City'],
  ['desa', 'Village'],
  ['penduduk', 'Population'],
  ['laki-laki', 'Male'],
  ['perempuan', 'Female'],
  ['umur', 'Age'],
  ['usia', 'Age'],
  ['pendidikan', 'Education'],
  ['kesehatan', 'Health'],
  ['pertanian', 'Agriculture'],
  ['perkebunan', 'Plantation'],
  ['peternakan', 'Livestock'],
  ['perikanan', 'Fishery'],
  ['kehutanan', 'Forestry'],
  ['pertambangan', 'Mining'],
  ['industri', 'Industry'],
  ['perdagangan', 'Trade'],
  ['pariwisata', 'Tourism'],
  ['pemerintahan', 'Government'],
  ['penginapan', 'Accommodation'],
  ['wisatawan', 'Tourists'],
  ['hotel', 'Hotel'],
  ['produksi', 'Production'],
  ['komoditas', 'Commodity'],
  ['sarana', 'Facilities'],
  ['prasarana', 'Infrastructure'],
  ['panjang', 'Length'],
  ['lebar', 'Width'],
  ['sekolah', 'Schools'],
  ['murid', 'Students'],
  ['guru', 'Teachers'],
  ['kelas', 'Classrooms'],
  ['dokter', 'Doctors'],
  ['posyandu', 'Integrated Health Post'],
  ['puskesmas', 'Public Health Center'],
  ['jalan', 'Road'],
  ['kendaraan', 'Vehicles'],
  ['penumpang', 'Passengers'],
  ['barang', 'Goods'],
  ['ekspor', 'Export'],
  ['impor', 'Import'],
  ['nilai', 'Value'],
  ['harga', 'Price'],
  ['inflasi', 'Inflation'],
  ['pdrb', 'GRDP'],
  ['pendapatan', 'Revenue'],
  ['belanja', 'Expenditure'],
  ['anggaran', 'Budget'],
  ['realisasi', 'Realization'],
  ['target', 'Target'],
  ['kemiskinan', 'Poverty'],
  ['pengangguran', 'Unemployment'],
  ['upah', 'Wage'],
  ['pulau', 'Island'],
  ['sungai', 'River'],
  ['gunung', 'Mountain'],
  ['laut', 'Sea'],
  ['pesisir', 'Coastal'],
  ['daratan', 'Land'],
  ['wilayah', 'Region'],
  ['daerah', 'Area'],
  ['luas', 'Area'],
  ['tahun', 'Year'],
  ['bulan', 'Month'],
  ['hari', 'Day'],
  ['minggu', 'Week'],
  ['jenis', 'Type'],
  ['kelompok', 'Group'],
  ['status', 'Status'],
  ['rata-rata', 'Average'],
  ['maksimum', 'Maximum'],
  ['minimum', 'Minimum'],
  ['total', 'Total'],
  ['keterangan', 'Description'],
  ['catatan', 'Note'],
  ['sumber', 'Source'],
  ['satuan', 'Unit'],
  ['menurut', 'by'],
  ['berdasarkan', 'by'],
  ['terhadap', 'of'],
  ['dan', 'and'],
  ['di', 'in'],
  ['per', 'per'],
  ['dari', 'of'],
  ['ke', 'to'],
];

/** Kata yang menandai bagian label sudah berbahasa Inggris. */
const ENGLISH_MARKERS = [
  'Total Area',
  'Number of',
  'Percentage',
  'Capital of',
  'District',
  'Population',
  'Harvested',
  'Production',
  'Facilities',
  'Infrastructure',
  'Schools',
  'Students',
  'Teachers',
  'Regency',
  'Province',
  'Average',
];

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const PHRASE_RULES = [...PHRASES]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([id, en]) => ({
    pattern: new RegExp(`(^|[^\\p{L}])(${escapeRegExp(id)})(?![\\p{L}])`, 'giu'),
    en,
  }));

/**
 * Terjemahan berbasis frasa. Frasa yang cocok di awal kalimat otomatis
 * diberi huruf kapital agar hasilnya bergaya judul seperti template BPS.
 */
const translatePhrases = (input: string) => {
  let output = input;
  for (const rule of PHRASE_RULES) {
    output = output.replace(rule.pattern, (_match, prefix: string) => {
      const startsSentence = /(^|[.!?]\s+)$/.test(prefix);
      return prefix + (startsSentence ? capitalize(rule.en) : rule.en);
    });
  }
  return output.replace(/\s+/g, ' ').trim();
};

const capitalize = (value: string) =>
  value.length === 0 ? value : value[0].toUpperCase() + value.slice(1);

/** Menerjemahkan satuan di dalam tanda kurung, mis. "km persegi/sq.km". */
const translateUnits = (unit: string) => {
  let result = unit.trim();
  for (const [pattern, replacement] of UNIT_RULES) {
    result = result.replace(pattern, replacement);
  }
  return result.replace(/\s+/g, ' ').trim();
};

/**
 * Pola geografis: "di Kabupaten Barru" → "in Barru Regency",
 * "Kota Makassar" → "Makassar City".
 */
const GEO_RULES: Array<[RegExp, string]> = [
  [/\bdi\s+Kabupaten\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, 'in $1 Regency'],
  [/\bdi\s+Kota\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, 'in $1 City'],
  [/\bdi\s+Provinsi\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, 'in $1 Province'],
  [/\bKabupaten\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, '$1 Regency'],
  [/\bKota\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, '$1 City'],
  [/\bProvinsi\s+([\p{Lu}][\p{L}\s]*?)(?=[,;.]|$)/gu, '$1 Province'],
];

const normalize = (value: string) =>
  value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Menerjemahkan judul tabel. Judul yang sudah berbahasa Inggris (mengandung
 * penanda Inggris dan tanpa kata Indonesia) dibiarkan apa adanya.
 */
export const translateBpsTitle = (title: string): string => {
  const text = normalize(title);
  if (!text) return '';
  let output = text;
  for (const [pattern, replacement] of GEO_RULES) {
    output = output.replace(pattern, replacement);
  }
  return translatePhrases(output);
};

/** Mencari awal bagian Inggris pada label campuran, mis. "Luas Total Area". */
const splitEnglishTail = (text: string) => {
  let best = -1;
  for (const marker of ENGLISH_MARKERS) {
    const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(marker)}\\b`, 'u');
    const match = pattern.exec(text);
    if (!match) continue;
    const index = match.index + (text[match.index] === ' ' ? 1 : 0);
    if (index > 0 && (best < 0 || index < best)) best = index;
  }
  if (best <= 0) return { id: text, en: '' };
  return {
    id: text.slice(0, best).trim().replace(/[-–,;]$/, '').trim(),
    en: text.slice(best).trim(),
  };
};

/**
 * Memisahkan label kolom campuran menjadi versi Indonesia dan Inggris.
 * Contoh: "Luas Total Area (km persegi/sq.km)" →
 * `{ id: 'Luas', en: 'Total Area (km²/sq.km)' }`.
 */
export const localizeBpsLabel = (raw: string): BilingualLabel => {
  const text = normalize(raw);
  if (!text) return { id: '', en: '' };

  const parenMatch = /\(([^)]*)\)\s*$/.exec(text);
  const paren = parenMatch ? parenMatch[1].trim() : '';
  const core = parenMatch ? text.slice(0, parenMatch.index).trim() : text;

  const { id, en: englishTail } = splitEnglishTail(core);
  const englishCore = englishTail || translatePhrases(id);
  const englishUnit = paren ? translateUnits(paren) : '';

  return {
    id: id || core,
    en: englishUnit ? `${englishCore} (${englishUnit})` : englishCore,
  };
};

