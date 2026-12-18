import { createRequire } from 'node:module'
import type * as Koffi from 'koffi'

/** A window handle. Handles never leave the main process. */
export type Hwnd = bigint

/** A rectangle in screen pixels, as Windows reports it. */
export interface PixelRect {
  left: number
  top: number
  right: number
  bottom: number
}

/** The part of WINDOWPLACEMENT sesh reads and writes. */
export interface WindowPlacement {
  flags: number
  showCmd: number
  /** In workspace coordinates, which match screen pixels unless a task bar sits at the top or left. */
  normal: PixelRect
}

/** Called for each window event a hook receives. */
export type WinEventListener = (event: number, hwnd: Hwnd, idObject: number, idChild: number) => void

export const SW_SHOWNOACTIVATE = 4
export const SW_MINIMIZE = 6
export const SW_SHOWMINNOACTIVE = 7
export const SW_RESTORE = 9

export const SWP_NOSIZE = 0x1
export const SWP_NOMOVE = 0x2
export const SWP_NOZORDER = 0x4
export const SWP_NOACTIVATE = 0x10

export const WM_CLOSE = 0x10

export const HWND_TOP = 0n
const GWLP_HWNDPARENT = -8
const GW_HWNDPREV = 3

export const EVENT_SYSTEM_MINIMIZEEND = 0x17
export const EVENT_OBJECT_DESTROY = 0x8001
export const EVENT_OBJECT_LOCATIONCHANGE = 0x800b
export const EVENT_OBJECT_NAMECHANGE = 0x800c
export const OBJID_WINDOW = 0
const WINEVENT_OUTOFCONTEXT = 0

const PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
const TEXT_BUFFER_LENGTH = 512
const PATH_BUFFER_LENGTH = 1024

/** The Windows functions sesh calls, typed for TypeScript. */
export interface Win32 {
  /** Every top-level window, top of the stacking order first. */
  topLevelWindows(): Hwnd[]
  processId(hwnd: Hwnd): number
  className(hwnd: Hwnd): string
  windowText(hwnd: Hwnd): string
  /** The full path of the process's program, or '' when it cannot be read. */
  processImage(pid: number): string
  isWindow(hwnd: Hwnd): boolean
  isVisible(hwnd: Hwnd): boolean
  isIconic(hwnd: Hwnd): boolean
  foregroundWindow(): Hwnd
  showWindow(hwnd: Hwnd, cmd: number): boolean
  setWindowPos(hwnd: Hwnd, after: Hwnd, x: number, y: number, cx: number, cy: number, flags: number): boolean
  setForegroundWindow(hwnd: Hwnd): boolean
  /** Queues a message for the window without waiting for it to be handled. */
  postMessage(hwnd: Hwnd, message: number, wParam: bigint, lParam: bigint): boolean
  allowSetForegroundWindow(pid: number): boolean
  windowRect(hwnd: Hwnd): PixelRect | undefined
  getPlacement(hwnd: Hwnd): WindowPlacement | undefined
  setPlacement(hwnd: Hwnd, placement: WindowPlacement): boolean
  dpiForWindow(hwnd: Hwnd): number
  setOwner(hwnd: Hwnd, owner: Hwnd): void
  /** The window just above this one in the stacking order, or 0n at the top. */
  windowAbove(hwnd: Hwnd): Hwnd
  /** Hooks the events from `min` to `max` of one process, delivered on this thread. Returns the hook. */
  setWinEventHook(min: number, max: number, pid: number, listener: WinEventListener): Hwnd
  unhookWinEvent(hook: Hwnd): boolean
}

let loaded: Win32 | undefined

/** Loads user32.dll and kernel32.dll on first use. Windows only. */
export function win32(): Win32 {
  loaded ??= load()
  return loaded
}

