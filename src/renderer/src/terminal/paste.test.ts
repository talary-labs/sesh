import { describe, expect, it } from 'vitest'
import { clipboardPaste, dropPaste, imagePasteKeys, quotePath, quotePaths } from './paste'

describe('imagePasteKeys', () => {
  it('is Alt+V on Windows', () => {
    expect(imagePasteKeys('win32')).toBe('\x1bv')
  })

  it('is Ctrl+V elsewhere', () => {
    expect(imagePasteKeys('linux')).toBe('\x16')
    expect(imagePasteKeys('darwin')).toBe('\x16')
  })
})

describe('quotePath', () => {
  it('leaves a path of letters, digits and path characters as it is', () => {
    expect(quotePath('C:\\Users\\me\\shot_1-final.png')).toBe('C:\\Users\\me\\shot_1-final.png')
    expect(quotePath('/home/me/Ünïcode/日本.png')).toBe('/home/me/Ünïcode/日本.png')
  })

  it.each([
    'C:\\a;calc.png',
    'C:\\a&calc.png',
    'C:\\a|calc.png',
    'C:\\a>out.png',
    'C:\\a<in.png',
    'C:\\a^b.png',
    'C:\\a(1).png',
    'C:\\100%.png',
    'C:\\a,b.png',
    "C:\\John's shot.png",
    'C:\\a b.png',
  ])('puts %s in double quotes, where cmd, PowerShell and bash run nothing', (path) => {
    expect(quotePath(path)).toBe(`"${path}"`)
  })

  it.each(['/tmp/$(rm -rf ~).png', '/tmp/`id`.png', 'C:\\Hello!.png', 'C:\\$Recycle.Bin\\a b.png', '/tmp/a"b.png'])(
    'puts %s in single quotes, as double quotes would still expand it',
    (path) => {
      expect(quotePath(path)).toBe(`'${path}'`)
    },
  )

  it('takes the curly quotes PowerShell ends a quoted string on as quotes', () => {
    expect(quotePath('C:\\a”;calc;”.png')).toBe("'C:\\a”;calc;”.png'")
    expect(quotePath('C:\\a’;calc;’.png')).toBe('"C:\\a’;calc;’.png"')
    expect(quotePath('C:\\a”’$x.png')).toBeNull()
  })

  it.each(["/tmp/it's $HOME.png", 'C:\\a$b&calc.png', '/tmp/a`b|c.png', '/tmp/"$(id)"&.png'])(
    'gives no quoting for %s, which no quoting makes safe in every shell',
    (path) => {
      expect(quotePath(path)).toBeNull()
    },
  )
})

describe('quotePaths', () => {
  it('separates paths with spaces', () => {
    expect(quotePaths(['C:\\a.png', 'C:\\b.txt'])).toBe('C:\\a.png C:\\b.txt')
  })

  it('quotes a path with a space', () => {
    expect(quotePaths(['C:\\My Pictures\\shot 1.png', 'C:\\b.txt'])).toBe('"C:\\My Pictures\\shot 1.png" C:\\b.txt')
  })

  it('leaves out files with no path', () => {
    expect(quotePaths(['', 'C:\\a.png'])).toBe('C:\\a.png')
  })

  it('quotes each path on its own and leaves out one that cannot be made safe', () => {
    expect(quotePaths(['C:\\a;calc.png', 'C:\\$x&y.png', '/tmp/$HOME.png', 'C:\\b.txt'])).toBe(
      `"C:\\a;calc.png" '/tmp/$HOME.png' C:\\b.txt`,
    )
  })

  it('leaves out paths with control characters', () => {
    expect(quotePaths(['/tmp/a\nrm -rf ~', '/tmp/\x1b[201~x', '/tmp/ok'])).toBe('/tmp/ok')
  })
})

describe('clipboardPaste', () => {
  it('pastes text when there is text', () => {
    expect(clipboardPaste('hello', ['C:\\a.png'], 'win32')).toEqual({ kind: 'text', text: 'hello' })
  })

  it('pastes the paths of copied files when there is no text', () => {
    expect(clipboardPaste('', ['C:\\a b.png', 'C:\\c.png'], 'win32')).toEqual({
      kind: 'text',
      text: '"C:\\a b.png" C:\\c.png',
    })
  })

  it('asks the agent to paste an image when there is neither text nor files', () => {
    expect(clipboardPaste('', [], 'win32')).toEqual({ kind: 'keys', keys: '\x1bv' })
    expect(clipboardPaste('', [''], 'linux')).toEqual({ kind: 'keys', keys: '\x16' })
  })
})

describe('dropPaste', () => {
  it('pastes the paths of dropped files', () => {
    expect(dropPaste('ignored', ['C:\\a.png'])).toEqual({ kind: 'text', text: 'C:\\a.png' })
  })

  it('pastes dropped text', () => {
    expect(dropPaste('some text', [])).toEqual({ kind: 'text', text: 'some text' })
  })

  it('does nothing for a drop with neither', () => {
    expect(dropPaste('', [''])).toEqual({ kind: 'nothing' })
  })
})
