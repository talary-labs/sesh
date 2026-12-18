import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import type { Locator } from '@playwright/test'
import { folder, test, expect, type SeshApp } from './harness'

const PNG_DOT =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='

function imagePastes(sesh: SeshApp) {
  return sesh.agentLog().filter((entry) => entry.type === 'image-paste')
}

function pastes(sesh: SeshApp): string[] {
  return sesh
    .agentLog()
    .filter((entry) => entry.type === 'paste')
    .map((entry) => entry.text ?? '')
}

/** Puts only an image on the clipboard, like a screenshot. */
async function copyImage(sesh: SeshApp): Promise<void> {
  await sesh.app.evaluate(({ clipboard, nativeImage }, dataUrl) => {
    clipboard.clear()
    clipboard.writeImage(nativeImage.createFromDataURL(dataUrl))
  }, PNG_DOT)
}

/** Makes the terminal's right-click menu choose Paste at once, as the native menu cannot be clicked. */
async function menuChoosesPaste(sesh: SeshApp): Promise<void> {
  await sesh.app.evaluate(({ Menu }) => {
    type Item = { label?: string; click?: () => void }
    Menu.buildFromTemplate = ((template: Item[]) => ({
      popup: ({ callback }: { callback?: () => void }) => {
        template.find((item) => item.label === 'Paste')?.click?.()
        callback?.()
      },
    })) as unknown as typeof Menu.buildFromTemplate
  })
}

/** Drops the file at `filePath` on `target` the way a file from the file manager arrives: a File backed by disk. */
async function dropFile(sesh: SeshApp, target: Locator, filePath: string): Promise<boolean> {
  await sesh.page.evaluate(() => {
    const input = document.createElement('input')
    input.type = 'file'
    input.id = 'drop-source'
    input.hidden = true
    document.body.append(input)
  })
  await sesh.page.setInputFiles('#drop-source', filePath)
  return target.evaluate((element) => {
    const input = document.getElementById('drop-source') as HTMLInputElement
    const data = new DataTransfer()
    for (const file of Array.from(input.files ?? [])) data.items.add(file)
    input.remove()
    element.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data }))
    const drop = new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data })
    element.dispatchEvent(drop)
    return drop.defaultPrevented
  })
}

test('Ctrl+V with only an image asks the agent to paste it', { tag: '@clipboard' }, async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await copyImage(sesh)
  await sesh.page.keyboard.press('Control+V')
  await sesh.waitForScreen(seshId, '[image paste]')
  expect(imagePastes(sesh).map((entry) => entry.keys)).toEqual([process.platform === 'win32' ? 'alt+v' : 'ctrl+v'])
  expect(pastes(sesh)).toEqual([])
})

test('the menu Paste does what Ctrl+V does', { tag: '@clipboard' }, async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await menuChoosesPaste(sesh)

  await copyImage(sesh)
  await sesh.terminal(seshId).click({ button: 'right' })
  await expect.poll(() => imagePastes(sesh).length).toBe(1)

  await sesh.app.evaluate(({ clipboard }) => clipboard.writeText('from the menu'))
  await sesh.terminal(seshId).click({ button: 'right' })
  await expect.poll(() => pastes(sesh)).toEqual(['from the menu'])
})

test(
  'a dictation tool that sends Ctrl+V and then puts its old clipboard back gets its own text pasted',
  { tag: '@clipboard' },
  async ({ sesh, dirs }) => {
    await sesh.startSesh(folder(dirs, 'support'))
    for (const [key, dictated] of [
      ['Control+V', 'dictated words'],
      ['Control+Shift+V', 'more dictated words'],
    ] as const) {
      await sesh.app.evaluate(({ clipboard }, text) => clipboard.writeText(text), dictated)
      // The old clipboard goes back straight after the key press, sooner than such tools do it.
      await sesh.page.evaluate(() => {
        const onKey = (event: KeyboardEvent) => {
          if (event.code !== 'KeyV') return
          window.removeEventListener('keydown', onKey, true)
          setTimeout(() => void window.sesh.clipboard.writeText('the old clipboard'))
        }
        window.addEventListener('keydown', onKey, true)
      })
      await sesh.page.keyboard.press(key)
      await expect.poll(() => pastes(sesh).at(-1)).toBe(dictated)
      // The old clipboard is back before the next dictation, so it cannot land on top of that one.
      await expect.poll(() => sesh.clipboardText()).toBe('the old clipboard')
    }
    expect(pastes(sesh)).toEqual(['dictated words', 'more dictated words'])
    expect(imagePastes(sesh)).toEqual([])
  },
)

test('Ctrl+V pastes the paths of copied files', { tag: '@clipboard' }, async ({ sesh, dirs }) => {
  test.skip(process.platform !== 'win32', 'copies files with Windows PowerShell')
  const support = folder(dirs, 'support')
  const first = path.join(support, 'screen shot.png')
  const second = path.join(support, 'notes.txt')
  writeFileSync(first, '')
  writeFileSync(second, '')
  await sesh.startSesh(support)
  execFileSync('powershell.exe', [
    '-NoProfile',
    '-Command',
    `Set-Clipboard -Path '${first.replaceAll("'", "''")}','${second.replaceAll("'", "''")}'`,
  ])
  await sesh.page.keyboard.press('Control+V')
  await expect.poll(() => pastes(sesh)).toEqual([`"${first}" ${second}`])
  expect(imagePastes(sesh)).toEqual([])
})

test('dropping a file on the terminal pastes its path', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const file = path.join(support, 'dropped image.png')
  writeFileSync(file, '')
  const seshId = await sesh.startSesh(support)

  expect(await dropFile(sesh, sesh.terminal(seshId), file)).toBe(true)
  await expect.poll(() => pastes(sesh)).toEqual([`"${file}"`])
  await expect(sesh.terminal(seshId)).not.toHaveAttribute('data-dropping')
  await expect(sesh.terminal(seshId).locator('textarea')).toBeFocused()
})

test('dragging over a terminal shows where the drop goes', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  const terminal = sesh.terminal(seshId)
  await terminal.evaluate((element) => {
    const data = new DataTransfer()
    data.items.add(new File(['x'], 'a.txt'))
    element.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect(terminal).toHaveAttribute('data-dropping', 'Drop to paste the file paths')
  await terminal.evaluate((element) => {
    element.dispatchEvent(new DragEvent('dragleave', { bubbles: true, relatedTarget: document.body }))
  })
  await expect(terminal).not.toHaveAttribute('data-dropping')
})

test('dropping text on the terminal pastes it', async ({ sesh, dirs }) => {
  const seshId = await sesh.startSesh(folder(dirs, 'support'))
  await sesh.terminal(seshId).evaluate((element) => {
    const data = new DataTransfer()
    data.setData('text/plain', 'dropped words')
    element.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data }))
  })
  await expect.poll(() => pastes(sesh)).toEqual(['dropped words'])
})

test('a file dropped on the list does not open in the window', async ({ sesh, dirs }) => {
  const support = folder(dirs, 'support')
  const file = path.join(support, 'stray.txt')
  writeFileSync(file, 'stray')
  await sesh.startSesh(support)
  const address = sesh.page.url()

  expect(await dropFile(sesh, sesh.list(), file)).toBe(true)
  expect(sesh.page.url()).toBe(address)
  expect(pastes(sesh)).toEqual([])
})
