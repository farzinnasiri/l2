// Vercel function that server-renders the Expo web app's pages. Static files
// in dist/web/client are served before vercel.json's rewrite reaches here.
const path = require('node:path');
const { createRequestHandler } = require('expo-server/adapter/vercel');

module.exports = createRequestHandler({
  build: path.join(__dirname, '../dist/web/server'),
});
