'use client'

import { useSyncExternalStore } from 'react'

type InstallPromptEvent = Event & { prompt: () => Promise<unknown> }

let deferred: InstallPromptEvent | null = null
const listeners = new Set<() => void>()
const set = (event: InstallPromptEvent | null) => {
  deferred = event
  listeners.forEach((notify) => notify())
}

// The browser fires this once, early, so listen as soon as the module loads. It does not fire
// when the app is already installed or the browser cannot install it.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    set(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => set(null))
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => void listeners.delete(notify)
}

/** A function that opens the browser's install dialog, or null when installing is not on offer. */
export function useInstallPrompt(): (() => void) | null {
  const event = useSyncExternalStore(subscribe, () => deferred, () => null)
  if (!event) return null
  return () => {
    set(null) // a prompt can only be used once
    void event.prompt()
  }
}
