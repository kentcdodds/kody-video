import { credential, packageContext, packageStorage } from 'kody:runtime'
import { createApp } from './app'
import { createKodyStorage } from './kody-storage'

export default createApp({
  context: () => packageContext,
  storage: createKodyStorage(packageStorage),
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
})
