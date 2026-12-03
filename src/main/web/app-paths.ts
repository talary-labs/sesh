import { createRequire } from 'node:module'
import type * as Koffi from 'koffi'

// The predefined keys are 32-bit values sign-extended to pointer width.
const HKEY_CURRENT_USER = 0x80000001 | 0
const HKEY_LOCAL_MACHINE = 0x80000002 | 0
const RRF_RT_REG_SZ = 0x2
const RRF_SUBKEY_WOW6464KEY = 0x10000
const RRF_SUBKEY_WOW6432KEY = 0x20000
const ERROR_SUCCESS = 0
const VALUE_BUFFER_LENGTH = 1024

type RegGetValue = (
  hkey: number,
  subKey: string,
  value: string | null,
  flags: number,
  type: null,
  data: Uint16Array,
  size: number[],
) => number

let regGetValue: RegGetValue | undefined

/**
 * Where Windows' App Paths list says a program such as `chrome.exe` is: for the user first, then for the machine in its
 * 64-bit and 32-bit views. Undefined when it is listed nowhere. Windows only.
 */
export function appPath(exe: string): string | undefined {
  try {
    regGetValue ??= load()
  } catch {
    return undefined
  }
  const subKey = `SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`
  const places: [number, number][] = [
    [HKEY_CURRENT_USER, 0],
    [HKEY_LOCAL_MACHINE, RRF_SUBKEY_WOW6464KEY],
    [HKEY_LOCAL_MACHINE, RRF_SUBKEY_WOW6432KEY],
  ]
  for (const [hkey, view] of places) {
    const data = new Uint16Array(VALUE_BUFFER_LENGTH)
    const size = [data.byteLength]
    if (regGetValue(hkey, subKey, null, RRF_RT_REG_SZ | view, null, data, size) !== ERROR_SUCCESS) continue
    const value = String.fromCharCode(...data.subarray(0, Math.max(0, (size[0] ?? 0) / 2 - 1)))
    const program = value.trim().replace(/^"(.*)"$/, '$1')
    if (program) return program
  }
  return undefined
}

function load(): RegGetValue {
  const koffi = createRequire(__filename)('koffi') as typeof Koffi
  const advapi32 = koffi.load('advapi32.dll')
  return advapi32.func(
    'int32_t __stdcall RegGetValueW(intptr_t hkey, str16 subKey, str16 value, uint32_t flags, uint32_t *type, uint16_t *data, _Inout_ uint32_t *size)',
  ) as RegGetValue
}
