import { describe, expect, it } from 'vitest'
import { fileManagerName } from './file-manager'

describe('fileManagerName', () => {
  it('names File Explorer on Windows, Finder on macOS and the file manager elsewhere', () => {
    expect(fileManagerName('win32')).toBe('File Explorer')
    expect(fileManagerName('darwin')).toBe('Finder')
    expect(fileManagerName('linux')).toBe('the file manager')
  })
})
