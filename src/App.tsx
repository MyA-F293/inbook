import { useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { EditorStage } from '@/components/canvas/EditorStage';
import { EditorRail } from '@/components/layout/EditorRail';
import { FocusModeHud } from '@/components/layout/FocusModeHud';
import { LeftPanel, type LeftPanelTab } from '@/components/layout/LeftPanel';
import { MenuBar } from '@/components/layout/MenuBar';
import { ToolStrip } from '@/components/layout/ToolStrip';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Inspector } from '@/components/ui/Inspector';
import { StatusBar } from '@/components/ui/StatusBar';
import { TableWorkbench } from '@/components/table/TableWorkbench';
import { useEditorStore } from '@/store/useEditorStore';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { DatasetCatalog } from '@/components/table/DatasetCatalog';
import { ImportPublicationDialog } from '@/components/layout/ImportPublicationDialog';
import { ProjectSettingsDialog } from '@/components/layout/ProjectSettingsDialog';
import { ToastBanner } from '@/components/ui/ToastBanner';

export default function App() {
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('pages');
  const tableEditorId = useEditorStore((state) => state.tableEditorId);
  const tableElement = useEditorStore((state) =>
    state.page.elements.find(
      (element) => element.id === state.tableEditorId && element.type === 'table',
    ),
  );
  const datasetCatalogOpen = useEditorStore(
    (state) => state.datasetCatalogOpen || Boolean(state.datasetCatalogTableId),
  );
  const settingsOpen = useEditorStore((state) => state.settingsOpen);
  const importPublicationOpen = useEditorStore(
    (state) => state.importPublicationOpen,
  );

  const showLeftPanel = useWorkspaceStore((state) => state.showLeftPanel);
  const showInspector = useWorkspaceStore((state) => state.showInspector);
  const showToolbar = useWorkspaceStore((state) => state.showToolbar);
  const showStatusBar = useWorkspaceStore((state) => state.showStatusBar);
  const focusMode = useWorkspaceStore((state) => state.focusMode);
  const setLeftPanel = useWorkspaceStore((state) => state.setLeftPanel);
  const toggleLeftPanel = useWorkspaceStore((state) => state.toggleLeftPanel);

  const leftVisible = !focusMode && showLeftPanel;
  const rightVisible = !focusMode && showInspector;
  const toolbarVisible = !focusMode && showToolbar;
  const statusVisible = !focusMode && showStatusBar;

  const handleRailSelect = (tab: LeftPanelTab) => {
    if (tab === leftTab && showLeftPanel) {
      setLeftPanel(false);
    } else {
      setLeftTab(tab);
      setLeftPanel(true);
    }
  };

  return (
    <TooltipProvider>
      <div className="flex h-screen w-screen flex-col overflow-hidden bg-background text-foreground select-none">
        {!focusMode && <MenuBar />}

        <div className="flex min-h-0 flex-1">
          {!focusMode && (
            <EditorRail
              value={leftTab}
              panelOpen={showLeftPanel}
              onChange={handleRailSelect}
              onTogglePanel={toggleLeftPanel}
            />
          )}
          <PanelGroup direction="horizontal" autoSaveId="inbook-layout">
            {leftVisible && (
              <>
                <Panel
                  id="left-panel"
                  order={1}
                  defaultSize={15}
                  minSize={11}
                  maxSize={30}
                  className="min-w-36"
                >
                  <LeftPanel tab={leftTab} />
                </Panel>
                <PanelResizeHandle className="panel-handle" />
              </>
            )}

            <Panel id="canvas-panel" order={2} minSize={30} className="min-w-0">
              <div className="flex h-full flex-col">
                {toolbarVisible && <ToolStrip />}
                <EditorStage />
              </div>
            </Panel>

            {rightVisible && (
              <>
                <PanelResizeHandle className="panel-handle" />
                <Panel
                  id="right-panel"
                  order={3}
                  defaultSize={21}
                  minSize={16}
                  maxSize={34}
                  className="min-w-56"
                >
                  <Inspector />
                </Panel>
              </>
            )}
          </PanelGroup>
        </div>

        {statusVisible && <StatusBar />}
        {focusMode && <FocusModeHud />}
      </div>
      {tableEditorId && tableElement?.type === 'table' && (
        <TableWorkbench
          key={tableEditorId}
          table={tableElement.table}
          tableElementId={tableEditorId}
        />
      )}
      {datasetCatalogOpen && (
        <DatasetCatalog
          onClose={() => useEditorStore.getState().closeDatasetCatalog()}
        />
      )}
      {settingsOpen && <ProjectSettingsDialog />}
      {importPublicationOpen && <ImportPublicationDialog />}
      <ToastBanner />
    </TooltipProvider>
  );
}
