import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { buildLauncher, findCsc, launcherFile } from '../../agent-open/browser-launcher'
import { shellQuote, type CommandRuntime } from '../../agent-open/command-files'
import { HOST_NAME } from './protocol'
import { errorMessage } from '../../../shared/errors'

/** Where each browser looks for the current user's native messaging hosts. */
export const REGISTRY_KEYS = [
  `HKCU\\Software\\Microsoft\\Edge\\NativeMessagingHosts\\${HOST_NAME}`,
  `HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\${HOST_NAME}`,
] as const

/** The extension's id, as the browsers make it from the public key in its manifest. */
export function extensionIdOf(publicKey: string): string {
  const digest = createHash('sha256').update(Buffer.from(publicKey, 'base64')).digest('hex').slice(0, 32)
  return digest.replace(/[0-9a-f]/g, (digit) => String.fromCharCode('a'.charCodeAt(0) + parseInt(digit, 16)))
}

/** The extension's id, read from the manifest in its folder. */
export function extensionIdIn(extensionDir: string): string {
  const manifest = JSON.parse(readFileSync(path.join(extensionDir, 'manifest.json'), 'utf8')) as { key?: unknown }
  if (typeof manifest.key !== 'string') throw new Error('the extension has no key')
  return extensionIdOf(manifest.key)
}

/**
 * The source of the native host: it waits for sesh's pipe, keeping only the browser's first message (the extension's
 * hello) meanwhile, then copies messages both ways between the browser and sesh until either side closes. `pipe` is the
 * pipe's full name.
 */
export function hostSource(pipe: string): string {
  const name = pipe.replace(/^\\\\\.\\pipe\\/, '')
  return `using System;
using System.IO;
using System.IO.Pipes;
using System.Threading;

static class SeshTabsHost {
  static readonly object Gate = new object();
  static byte[] Hello;
  static Stream Sesh;

  static int Main() {
    var fromBrowser = new Thread(ReadBrowser) { IsBackground = true };
    fromBrowser.Start();
    NamedPipeClientStream pipe;
    // Asynchronous, so writing to sesh is not held up by the read waiting on sesh.
    while (true) {
      pipe = new NamedPipeClientStream(".", @"${name.replaceAll('"', '""')}", PipeDirection.InOut, PipeOptions.Asynchronous);
      try { pipe.Connect(0); break; }
      catch (TimeoutException) { pipe.Dispose(); Thread.Sleep(1000); }
      catch (IOException) { pipe.Dispose(); Thread.Sleep(1000); }
    }
    lock (Gate) {
      if (Hello != null) pipe.Write(Hello, 0, Hello.Length);
      Sesh = pipe;
    }
    var toBrowser = Console.OpenStandardOutput();
    var buffer = new byte[65536];
    try {
      int read;
      while ((read = pipe.Read(buffer, 0, buffer.Length)) > 0) {
        toBrowser.Write(buffer, 0, read);
        toBrowser.Flush();
      }
    } catch (IOException) {}
    return 0;
  }

  // Until sesh is reached only the hello is kept: sesh asks for the tabs once it is. The browser closing its end, or
  // sending a message too long to be real, ends the host.
  static void ReadBrowser() {
    var input = Console.OpenStandardInput();
    try {
      byte[] message;
      while ((message = ReadMessage(input)) != null) {
        lock (Gate) {
          if (Sesh != null) Sesh.Write(message, 0, message.Length);
          else if (Hello == null) Hello = message;
        }
      }
    } catch (IOException) {}
    Environment.Exit(0);
  }

  // One native messaging frame, its 4-byte length included; null at the end of the stream.
  static byte[] ReadMessage(Stream input) {
    var length = ReadExactly(input, 4);
    if (length == null) return null;
    var size = BitConverter.ToInt32(length, 0);
    if (size < 0 || size > 8 * 1024 * 1024) return null;
    var body = ReadExactly(input, size);
    if (body == null) return null;
    var message = new byte[4 + size];
    Buffer.BlockCopy(length, 0, message, 0, 4);
    Buffer.BlockCopy(body, 0, message, 4, size);
    return message;
  }

  static byte[] ReadExactly(Stream input, int count) {
    var bytes = new byte[count];
    var done = 0;
    while (done < count) {
      var read = input.Read(bytes, done, count - done);
      if (read <= 0) return null;
      done += read;
    }
    return bytes;
  }
}
`
}

/** The browsers' description of the native host: the program to start and the one extension allowed to start it. */
export function hostManifest(program: string, extensionId: string): string {
  return JSON.stringify(
    {
      name: HOST_NAME,
      description: 'Connects sesh tabs, sesh’s browser extension, to sesh.',
      path: program,
      type: 'stdio',
      allowed_origins: [`chrome-extension://${extensionId}/`],
    },
    null,
    2,
  )
}

/** Why the extension cannot reach sesh on this computer, or undefined when it can. */
export type HostProblem = string | undefined

export interface RegisterOptions {
  /** sesh's data folder; the host and its description are kept in its `browser-extension` folder. */
  userData: string
  extensionDir: string
  pipe: string
  /** sesh's executable and the relay script it runs in Node mode, which is the host outside Windows. */
  runtime: CommandRuntime
  platform?: NodeJS.Platform
  env?: NodeJS.ProcessEnv
  /** The user's home folder; the system's when not given. */
  home?: string
  /** Runs a program and resolves to its output; rejects when it fails. */
  run?: (file: string, args: string[]) => Promise<string>
}

