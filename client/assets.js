// The normal client uses ordinary server URLs. The downloadable solo
// build defines __EMBEDDED__ and holds one block per file in the document.
// Decode on first use so that opening the garage never loads three circuits.
export const embedded = typeof __EMBEDDED__ !== 'undefined' && __EMBEDDED__
const urls = embedded ? new Map() : null
export function asset(path) {
  if (!embedded || !path.startsWith('/')) return path
  const cached = urls.get(path)
  if (cached) return cached
  const block = document.getElementById('asset:' + path)
  if (!block) throw new Error('Missing game file ' + path)
  const bytes = Uint8Array.fromBase64
    ? Uint8Array.fromBase64(block.textContent)
    : Uint8Array.from(atob(block.textContent), ch => ch.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: block.dataset.mime }))
  urls.set(path, url)
  block.remove()
  return url
}