function load(): Win32 {
  const koffi = createRequire(__filename)('koffi') as typeof Koffi
  const user32 = koffi.load('user32.dll')
  const kernel32 = koffi.load('kernel32.dll')

  koffi.pointer('HWND', koffi.opaque())
  koffi.pointer('HANDLE', koffi.opaque())
  koffi.struct('RECT', { left: 'long', top: 'long', right: 'long', bottom: 'long' })
  koffi.struct('POINT', { x: 'long', y: 'long' })
  koffi.struct('WINDOWPLACEMENT', {
    length: 'uint32_t',
    flags: 'uint32_t',
    showCmd: 'uint32_t',
    ptMinPosition: 'POINT',
    ptMaxPosition: 'POINT',
    rcNormalPosition: 'RECT',
  })
  koffi.proto('bool __stdcall EnumWindowsProc(HWND hwnd, intptr_t lParam)')
  const winEventProc = koffi.proto(
    'void __stdcall WinEventProc(HANDLE hook, uint32_t event, HWND hwnd, long idObject, long idChild, uint32_t thread, uint32_t time)',
  )

  const EnumWindows = user32.func('bool __stdcall EnumWindows(EnumWindowsProc *cb, intptr_t lParam)')
  const GetWindowThreadProcessId = user32.func(
    'uint32_t __stdcall GetWindowThreadProcessId(HWND hwnd, _Out_ uint32_t *pid)',
  )
  const GetClassNameW = user32.func('int __stdcall GetClassNameW(HWND hwnd, uint16_t *buf, int max)')
  const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(HWND hwnd, uint16_t *buf, int max)')
  const IsWindow = user32.func('bool __stdcall IsWindow(HWND hwnd)')
  const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(HWND hwnd)')
  const IsIconic = user32.func('bool __stdcall IsIconic(HWND hwnd)')
  const GetForegroundWindow = user32.func('HWND __stdcall GetForegroundWindow()')
  const ShowWindow = user32.func('bool __stdcall ShowWindow(HWND hwnd, int cmd)')
  const SetWindowPos = user32.func(
    'bool __stdcall SetWindowPos(HWND hwnd, HWND after, int x, int y, int cx, int cy, uint32_t flags)',
  )
  const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(HWND hwnd)')
  const PostMessageW = user32.func(
    'bool __stdcall PostMessageW(HWND hwnd, uint32_t msg, uintptr_t wParam, intptr_t lParam)',
  )
  const AllowSetForegroundWindow = user32.func('bool __stdcall AllowSetForegroundWindow(uint32_t pid)')
  const GetWindowRect = user32.func('bool __stdcall GetWindowRect(HWND hwnd, _Out_ RECT *rect)')
  const GetWindowPlacement = user32.func(
    'bool __stdcall GetWindowPlacement(HWND hwnd, _Inout_ WINDOWPLACEMENT *placement)',
  )
  const SetWindowPlacement = user32.func(
    'bool __stdcall SetWindowPlacement(HWND hwnd, const WINDOWPLACEMENT *placement)',
  )
  const GetWindow = user32.func('HWND __stdcall GetWindow(HWND hwnd, uint32_t cmd)')
  const GetDpiForWindow = user32.func('uint32_t __stdcall GetDpiForWindow(HWND hwnd)')
  const SetWindowLongPtrW = user32.func('intptr_t __stdcall SetWindowLongPtrW(HWND hwnd, int index, intptr_t value)')
  const SetWinEventHook = user32.func(
    'HANDLE __stdcall SetWinEventHook(uint32_t min, uint32_t max, HANDLE module, WinEventProc *proc, uint32_t pid, uint32_t thread, uint32_t flags)',
  )
  const UnhookWinEvent = user32.func('bool __stdcall UnhookWinEvent(HANDLE hook)')
  const OpenProcess = kernel32.func('HANDLE __stdcall OpenProcess(uint32_t access, bool inherit, uint32_t pid)')
  const QueryFullProcessImageNameW = kernel32.func(
    'bool __stdcall QueryFullProcessImageNameW(HANDLE h, uint32_t flags, uint16_t *buf, _Inout_ uint32_t *size)',
  )
  const CloseHandle = kernel32.func('bool __stdcall CloseHandle(HANDLE h)')

  const wide = (read: (hwnd: Hwnd, buf: Uint16Array, max: number) => number, hwnd: Hwnd): string => {
    const buf = new Uint16Array(TEXT_BUFFER_LENGTH)
    const length = read(hwnd, buf, buf.length)
    return String.fromCharCode(...buf.subarray(0, length))
  }

  // One registered callback for every hook, kept for the life of the app; each hook's events go to its listener.
  const hookListeners = new Map<Hwnd, WinEventListener>()
  let winEventCallback: bigint | undefined
  const onWinEvent = (hook: Hwnd, event: number, hwnd: Hwnd, idObject: number, idChild: number): void => {
    hookListeners.get(hook)?.(event, hwnd, idObject, idChild)
  }

  return {
    topLevelWindows: () => {
      const found: Hwnd[] = []
      EnumWindows((hwnd: Hwnd) => {
        found.push(hwnd)
        return true
      }, 0)
      return found
    },
    processId: (hwnd) => {
      const pid = [0]
      GetWindowThreadProcessId(hwnd, pid)
      return pid[0] ?? 0
    },
    className: (hwnd) => wide(GetClassNameW, hwnd),
    windowText: (hwnd) => wide(GetWindowTextW, hwnd),
    processImage: (pid) => {
      const handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid) as Hwnd | null
      if (!handle) return ''
      try {
        const buf = new Uint16Array(PATH_BUFFER_LENGTH)
        const size = [buf.length]
        if (!QueryFullProcessImageNameW(handle, 0, buf, size)) return ''
        return String.fromCharCode(...buf.subarray(0, size[0]))
      } finally {
        CloseHandle(handle)
      }
    },
    isWindow: (hwnd) => IsWindow(hwnd) as boolean,
    isVisible: (hwnd) => IsWindowVisible(hwnd) as boolean,
    isIconic: (hwnd) => IsIconic(hwnd) as boolean,
    foregroundWindow: () => (GetForegroundWindow() as Hwnd | null) ?? 0n,
    showWindow: (hwnd, cmd) => ShowWindow(hwnd, cmd) as boolean,
    setWindowPos: (hwnd, after, x, y, cx, cy, flags) => SetWindowPos(hwnd, after, x, y, cx, cy, flags) as boolean,
    setForegroundWindow: (hwnd) => SetForegroundWindow(hwnd) as boolean,
    postMessage: (hwnd, message, wParam, lParam) => PostMessageW(hwnd, message, wParam, lParam) as boolean,
    allowSetForegroundWindow: (pid) => AllowSetForegroundWindow(pid) as boolean,
    windowRect: (hwnd) => {
      const rect: PixelRect = { left: 0, top: 0, right: 0, bottom: 0 }
      return GetWindowRect(hwnd, rect) ? rect : undefined
    },
    getPlacement: (hwnd) => {
      const placement = {
        length: koffi.sizeof('WINDOWPLACEMENT'),
        flags: 0,
        showCmd: 0,
        ptMinPosition: { x: 0, y: 0 },
        ptMaxPosition: { x: 0, y: 0 },
        rcNormalPosition: { left: 0, top: 0, right: 0, bottom: 0 },
      }
      if (!GetWindowPlacement(hwnd, placement)) return undefined
      return { flags: placement.flags, showCmd: placement.showCmd, normal: placement.rcNormalPosition }
    },
    setPlacement: (hwnd, { flags, showCmd, normal }) =>
      SetWindowPlacement(hwnd, {
        length: koffi.sizeof('WINDOWPLACEMENT'),
        flags,
        showCmd,
        ptMinPosition: { x: -1, y: -1 },
        ptMaxPosition: { x: -1, y: -1 },
        rcNormalPosition: normal,
      }) as boolean,
    dpiForWindow: (hwnd) => GetDpiForWindow(hwnd) as number,
    setOwner: (hwnd, owner) => {
      SetWindowLongPtrW(hwnd, GWLP_HWNDPARENT, owner)
    },
    windowAbove: (hwnd) => (GetWindow(hwnd, GW_HWNDPREV) as Hwnd | null) ?? 0n,
    setWinEventHook: (min, max, pid, listener) => {
      winEventCallback ??= koffi.register(onWinEvent, koffi.pointer(winEventProc))
      const hook = SetWinEventHook(min, max, null, winEventCallback, pid, 0, WINEVENT_OUTOFCONTEXT) as Hwnd | null
      if (!hook) return 0n
      hookListeners.set(hook, listener)
      return hook
    },
    unhookWinEvent: (hook) => {
      hookListeners.delete(hook)
      return UnhookWinEvent(hook) as boolean
    },
  }
}
