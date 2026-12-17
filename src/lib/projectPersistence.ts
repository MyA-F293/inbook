import { BOOK_TEMPLATE_SCHEMA_VERSION, type BookPage, type MasterPage } from '@/types/book';
import {
  DEFAULT_PROJECT_SETTINGS,
  type ProjectSettings,
} from '@/types/document';

export interface InbookProjectFile {
  schemaVersion: typeof BOOK_TEMPLATE_SCHEMA_VERSION;
  exportedAt: string;
  projectSettings: ProjectSettings;
  activePageId: string;
  masterPages: MasterPage[];
  pages: BookPage[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Membangun objek proyek serializable (.inbook.json) tanpa kredensial mentah.
 */
export function serializeProjectFile(input: {
  projectSettings: ProjectSettings;
  pages: BookPage[];
  masterPages: MasterPage[];
  activePageId: string;
}): InbookProjectFile {
  return {
    schemaVersion: BOOK_TEMPLATE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    projectSettings: {
      ...DEFAULT_PROJECT_SETTINGS,
      ...input.projectSettings,
    },
    activePageId: input.activePageId,
    masterPages: structuredClone(input.masterPages),
    pages: structuredClone(input.pages),
  };
}

export function downloadProjectJson(project: InbookProjectFile) {
  const slug = (project.projectSettings.titleId || 'inbook-proyek')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  const filename = `${slug || 'inbook-proyek'}.inbook.json`;
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Validasi runtime ketat terhadap payload file .inbook.json saat dimuat.
 */
export function parseAndValidateProjectJson(rawText: string): InbookProjectFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File bukan format JSON yang valid.');
  }

  if (!isRecord(parsed)) {
    throw new Error('Struktur file proyek tidak valid.');
  }

  const version = parsed.schemaVersion;
  if (version !== BOOK_TEMPLATE_SCHEMA_VERSION) {
    throw new Error(
      `Versi skema proyek tidak didukung (${String(version ?? 'tidak diketahui')}).`,
    );
  }

  if (!Array.isArray(parsed.pages) || parsed.pages.length === 0) {
    throw new Error('File proyek harus berisi minimal satu halaman pada `pages`.');
  }

  if (!Array.isArray(parsed.masterPages) || parsed.masterPages.length === 0) {
    throw new Error('File proyek harus berisi daftar `masterPages`.');
  }

  for (const page of parsed.pages) {
    if (
      !isRecord(page) ||
      typeof page.id !== 'string' ||
      typeof page.masterId !== 'string' ||
      !Array.isArray(page.localElements)
    ) {
      throw new Error('Terdapat entri halaman yang rusak pada file proyek.');
    }
  }

  for (const master of parsed.masterPages) {
    if (
      !isRecord(master) ||
      typeof master.id !== 'string' ||
      typeof master.prefix !== 'string' ||
      !Array.isArray(master.leftPageElements) ||
      !Array.isArray(master.rightPageElements)
    ) {
      throw new Error('Terdapat entri master page yang rusak pada file proyek.');
    }
  }

  const rawSettings = isRecord(parsed.projectSettings)
    ? parsed.projectSettings
    : {};
  const projectSettings: ProjectSettings = {
    titleId:
      typeof rawSettings.titleId === 'string'
        ? rawSettings.titleId
        : DEFAULT_PROJECT_SETTINGS.titleId,
    titleEn:
      typeof rawSettings.titleEn === 'string'
        ? rawSettings.titleEn
        : DEFAULT_PROJECT_SETTINGS.titleEn,
    regionName:
      typeof rawSettings.regionName === 'string'
        ? rawSettings.regionName
        : DEFAULT_PROJECT_SETTINGS.regionName,
    regionNameEn:
      typeof rawSettings.regionNameEn === 'string'
        ? rawSettings.regionNameEn
        : DEFAULT_PROJECT_SETTINGS.regionNameEn,
    year:
      typeof rawSettings.year === 'string'
        ? rawSettings.year
        : DEFAULT_PROJECT_SETTINGS.year,
    volume:
      typeof rawSettings.volume === 'string'
        ? rawSettings.volume
        : DEFAULT_PROJECT_SETTINGS.volume,
    catalogNumber:
      typeof rawSettings.catalogNumber === 'string'
        ? rawSettings.catalogNumber
        : DEFAULT_PROJECT_SETTINGS.catalogNumber,
    issn:
      typeof rawSettings.issn === 'string'
        ? rawSettings.issn
        : DEFAULT_PROJECT_SETTINGS.issn,
    publicationNumber:
      typeof rawSettings.publicationNumber === 'string'
        ? rawSettings.publicationNumber
        : DEFAULT_PROJECT_SETTINGS.publicationNumber,
    publisherId:
      typeof rawSettings.publisherId === 'string'
        ? rawSettings.publisherId
        : DEFAULT_PROJECT_SETTINGS.publisherId,
    publisherEn:
      typeof rawSettings.publisherEn === 'string'
        ? rawSettings.publisherEn
        : DEFAULT_PROJECT_SETTINGS.publisherEn,
    apiBaseUrl:
      typeof rawSettings.apiBaseUrl === 'string'
        ? rawSettings.apiBaseUrl
        : DEFAULT_PROJECT_SETTINGS.apiBaseUrl,
    apiCredentialRef:
      typeof rawSettings.apiCredentialRef === 'string'
        ? rawSettings.apiCredentialRef
        : DEFAULT_PROJECT_SETTINGS.apiCredentialRef,
  };

  const pages = parsed.pages as BookPage[];
  const masterPages = parsed.masterPages as MasterPage[];
  const activePageId =
    typeof parsed.activePageId === 'string' &&
    pages.some((p) => p.id === parsed.activePageId)
      ? parsed.activePageId
      : pages[0].id;

  return {
    schemaVersion: BOOK_TEMPLATE_SCHEMA_VERSION,
    exportedAt:
      typeof parsed.exportedAt === 'string'
        ? parsed.exportedAt
        : new Date().toISOString(),
    projectSettings,
    activePageId,
    masterPages,
    pages,
  };
}
