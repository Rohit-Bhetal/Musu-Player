import { toast } from './toast'

/** The Web Share API opens the OS share sheet; without it (desktop Safari,
 * most non-Chromium desktop browsers), falling back to the clipboard still
 * gets the one thing sharing is really for — handing someone the text. */
export async function share(data: ShareData, copy: string, failure: string): Promise<void> {
  if (navigator.share) {
    try {
      await navigator.share(data)
      return
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return // user cancelled the sheet
    }
  }
  try {
    await navigator.clipboard.writeText(copy)
    toast('Copied to clipboard')
  } catch {
    toast(failure)
  }
}
