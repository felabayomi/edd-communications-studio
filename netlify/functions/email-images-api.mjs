import { getStore } from '@netlify/blobs'
import { getUser } from '@netlify/identity'
import images from '../../server/email-images.js'
import targets from '../../server/image-target.js'

// Only the protected Studio accepts uploads. The public site serves read-only image URLs.
export default (req, context) => images.createApiHandler({
  getStore: () => getStore(targets.imageTarget().store),
  getPublicOrigin: () => targets.imageTarget().origin,
  getUser,
  isProduction: () => context?.deploy?.context === 'production',
})(req)

export const config = { path: '/api/email-images' }
