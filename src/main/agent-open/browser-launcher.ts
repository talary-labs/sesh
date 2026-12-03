import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import type { CommandRuntime } from './command-files'

/** The C# compiler that ships with the .NET Framework in every Windows 10 and 11. */
export function findCsc(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const windir = env.SystemRoot ?? env.windir ?? 'C:\\Windows'
  const csc = path.join(windir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe')
  return existsSync(csc) ? csc : undefined
}

/**
 * The source of `sesh-open`'s Windows executable, which `BROWSER` names there. A batch file cannot be used: callers
 * that leave `&` unquoted would have cmd.exe run what follows it.
 */
export function launcherSource({ execPath, script }: CommandRuntime): string {
  const literal = (text: string): string => `@"${text.replaceAll('"', '""')}"`
  return `using System;
using System.Diagnostics;
using System.Text;

static class SeshOpen {
  static int Main(string[] args) {
    var line = new StringBuilder(Quote(${literal(script)}));
    foreach (var arg in args) line.Append(' ').Append(Quote(arg));
    var start = new ProcessStartInfo(${literal(execPath)}, line.ToString()) { UseShellExecute = false };
    start.EnvironmentVariables["ELECTRON_RUN_AS_NODE"] = "1";
    using (var child = Process.Start(start)) {
      child.WaitForExit();
      return child.ExitCode;
    }
  }

  // Quotes one argument so the C runtime's command line rules read it back unchanged.
  static string Quote(string arg) {
    if (arg.Length > 0 && arg.IndexOfAny(new[] { ' ', '\\t', '\\n', '\\v', '"' }) < 0) return arg;
    var quoted = new StringBuilder("\\"");
    var backslashes = 0;
    foreach (var c in arg) {
      if (c == '\\\\') { backslashes++; continue; }
      quoted.Append('\\\\', c == '"' ? backslashes * 2 + 1 : backslashes).Append(c);
      backslashes = 0;
    }
    return quoted.Append('\\\\', backslashes * 2).Append('"').ToString();
  }
}
`
}

/**
 * Where the executable built from `source` is kept, named `<name>-<hash>.exe` by its content so a changed source builds
 * a new one.
 */
export function launcherFile(dir: string, source: string, name = 'sesh-open'): string {
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16)
  return path.join(dir, `${name}-${hash}.exe`)
}

const run = promisify(execFile)

/** Compiles `source` into `file` with `csc`, then removes executables of the same name built from older sources. */
export async function buildLauncher(csc: string, source: string, file: string): Promise<void> {
  const name = path.basename(file).replace(/-[0-9a-f]+\.exe$/, '')
  const dir = path.dirname(file)
  mkdirSync(dir, { recursive: true })
  // Built under a name of its own and renamed, so a sesh never runs a half-written file.
  const work = `${file}.${process.pid}.${Date.now()}`
  writeFileSync(`${work}.cs`, source, 'utf8')
  try {
    await run(csc, ['/nologo', '/optimize', '/target:exe', `/out:${work}.exe`, `${work}.cs`], { windowsHide: true })
    renameSync(`${work}.exe`, file)
  } finally {
    rmSync(`${work}.cs`, { force: true })
    rmSync(`${work}.exe`, { force: true })
  }
  for (const entry of readdirSync(dir)) {
    const old = path.join(dir, entry)
    if (old === file || !(entry.startsWith(`${name}-`) && entry.endsWith('.exe'))) continue
    try {
      rmSync(old, { force: true })
    } catch {
      // An older one still running cannot be removed; it goes next time.
    }
  }
}
