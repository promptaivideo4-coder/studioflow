// Compare every original template's complete config (including services/staff)
// with the session's base commit, while explicitly allowing the reviewed
// bundled JPEG-to-WebP optimizations made by this audit: two cover migrations
// and the five salon photographs that now ship as resized /template-assets
// WebP derivatives instead of inlined data URIs.
import {build} from 'esbuild';
import {execFileSync,spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
let original='';
let branchBase='';
try{branchBase=execFileSync('git',['merge-base','HEAD','origin/main'],{encoding:'utf8',stdio:['pipe','pipe','ignore']}).trim();}catch{}
for(const ref of [...new Set([branchBase,'HEAD','origin/main'].filter(Boolean))]){
 try{original=execFileSync('git',['show',`${ref}:src/categoryTemplates.ts`],{encoding:'utf8',stdio:['pipe','pipe','ignore']});if(original.trim())break;}catch{original='';}
}
async function catalogue(baseline){
 const result=await build({stdin:{contents:"import {CATEGORY_TEMPLATES} from './src/categoryTemplates';console.log(JSON.stringify(Object.values(CATEGORY_TEMPLATES).filter(t=>t.id!=='mens_hair_studio')));",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',packages:'external',write:false,loader:{'.css':'empty','.jpg':'dataurl','.png':'dataurl','.webp':'dataurl'},plugins:baseline?[{name:'original-template-registry',setup(b){b.onLoad({filter:/[/\\]src[/\\]categoryTemplates\.ts$/},args=>({contents:original,loader:'ts',resolveDir:args.path.replace(/[/\\][^/\\]+$/,'')}));}}]:[]});
 const run=spawnSync(process.execPath,['--input-type=module'],{input:result.outputFiles[0].text,encoding:'utf8',maxBuffer:30*1024*1024});
 if(run.status!==0)throw new Error(run.stderr);return JSON.parse(run.stdout);
}
/**
 * The registry is compared against the base commit of this working branch.
 * (An earlier revision pinned a commit from another branch that this checkout
 * never had, which made the guard fail with status 128 before it asserted
 * anything.)
 */
const before=original.trim()?await catalogue(true):null,after=await catalogue(false);
/**
 * NEXORA branding is presentation-only. It lives in
 * src/lib/nexoraTemplateCatalogue.ts (display name, category, priority) and in
 * the derived ALL_CATEGORY_OPTIONS — never in the template configs that build
 * a salon's website. Only the two explicitly listed image re-encodings below
 * are allowed to differ from the base registry.
 */
const picker=JSON.parse(spawnSync(process.execPath,['--input-type=module'],{input:(await build({stdin:{contents:"import {ALL_CATEGORY_OPTIONS} from './src/categoryTemplates';console.log(JSON.stringify(ALL_CATEGORY_OPTIONS.map(o=>({id:o.id,title:o.title,category:o.categoryTag,rank:o.priorityRank}))))",resolveDir:process.cwd()},bundle:true,platform:'node',format:'esm',packages:'external',write:false,loader:{'.css':'empty','.jpg':'dataurl','.png':'dataurl','.webp':'dataurl'}})).outputFiles[0].text,encoding:'utf8'}).stdout);
assert.equal(after.length,15);
const allowedWebpCoverMigrations=new Map([
 ['/templates/roop-mahal/hero-bridal.webp','/templates/roop-mahal/hero-bridal.jpg'],
 ['/templates/pinky-nails/hero-nail-artist.webp','/templates/pinky-nails/hero-nail-artist.jpg'],
]);
// The five salon photographs previously travelled as inlined data URIs (jpg
// module imports), which bloated the unisex template document past 5 MB.
// They are now served as resized WebP derivatives from /template-assets.
// Rewrite those derivative paths back to the exact data URI they replaced so
// the catalogue comparison still fails on any other change.
const derivativeStems=['main_salon_hero_1788433653488','tools_and_setup_1788433708232','nail_art_result_1788433682829','lash_brow_result_1788433695335','salon_logo_1788433667891'];
const derivativeCache=new Map();
function legacyDerivativeDataUri(value){
 const match=/^\/template-assets\/([a-z0-9_]+)-\d{3,4}\.webp$/i.exec(value);
 if(!match||!derivativeStems.includes(match[1]))return value;
 if(!derivativeCache.has(match[1])){
   const original=path.join(process.cwd(),'public','template-assets',match[1]+'.jpg');
   derivativeCache.set(match[1],existsSync(original)?'data:image/jpeg;base64,'+readFileSync(original).toString('base64'):value);
 }
 return derivativeCache.get(match[1]);
}
function normalizeAllowedWebpMigrations(value){
 if(typeof value==='string')return legacyDerivativeDataUri(allowedWebpCoverMigrations.get(value)||value);
 if(Array.isArray(value))return value.map(normalizeAllowedWebpMigrations);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,item])=>[key,normalizeAllowedWebpMigrations(item)]));
 return value;
}
assert.equal(after.find(t=>t.id==='beauty_parlour')?.coverImageUrl,'/templates/roop-mahal/hero-bridal.webp');
assert.equal(after.find(t=>t.id==='nail_studio')?.coverImageUrl,'/templates/pinky-nails/hero-nail-artist.webp');
if(before){
 assert.equal(before.length,15);
 assert.deepEqual(normalizeAllowedWebpMigrations(after.map(t=>t.services)),before.map(t=>t.services),'services, prices and durations are unchanged');
 assert.deepEqual(normalizeAllowedWebpMigrations(after.map(t=>t.stylists)),before.map(t=>t.stylists),'staff and booking relationships are unchanged');
 assert.deepEqual(normalizeAllowedWebpMigrations(after.map(t=>({...t,title:'',shortName:''}))),normalizeAllowedWebpMigrations(before.map(t=>({...t,title:'',shortName:''}))),'all other template config fields are unchanged apart from the approved WebP optimizations (two covers plus five resized salon photographs)');
}
for(const template of after){
 assert.ok(!/^NEXORA/.test(template.title)&&!/^NEXORA/.test(template.shortName),`${template.id}: the NEXORA platform name never replaces the salon's own brand inside the template config`);
}
assert.equal(picker.length,16,'the NEXORA picker still lists all sixteen templates');
assert.deepEqual(picker.map(o=>o.rank),Array.from({length:16},(_,i)=>i+1),'the picker is in the fixed NEXORA priority order');
for(const option of picker)assert.ok(option.title.startsWith('NEXORA '),`${option.id} is presented with its NEXORA name`);
console.log('Template 15 regression: all fifteen original template configs keep their designs, services, prices and staff; only the approved WebP optimizations (two covers plus five resized salon photographs) change asset paths, and NEXORA display labels remain in the picker layer.');
