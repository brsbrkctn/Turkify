import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parseConfig, encodeConfig } from '../src/lib/config-helper.ts';
import { getManifest } from '../src/lib/manifest.ts';

const packageVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
assert.equal(getManifest().version, packageVersion);
if (existsSync('out/index.html')) {
  const html = readFileSync('out/index.html', 'utf8');
  assert.ok(html.replace(/<!--.*?-->/g, '').includes('v' + packageVersion), 'static release badge');
  assert.ok(html.includes('"softwareVersion":"' + packageVersion + '"'), 'static structured application version');
}

const options = {keepOriginalTitle:false, translateEpisodes:false, enrichTmdbMedia:false, enableCatalogs:false};
assert.deepEqual(parseConfig(encodeConfig(options)), options);
assert.deepEqual(parseConfig(encodeURIComponent(encodeConfig(options))), options);
assert.deepEqual(parseConfig('%ZZ'), {});
assert.deepEqual(parseConfig('x'.repeat(4097)), {});
assert.equal(parseConfig('keepOriginalTitle=false').keepOriginalTitle,false);
const config = JSON.parse(readFileSync('vercel.json','utf8'));
assert.equal(config.cleanUrls,true);
assert.equal(config.headers.length,2);
for(const source of ['/manifest.json','/:config/manifest.json']) {
  const rule=config.headers.find(x => x.source === source);
  assert.deepEqual(rule.headers,[{key:'Vercel-CDN-Cache-Control',value:'public, max-age=900, must-revalidate'}]);
  assert.ok(config.rewrites.find(x=>x.source===source).destination.startsWith('https://turkify-api.berkecetin.workers.dev/'));
}
assert.equal(config.rewrites.find(x => x.source === '/:config/configure').destination,'/configure');
if (existsSync('out')) assert.ok(existsSync('out/configure.html') || existsSync('out/configure/index.html'));
console.log('Configuration parser and static rewrite checks passed.');

// Model Vercel's documented cleanUrl translation against the real static artifact.
// This is a loopback smoke test; it is not a claim of a deployed Vercel preview.
if (existsSync('out')) {
  const {createServer} = await import('node:http');
  const {once} = await import('node:events');
  const rewrite = config.rewrites.find(x => x.source === '/:config/configure');
  const pageFile = existsSync('out/configure.html') ? 'out/configure.html' : 'out/configure/index.html';
  const server = createServer((req,res) => {
    let pathname = new URL(req.url,'http://127.0.0.1').pathname;
    if (/^\/[^/]+\/configure$/.test(pathname)) pathname = rewrite.destination;
    if (pathname === '/configure' && config.cleanUrls) {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
      res.end(readFileSync(pageFile));
    } else {res.writeHead(404);res.end();}
  });
  server.listen(0,'127.0.0.1'); await once(server,'listening');
  try {
    const origin = 'http://127.0.0.1:'+server.address().port;
    const configured = await fetch(origin+'/'+encodeConfig(options)+'/configure');
    const direct = await fetch(origin+'/configure');
    assert.equal(configured.status,200);
    assert.equal(direct.status,200);
    assert.equal(await configured.text(),await direct.text());
    console.log('Full configured URL serves identical static HTML under modeled Vercel clean URLs.');
  } finally {await new Promise(resolve=>server.close(resolve));}
}
