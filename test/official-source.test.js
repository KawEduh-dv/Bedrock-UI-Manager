import test from 'node:test';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{selectAssets}=require('../official-source.cjs');
test('official versions discard drafts and unrelated packages, retaining stable/preview distinction',()=>{
 const asset={name:'bedrock-samples-v1-full.zip',browser_download_url:'https://github.com/Mojang/bedrock-samples/releases/download/v1/full.zip',size:100};
 const rows=selectAssets([{tag_name:'preview',prerelease:true,assets:[asset]},{tag_name:'stable',prerelease:false,assets:[asset,{...asset,name:'min.zip'},{...asset,browser_download_url:'https://evil.invalid/package.zip'}]},{draft:true,assets:[asset]}]);
 assert.equal(rows.length,2);assert.equal(rows.find(r=>!r.prerelease).tag,'stable');assert.equal(rows[0].repository,'Mojang/bedrock-samples');
});
