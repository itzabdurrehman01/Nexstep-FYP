// Vercel serverless entry for the NexStep backend.
// `npm run build` bundles server.ts into dist/server.cjs; Vercel runs that
// Express app for every request (vercel.json sends all paths here).
// backend/package.json is "type": "module", so this file is an ES module.
import bundle from '../dist/server.cjs';

export default bundle.default || bundle;
