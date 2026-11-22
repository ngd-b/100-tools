import assert from 'node:assert/strict';import test from 'node:test';import {unzipSync} from 'fflate';
import {zipPdfImages} from '../src/lib/pdf-images.ts';
test('PDF image ZIP preserves ordered page filenames and binary contents',async()=>{
 const first=new Uint8Array([137,80,78,71,0,255]),second=new Uint8Array([255,216,255,0,1]);
 const zip=await zipPdfImages([{page:3,blob:new Blob([first]),filename:'page-0003.png',width:2,height:3},{page:1,blob:new Blob([second]),filename:'page-0001.jpg',width:2,height:3}]);
 assert.equal(zip.type,'application/zip');const files=unzipSync(new Uint8Array(await zip.arrayBuffer()));assert.deepEqual(Object.keys(files),['page-0003.png','page-0001.jpg']);assert.deepEqual(files['page-0003.png'],first);assert.deepEqual(files['page-0001.jpg'],second);
});