const execFileAsync = promisify(execFile)

async function runProgram(file: string, args: string[]): Promise<string> {
  const { stdout } = await execFileAsync(file, args, { windowsHide: true })
  return stdout
}

/** Sets up the native host for the current user on Windows or Linux; resolves to why it could not. */
export function registerNativeHost(options: RegisterOptions): Promise<HostProblem> {
  return (options.platform ?? process.platform) === 'win32'
    ? registerWindowsHost(options)
    : Promise.resolve(registerLinuxHost(options))
}

/**
 * Builds the native host when this sesh has not yet, writes its description, and registers it for Edge and Chrome for
 * the current user, changing the registry only where it names something else. Resolves to why it could not.
 */
async function registerWindowsHost(options: RegisterOptions): Promise<HostProblem> {
  const run = options.run ?? runProgram
  const env = options.env
  const dir = path.join(options.userData, 'browser-extension')
  const source = hostSource(options.pipe)
  const program = launcherFile(dir, source, 'sesh-tabs-host')
  try {
    if (!existsSync(program)) {
      const csc = findCsc(env)
      if (!csc) return 'the C# compiler that ships with Windows was not found, so its helper cannot be built'
      await buildLauncher(csc, source, program)
    }
    mkdirSync(dir, { recursive: true })
    const manifestFile = path.join(dir, `${HOST_NAME}.json`)
    writeFileSync(manifestFile, hostManifest(program, extensionIdIn(options.extensionDir)))
    for (const key of REGISTRY_KEYS) {
      const current = await run('reg.exe', ['query', key, '/ve']).catch(() => '')
      if (registeredValue(current) === manifestFile) continue
      await run('reg.exe', ['add', key, '/ve', '/t', 'REG_SZ', '/d', manifestFile, '/f'])
    }
    return undefined
  } catch (error) {
    return `its helper could not be set up (${errorMessage(error)})`
  }
}

/** The default value `reg query <key> /ve` printed, or undefined when it printed none. */
export function registeredValue(output: string): string | undefined {
  const line = output.split(/\r?\n/).find((text) => /\sREG_SZ\s/.test(text))
  return line?.replace(/^.*?\sREG_SZ\s+/, '').trim()
}

/** The per-user settings folders of the browsers on Linux, below the user's config folder. */
const LINUX_BROWSERS = ['google-chrome', 'chromium', 'microsoft-edge'] as const
/** Their beta and dev builds, set up only where they have been run. */
const LINUX_PREVIEW_BROWSERS = [
  'google-chrome-beta',
  'google-chrome-unstable',
  'microsoft-edge-beta',
  'microsoft-edge-dev',
] as const

/** The shell script the browsers start as the native host on Linux: the relay, run by sesh's executable. */
export function linuxHostScript({ execPath, script }: CommandRuntime, socket: string): string {
  return `#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec ${shellQuote(execPath)} ${shellQuote(script)} ${shellQuote(socket)}\n`
}

/**
 * Writes the host script into sesh's data folder and its description into each browser's NativeMessagingHosts folder
 * for the current user, changing only files whose text differs. Returns why it could not.
 */
export function registerLinuxHost(options: RegisterOptions): HostProblem {
  try {
    const env = options.env ?? process.env
    const dir = path.join(options.userData, 'browser-extension')
    mkdirSync(dir, { recursive: true })
    // A copy outside sesh's install, which an AppImage mounts afresh, under a new path, on every start.
    const script = path.join(dir, 'tabs-host.js')
    writeIfChanged(script, readFileSync(options.runtime.script, 'utf8'))
    const program = path.join(dir, 'sesh-tabs-host')
    writeIfChanged(program, linuxHostScript({ execPath: executableOf(options.runtime, env), script }, options.pipe))
    chmodSync(program, 0o755)
    const manifest = hostManifest(program, extensionIdIn(options.extensionDir))
    const config = configHome(env, options.home ?? homedir())
    const browsers = [
      ...LINUX_BROWSERS,
      ...LINUX_PREVIEW_BROWSERS.filter((browser) => existsSync(path.join(config, browser))),
    ]
    for (const browser of browsers) {
      const hosts = path.join(config, browser, 'NativeMessagingHosts')
      mkdirSync(hosts, { recursive: true })
      writeIfChanged(path.join(hosts, `${HOST_NAME}.json`), manifest)
    }
    return undefined
  } catch (error) {
    return `its helper could not be set up (${errorMessage(error)})`
  }
}

/** sesh's executable for the host to run: the AppImage itself when sesh runs from one, as its mount goes with sesh. */
export function executableOf(runtime: CommandRuntime, env: NodeJS.ProcessEnv): string {
  return lastingExecutable(runtime.execPath, env)
}

/** The executable that starts sesh after this process ends: the AppImage when sesh runs from one, else `execPath`. */
export function lastingExecutable(execPath: string, env: NodeJS.ProcessEnv): string {
  const appImage = env.APPIMAGE
  return appImage && path.isAbsolute(appImage) ? appImage : execPath
}

/** The user's config folder: `XDG_CONFIG_HOME` when it is an absolute path, else `~/.config`. */
export function configHome(env: NodeJS.ProcessEnv, home: string): string {
  const named = env.XDG_CONFIG_HOME
  return named && path.isAbsolute(named) ? named : path.join(home, '.config')
}

function writeIfChanged(file: string, text: string): void {
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return
  writeFileSync(file, text)
}
