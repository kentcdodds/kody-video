import { packageContext, packageStorage } from 'kody:runtime'
import { PRODUCTION_PAYMENT_LINK_ID } from '../../src/lib/purchase-session'
import { createApp } from '../../src/server/app'
import { createKodyStorage } from '../../src/server/kody-storage'

export default createApp({
  context: () => packageContext,
  storage: createKodyStorage(packageStorage),
  async openStripeFetch() {
    return async (url) => /^cs_test_[a-zA-Z0-9]+$/.test(new URL(url).pathname.split('/').at(-1) ?? '')
      ? Response.json({
          status: 'complete',
          payment_status: 'paid',
          payment_link: PRODUCTION_PAYMENT_LINK_ID,
        })
      : new Response(null, { status: 404 })
  },
})
