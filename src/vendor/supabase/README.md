# supabase-js (vendored)

`supabase.esm.js` is `@supabase/supabase-js` 2.120.0 (MIT) bundled into one ES module
with esbuild, so the game still needs no build step:

```sh
npm i @supabase/supabase-js esbuild
echo 'export { createClient } from "@supabase/supabase-js";' > entry.js
npx esbuild entry.js --bundle --format=esm --minify --target=es2020 --platform=browser --legal-comments=eof --outfile=supabase.esm.js
```

It is only loaded once accounts are switched on in `src/services/config.js`.
