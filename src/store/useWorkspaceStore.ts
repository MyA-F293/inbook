import { create } from 'zustand';

export const WORKSPACE_UI_STORAGE_KEY = 'inbook-workspace-ui';

export interface WorkspaceUiPrefs {
  showLeftPanel: boolean;
  showInspector: boolean;
  showToolbar: boolean;
  showStatusBar: boolean;
  focusMode: boolean;
}

const DEFAULT_PREFS: WorkspaceUiPrefs = {
  showLeftPanel: true,
  showInspector: true,
  showToolbar: true,
  showStatusBar: true,
  focusMode: false,
};

const readStoredPrefs = (): WorkspaceUiPrefs => {
  if (typeof window === 'undefined') return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(WORKSPACE_UI_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<WorkspaceUiPrefs>;
    return {
      showLeftPanel:
        typeof parsed.showLeftPanel === 'boolean'
          ? parsed.showLeftPanel
          : DEFAULT_PREFS.showLeftPanel,
      showInspector:
        typeof parsed.showInspector === 'boolean'
          ? parsed.showInspector
          : DEFAULT_PREFS.showInspector,
      showToolbar:
        typeof parsed.showToolbar === 'boolean'
          ? parsed.showToolbar
          : DEFAULT_PREFS.showToolbar,
      showStatusBar:
        typeof parsed.showStatusBar === 'boolean'
          ? parsed.showStatusBar
          : DEFAULT_PREFS.showStatusBar,
      // Always boot out of focusMode so menus are discoverable on reload
      focusMode: false,
    };
  } catch {
    return DEFAULT_PREFS;
  }
};

const persistPrefs = (prefs: WorkspaceUiPrefs) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      WORKSPACE_UI_STORAGE_KEY,
      JSON.stringify({
        showLeftPanel: prefs.showLeftPanel,
        showInspector: prefs.showInspector,
        showToolbar: prefs.showToolbar,
        showStatusBar: prefs.showStatusBar,
      }),
    );
  } catch {
    // Ignore storage quota or privacy errors
  }
};

interface WorkspaceState extends WorkspaceUiPrefs {
  toggleLeftPanel: () => void;
  setLeftPanel: (visible: boolean) => void;
  toggleInspector: () => void;
  setInspector: (visible: boolean) => void;
  toggleToolbar: () => void;
  toggleStatusBar: () => void;
  toggleFocusMode: () => void;
  setFocusMode: (enabled: boolean) => void;
  showAllPanels: () => void;
}

const initialPrefs = readStoredPrefs();

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  ...initialPrefs,

  toggleLeftPanel: () => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showLeftPanel: current.focusMode ? true : !current.showLeftPanel,
    };
    persistPrefs(next);
    set(next);
  },

  setLeftPanel: (visible) => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showLeftPanel: visible,
    };
    persistPrefs(next);
    set(next);
  },

  toggleInspector: () => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showInspector: current.focusMode ? true : !current.showInspector,
    };
    persistPrefs(next);
    set(next);
  },

  setInspector: (visible) => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showInspector: visible,
    };
    persistPrefs(next);
    set(next);
  },

  toggleToolbar: () => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showToolbar: current.focusMode ? true : !current.showToolbar,
    };
    persistPrefs(next);
    set(next);
  },

  toggleStatusBar: () => {
    const current = get();
    const next: WorkspaceUiPrefs = {
      ...current,
      focusMode: false,
      showStatusBar: current.focusMode ? true : !current.showStatusBar,
    };
    persistPrefs(next);
    set(next);
  },

  toggleFocusMode: () => {
    set((state) => ({ focusMode: !state.focusMode }));
  },

  setFocusMode: (enabled) => {
    set({ focusMode: enabled });
  },

  showAllPanels: () => {
    persistPrefs(DEFAULT_PREFS);
    set(DEFAULT_PREFS);
  },
}));
