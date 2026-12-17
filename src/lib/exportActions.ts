import { canvasRefs } from './canvasRefs';
import {
  capturePageImage,
  downloadDataURL,
  exportMultiPageAsPDF,
  exportPageAsPDF,
} from './export';
import { useEditorStore } from '../store/useEditorStore';

const waitFrames = (count = 2) =>
  new Promise<void>((resolve) => {
    let remaining = count;
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

const safeSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'inbook';

export async function exportPagePNG() {
  const store = useEditorStore.getState();
  const prevSelected = store.selectedId;
  const prevMargins = store.showMargins;
  const prevSpread = store.spreadMode;

  store.endEdit();
  store.select(null);
  store.setShowMargins(false);
  store.setSpreadMode(false);
  await waitFrames(2);

  try {
    const node = canvasRefs.page;
    if (!node) {
      store.showToast('Kanvas halaman belum siap untuk diekspor.', 'error');
      return;
    }
    const currentPage = useEditorStore.getState().page;
    const dataURL = capturePageImage(node, currentPage, 3);
    const activeBookPage = store.pages.find((p) => p.id === store.activePageId);
    const suffix = activeBookPage?.displayPageNumber || 'halaman';
    downloadDataURL(dataURL, `${safeSlug(store.projectSettings.titleId)}-${suffix}.png`);
    store.showToast('Halaman berhasil diekspor ke PNG (3×).', 'success');
  } catch (error) {
    store.showToast(
      error instanceof Error ? error.message : 'Gagal mengekspor halaman ke PNG.',
      'error',
    );
  } finally {
    store.setShowMargins(prevMargins);
    store.setSpreadMode(prevSpread);
    if (prevSelected) store.select(prevSelected);
  }
}

export async function exportPagePDF() {
  const store = useEditorStore.getState();
  const prevSelected = store.selectedId;
  const prevMargins = store.showMargins;
  const prevSpread = store.spreadMode;

  store.endEdit();
  store.select(null);
  store.setShowMargins(false);
  store.setSpreadMode(false);
  await waitFrames(2);

  try {
    const node = canvasRefs.page;
    if (!node) {
      store.showToast('Kanvas halaman belum siap untuk diekspor.', 'error');
      return;
    }
    const currentPage = useEditorStore.getState().page;
    const dataURL = capturePageImage(node, currentPage, 3);
    const activeBookPage = store.pages.find((p) => p.id === store.activePageId);
    const suffix = activeBookPage?.displayPageNumber || 'halaman';
    await exportPageAsPDF(
      dataURL,
      currentPage,
      `${safeSlug(store.projectSettings.titleId)}-${suffix}.pdf`,
    );
    store.showToast('Halaman berhasil diekspor ke PDF B5.', 'success');
  } catch (error) {
    store.showToast(
      error instanceof Error ? error.message : 'Gagal mengekspor halaman ke PDF.',
      'error',
    );
  } finally {
    store.setShowMargins(prevMargins);
    store.setSpreadMode(prevSpread);
    if (prevSelected) store.select(prevSelected);
  }
}

export async function exportBookPDF() {
  const store = useEditorStore.getState();
  const pages = [...store.pages];
  if (pages.length === 0) return;

  const prevActivePageId = store.activePageId;
  const prevEditingMasterId = store.editingMasterId;
  const prevSelected = store.selectedId;
  const prevMargins = store.showMargins;
  const prevSpread = store.spreadMode;

  store.endEdit();
  store.select(null);
  store.setShowMargins(false);
  store.setSpreadMode(false);
  store.showToast(`Menyiapkan ekspor ${pages.length} halaman ke PDF B5...`, 'info');

  const captured: Array<{ dataURL: string; width: number; height: number }> = [];

  try {
    for (const bookPage of pages) {
      store.selectPage(bookPage.id);
      await waitFrames(3);
      const node = canvasRefs.page;
      if (!node) continue;
      const currentPage = useEditorStore.getState().page;
      const dataURL = capturePageImage(node, currentPage, 2.5);
      captured.push({
        dataURL,
        width: currentPage.width,
        height: currentPage.height,
      });
    }

    const filename = `${safeSlug(store.projectSettings.titleId)}-lengkap-b5.pdf`;
    await exportMultiPageAsPDF(captured, filename);
    store.showToast(
      `PDF lengkap (${captured.length} halaman B5) berhasil diunduh.`,
      'success',
    );
  } catch (error) {
    store.showToast(
      error instanceof Error ? error.message : 'Gagal mengekspor PDF seluruh buku.',
      'error',
    );
  } finally {
    store.setShowMargins(prevMargins);
    store.setSpreadMode(prevSpread);
    if (prevEditingMasterId) {
      store.editMaster(prevEditingMasterId);
    } else {
      store.selectPage(prevActivePageId);
    }
    if (prevSelected) store.select(prevSelected);
  }
}
