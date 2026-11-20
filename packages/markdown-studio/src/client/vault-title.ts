import { useLayoutEffect, useSyncExternalStore } from 'react'

// Harness renders the tab body and its label in separate React trees.
const labels = new Map<string, string>()
const changes = new EventTarget()

export function usePublishVaultTitle(tabId: string, path: string, folder: boolean) {
  useLayoutEffect(() => {
    const name = path.split('/').at(-1) || 'Obsidian'
    labels.set(tabId, folder ? name : name.replace(/\.md$/i, '') || name)
    changes.dispatchEvent(new Event(tabId))
    return () => {
      labels.delete(tabId)
      changes.dispatchEvent(new Event(tabId))
    }
  }, [tabId, path, folder])
}

export function useVaultTitle(tabId: string) {
  return useSyncExternalStore(listener => {
    changes.addEventListener(tabId, listener)
    return () => changes.removeEventListener(tabId, listener)
  }, () => labels.get(tabId))
}
