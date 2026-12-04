import { getStore } from '@netlify/blobs'
import images from '../../server/email-images.js'

// No upload, delete, listing, user data, or Studio API is exposed on this public site.
const handler = images.createFileHandler({
  getStore: () => getStore({ name: 'email-images', consistency: 'strong' }),
})
export default (req) => handler(req)
export const config = { path: '/email-images/*' }
