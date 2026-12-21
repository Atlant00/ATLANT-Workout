'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const assert=require('node:assert/strict');
const esbuild=require('esbuild');
process.chdir(__dirname);
assert(+process.versions.node.split('.')[0]>=22,'Use Node 22+');
const packages=require('./package.json').dependencies;
for(const [name,version] of Object.entries(packages))assert.equal(require('./node_modules/'+name+'/package.json').version,version);
const allow=require('./release-files.json');
const read=p=>fs.readFileSync(p,'utf8');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const sdk=esbuild.buildSync({
  stdin:{contents:`import {createClient} from '@supabase/supabase-js'; window.supabase = {createClient};`,resolveDir:__dirname,sourcefile:'sdk-entry.js'},
  format:'iife',platform:'browser',target:'safari16',bundle:true,minify:true,write:false,
  legalComments:'inline',metafile:true,define:{'process.env.NODE_ENV':'"production"'}
});
const pack=sdk.outputFiles[0].text;
assert(pack.length>40000&&pack.includes('createClient'));
const fontRoot='node_modules/@fontsource-variable/inter';
const licenses=new Set([read('supabase-license.txt')]);
function license(dir){
  for(const f of fs.readdirSync(dir).filter(x=>/^(licen[cs]e|notice|ofl)(\.(txt|md))?$/i.test(x))){
    const text=read(path.join(dir,f)).trim();
    if(text)licenses.add(text);
  }
}
for(const key of Object.keys(sdk.metafile.inputs)){
  if(!key.includes('node_modules/'))continue;
  let dir=path.dirname(key);
  while(dir!=='.'&&dir!=='node_modules'&&!fs.existsSync(path.join(dir,'package.json')))dir=path.dirname(dir);
  if(dir!=='.'&&dir!=='node_modules')license(dir);
}
const policy=[
  "default-src 'none'","script-src 'self'","style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:","font-src 'self'","worker-src 'self'","manifest-src 'self'",
  "connect-src 'self' https://oxincivuxcponxqissca.supabase.co wss://oxincivuxcponxqissca.supabase.co",
  "base-uri 'none'","object-src 'none'","form-action 'none'"
].join('; ');
for(const name of ['Finance','Workout']){
  const workout=name==='Workout',source=workout?'..':'../.inputs/Finance';
  const dir=path.resolve('dist',name);
  fs.mkdirSync(dir,{recursive:true});
  const write=(file,value)=>fs.writeFileSync(path.join(dir,file),value);
  const copy=(file,base=source)=>fs.copyFileSync(path.join(base,file),path.join(dir,file));
  for(const file of ['manifest.webmanifest','atlas.webp','atlantic.jpg','intro.css'])copy(file);
  for(const file of ['shared.js','backup-worker.js','shared.css'])copy(file,'.');
  write('supabase.js',pack);
  write('app.js',read(name+'/app.js'));
  let index=read(path.join(source,'index.html'));
  if(workout){
    copy('workout-ui.js');
    index=index.replace('styles.css?atl=1.1','styles.css').replace('app.js?v=1.1','app.js?v=7');
  }
  const scripts=workout?['calendar.js','intro.js']:['intro.js'];
  index=index.replace(/<script>([\s\S]*?)<\/script>/gi,(_,code)=>{
    const filename=scripts.shift();
    assert(filename,'unexpected inline script');
    write(filename,code.trim().replaceAll('atlantic.jpg?v=9','atlantic.jpg')+'\n');
    return `<script src="./${filename}"></script>`;
  });
  assert(!scripts.length);
  index=index.replace('<html lang="ru">',`<html lang="ru" data-atlant="${name}">`)
    .replace('<meta charset="utf-8">',`<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><link rel="stylesheet" href="./shared.css">`)
    .replace(/(atlantic\.jpg|intro\.css|styles\.css)\?(?:v=9|atl=nav2)/g,'$1')
    .replace('<script src="app.js?v=7"></script>','<script src="./shared.js"></script>\n<script src="./app.js"></script>');
  if(workout){
    const range={latin:'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD','latin-ext':'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',cyrillic:'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116','cyrillic-ext':'U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F'};
    let fonts='';
    for(const [subset,unicode] of Object.entries(range)){
      const out=`inter-${subset}.woff2`;
      const font=fs.readFileSync(path.join(fontRoot,'files',`inter-${subset}-wght-normal.woff2`));
      assert.equal(font.subarray(0,4).toString(),'wOF2');write(out,font);
      fonts+=`@font-face{font-family:Inter;font-style:normal;font-weight:100 900;font-display:swap;src:url("./${out}") format("woff2");unicode-range:${unicode}}\n`;
    }
    license(fontRoot);
    let css=read(path.join(source,'styles.css')).replace(/^@import[^\n]*\n/,'');
    assert(!css.includes('fonts.googleapis.com'));write('styles.css',fonts+css);
  }else copy('icon.png');
  write('index.html',index);
  const notice='@supabase/supabase-js '+packages['@supabase/supabase-js']+(workout?'\nInter Variable '+packages['@fontsource-variable/inter']:'')+'\n\n'+[...licenses].join('\n\n');
  if(workout)assert(/open font license/i.test(notice),'Inter license missing');
  write('THIRD-PARTY-NOTICES.txt',notice);
  write('README.txt',read('readme-template.txt').replaceAll('{name}',name).replace('{specific}',read(name+'/notes.txt').trim()));
  const files=()=>fs.readdirSync(dir).sort();
  const digest=file=>hash(fs.readFileSync(path.join(dir,file)));
  const assets=files().filter(f=>!f.endsWith('.txt'));
  const version=hash(assets.map(f=>f+':'+digest(f)).join('\n')+read('sw-template.js')).slice(0,20);
  write('sw.js',`const APP=${JSON.stringify(name)}, VERSION=${JSON.stringify(version)}, FILES=${JSON.stringify(assets)};\n`+read('sw-template.js'));
  assert(index.includes(`data-atlant="${name}"`)&&index.includes('Content-Security-Policy')&&index.includes('src="./shared.js"')&&index.includes('src="./app.js"'));
  assert(!/<script(?! src="\.\/[\w.-]+\.js">)|\son\w+=["']/i.test(index),'unexpected script');
  for(const [,url] of index.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert(assets.includes(url.replace(/^\.\//,'')),'missing asset '+url);
  }
  const manifest=JSON.parse(read(path.join(dir,'manifest.webmanifest')));
  for(const item of manifest.icons)assert(assets.includes(item.src.replace(/^\.\//,'')));
  for(const file of files()){
    const target=path.join(dir,file);assert(fs.statSync(target).size>0);
    if(file.endsWith('.js'))new vm.Script(read(target),{filename:file});
    if(/\.(css|js|html)$/.test(file)&&file!=='supabase.js'){
      const t=read(target);
      assert(!/cdn\.jsdelivr\.net|fonts\.googleapis\.com|sb_secret_|service_role/.test(t),'unexpected dependency or secret in '+file);
      if(file.endsWith('.css'))for(const [,url] of t.matchAll(/url\(["']?([^)"']+)/g))assert(assets.includes(url.replace(/^\.\//,'')),'missing style asset '+url);
    }
  }
  assert(read(path.join(dir,'app.js')).includes("SDK='./supabase.js'"));
  write('SHA256SUMS.txt',files().filter(f=>f!=='SHA256SUMS.txt').map(f=>digest(f)+'  '+f+'\n').join(''));
  assert.deepEqual(files(),[...allow[name]].sort());
  for(const row of read(path.join(dir,'SHA256SUMS.txt')).trim().split('\n')){
    const [sum,file]=row.split('  ');assert.equal(digest(file),sum);
  }
  const bytes=files().reduce((s,f)=>s+fs.statSync(path.join(dir,f)).size,0);
  console.log(`[ATLANT] ${name}: ${files().length} files, ${bytes} bytes, manifest SHA256 ${digest('SHA256SUMS.txt')}`);
  console.log(`[ATLANT] ${files().join(' ')}`);
}
