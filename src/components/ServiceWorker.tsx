'use client'

import { useEffect } from 'react'
import '@/lib/install' // start listening for the install prompt on first load

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // the app works without it
    })
  }, [])
  return null
}
