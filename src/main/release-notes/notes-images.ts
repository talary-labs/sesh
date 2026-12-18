import { NOTES_IMAGE_SCHEME } from '../../shared/release-notes'
import { PICTURE_HEADERS } from '../markdown/markdown-images'

/**
 * Answers the What's new dialog's request for a picture of a page, found through `picture`; 404 for anything that is
 * not one of the notes' own PNG pictures.
 */
export async function answerNotePicture(
  url: string,
  picture: (version: string, source: string) => Promise<Buffer | undefined>,
): Promise<Response> {
  const notShown = new Response(null, { status: 404, headers: PICTURE_HEADERS })
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return notShown
  }
  if (parsed.protocol !== `${NOTES_IMAGE_SCHEME}:`) return notShown
  const version = parsed.searchParams.get('v')
  const source = parsed.searchParams.get('src')
  if (!version || !source) return notShown
  const bytes = await picture(version, source)
  if (!bytes) return notShown
  return new Response(new Uint8Array(bytes), { headers: { ...PICTURE_HEADERS, 'content-type': 'image/png' } })
}
