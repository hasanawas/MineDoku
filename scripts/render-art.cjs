// Renders every 3D item picture (src/three/art.js) to src/assets/art/<id>.webp,
// so the game can show them straight away instead of drawing them on the phone.
// Run after changing a model in src/three/models.js: npm start, then
//   node scripts/render-art.cjs   (needs Playwright, which is not a game dependency)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const port = process.env.PORT || 5173;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.goto(`http://localhost:${port}/index.html`);
  const art = await p.evaluate(async () => {
    const { BUILDERS } = await import('/src/three/models.js');
    const { renderArt } = await import('/src/three/art.js');
    return renderArt(Object.keys(BUILDERS));
  });
  const dir = path.join(__dirname, '..', 'src', 'assets', 'art');
  fs.mkdirSync(dir, { recursive: true });
  for (const [id, url] of Object.entries(art)) {
    const [head, data] = url.split(',');
    const ext = head.includes('webp') ? 'webp' : 'png';
    fs.writeFileSync(path.join(dir, `${id}.${ext}`), Buffer.from(data, 'base64'));
  }
  console.log(Object.keys(art).join(' '));
  await b.close();
})();
