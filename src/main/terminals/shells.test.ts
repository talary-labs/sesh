import { describe, expect, it } from 'vitest'
import { findShells, pickShell, shellList } from './shells'

const windowsEnv = {
  SystemRoot: 'C:\\Windows',
  ProgramFiles: 'C:\\Program Files',
  LOCALAPPDATA: 'C:\\Users\\me\\AppData\\Local',
  ComSpec: 'C:\\Windows\\System32\\cmd.exe',
  Path: 'C:\\Windows;C:\\Tools\\Git\\cmd',
}

function windows(files: string[]) {
  return findShells({ env: windowsEnv, platform: 'win32', exists: (file) => files.includes(file) })
}

const everything = [
  'C:\\Program Files\\PowerShell\\7\\pwsh.exe',
  'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
  'C:\\Windows\\System32\\cmd.exe',
  'C:\\Program Files\\Git\\usr\\bin\\bash.exe',
  'C:\\Windows\\System32\\wsl.exe',
]

describe('findShells on Windows', () => {
  it('finds each installed shell, in a fixed order', () => {
    expect(windows(everything).map(({ id, name }) => [id, name])).toEqual([
      ['pwsh', 'PowerShell 7'],
      ['powershell', 'Windows PowerShell'],
      ['cmd', 'Command Prompt'],
      ['git-bash', 'Git Bash'],
      ['wsl', 'WSL'],
    ])
  })

  it('leaves out what is not installed', () => {
    expect(windows(everything.slice(1, 3)).map(({ id }) => id)).toEqual(['powershell', 'cmd'])
  })

  it('finds Git Bash next to the git on the PATH', () => {
    const shells = windows(['C:\\Tools\\Git\\cmd\\git.exe', 'C:\\Tools\\Git\\usr\\bin\\bash.exe'])
    expect(shells.find(({ id }) => id === 'git-bash')?.launch('C:\\work')).toEqual({
      command: { file: 'C:\\Tools\\Git\\usr\\bin\\bash.exe', args: ['--login', '-i'] },
      env: { MSYSTEM: 'MINGW64', CHERE_INVOKING: '1' },
    })
  })

  it('starts PowerShell in the folder after the profile, never putting the folder into the command', () => {
    const folder = "C:\\work\\x\u2019; Remove-Item C:\\important; \u2019 Bob's"
    const launch = windows(everything)[0]?.launch(folder)
    expect(launch?.command.args).toEqual([
      '-NoLogo',
      '-NoExit',
      '-Command',
      'Set-Location -LiteralPath $env:SESH_FOLDER',
    ])
    expect(launch?.env).toEqual({ SESH_FOLDER: folder })
  })

  it('starts WSL in the folder, always counting as busy since its commands cannot be seen', () => {
    expect(windows(everything).at(-1)?.launch('C:\\work')).toEqual({
      command: { file: 'C:\\Windows\\System32\\wsl.exe', args: ['--cd', 'C:\\work'] },
      busyUnknown: true,
    })
  })
})

describe('findShells elsewhere', () => {
  it('lists the existing shells of /etc/shells with $SHELL first, one per name', () => {
    const shells = findShells({
      env: { SHELL: '/usr/bin/zsh' },
      platform: 'linux',
      exists: (file) => file !== '/bin/gone',
      readText: () => '# shells\n/bin/sh\n/bin/bash\n/usr/bin/bash\n/bin/gone\n/bin/zsh\n',
    })
    expect(shells.map(({ id, name }) => [id, name])).toEqual([
      ['/usr/bin/zsh', 'zsh'],
      ['/bin/sh', 'sh'],
      ['/bin/bash', 'bash'],
    ])
  })
})

describe('choosing a shell', () => {
  it('opens the picked shell, else the chosen default, else PowerShell 7 or the first found', () => {
    const shells = windows(everything)
    expect(pickShell(shells, 'git-bash', 'cmd')?.id).toBe('cmd')
    expect(pickShell(shells, 'git-bash')?.id).toBe('git-bash')
    expect(pickShell(shells, '')?.id).toBe('pwsh')
    expect(pickShell(windows(everything.slice(2)), '')?.id).toBe('cmd')
  })

  it('falls back when the chosen shell is gone, and says which it was', () => {
    const shells = windows(everything.slice(0, 3))
    expect(pickShell(shells, 'git-bash')?.id).toBe('pwsh')
    expect(shellList(shells, 'git-bash')).toMatchObject({ defaultId: 'pwsh', missingChoice: 'Git Bash' })
    expect(shellList(shells, 'cmd')).toEqual({
      shells: [
        { id: 'pwsh', name: 'PowerShell 7' },
        { id: 'powershell', name: 'Windows PowerShell' },
        { id: 'cmd', name: 'Command Prompt' },
      ],
      defaultId: 'cmd',
      automaticId: 'pwsh',
    })
  })
})
