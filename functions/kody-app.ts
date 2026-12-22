import { credential, packageContext, packageStorage } from 'kody:runtime'
import { createKodyApp } from './lib/kody-app-handler'
import { createKodyStorage } from './lib/kody-storage'

export default createKodyApp({
  context: () => packageContext,
  storage: () => createKodyStorage(() => packageStorage()),
  async openStripeFetch() {
    try {
      const stripe = await credential('stripe')
      return stripe.fetch?.bind(stripe) ?? null
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'credential_unbound') {
        return null
      }
      throw error
    }
  },
  fetchAsset: (url, init) => fetch(url, init),
})
