/** What the system's file manager is called on `platform`, as Node names it, to name it in menus. */
export function fileManagerName(platform: string): string {
  if (platform === 'win32') return 'File Explorer'
  if (platform === 'darwin') return 'Finder'
  return 'the file manager'
}
