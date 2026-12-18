import type { HostTerminalInfo } from '../host/protocol'
import type { SeshManager } from '../seshes/sesh-manager'
import type { WebWindows } from '../web/web-windows'
import type { FloatingWindows } from '../windows/floating-windows'
import type { Splits } from '../splits/splits'
import type { Workspace } from './workspace'
import type { WorkspaceKeeper } from './workspace-keeper'

/**
 * Opens again what was open when sesh last stopped: the seshes (reconnecting to those in `running`), then their
 * splits, their floating windows, then their web windows.
 * Meanwhile what is not back yet is saved as it was.
 */
export async function restoreWorkspace(
  saved: Workspace,
  services: {
    seshes: SeshManager
    floating: FloatingWindows
    web: WebWindows
    keeper: WorkspaceKeeper
    splits?: Splits
  },
  running: HostTerminalInfo[] = [],
): Promise<void> {
  const { seshes, floating, web, keeper, splits } = services
  keeper.hold()
  try {
    await seshes.restore(saved.seshes, running)
    splits?.restore(saved.splits ?? [], new Set(seshes.list().map(({ sesh }) => sesh.id)))
    floating.restore(saved.floating, seshes.list())
    await web.restore(saved.web)
  } catch (error) {
    console.error('What was open could not all be brought back:', error)
  } finally {
    keeper.release()
  }
}
