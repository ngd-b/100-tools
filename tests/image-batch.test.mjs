import assert from 'node:assert/strict';
import test from 'node:test';
import {unzipSync} from 'fflate';
import {batchImageSize,batchImageName,validateBatchImages,validateBatchOptions,runImageBatch,zipBatchImages,MAX_BATCH_BYTES} from '../src/lib/image-batch.ts';
const options={format:'png',quality:0.8,resize:'original',value:100};
const files=()=>['photo.jpg','photo.png','photo.png'].map(name=>new File(['image'],name,{type:'image/png'}));

test('batch scaling preserves ratio, limits the longest edge without enlarging and validates allocations',()=>{
 assert.deepEqual(batchImageSize(400,200,{...options,resize:'percent',value:50}),{width:200,height:100});
 assert.deepEqual(batchImageSize(200,400,{...options,resize:'long-edge',value:100}),{width:50,height:100});
 assert.deepEqual(batchImageSize(20,10,{...options,resize:'long-edge',value:100}),{width:20,height:10});
 assert.deepEqual(batchImageSize(1,100,{...options,resize:'percent',value:1}),{width:1,height:1});
 assert.throws(()=>batchImageSize(4000,2000,{...options,resize:'percent',value:200}),/2400/);
 for(const settings of [{...options,quality:NaN},{...options,format:'gif'},{...options,resize:'percent',value:0},{...options,resize:'long-edge',value:8193}])assert.throws(()=>validateBatchOptions(settings));
});
test('batch input limits preserve broader single-image formats and reject unrelated files',()=>{
 validateBatchImages([new File(['svg'],'x.svg',{type:'image/svg+xml'})]);
 validateBatchImages([{name:'photo.avif',type:'',size:3}]);
 for(const input of [[],Array(21).fill(files()[0]),[{name:'x.png',type:'image/png',size:31*1024*1024}],[{name:'x.txt',type:'text/plain',size:3}]])assert.throws(()=>validateBatchImages(input));
});
test('batch output names avoid collisions, path traversal and unsafe characters while retaining Unicode',()=>{
 assert.equal(batchImageName('../目录/同名.png',0,'jpeg'),'001-同名.jpg');
 assert.equal(batchImageName('same.png',0,'png'),'001-same.png');
 assert.equal(batchImageName('same.jpg',1,'png'),'002-same.png');
 assert.ok(!/[\\/:?]/.test(batchImageName('folder\\a?:.png',0,'png')));
});
test('sequential batch continues after individual errors and returns distinct output names',async()=>{
 const source=files(),events=[];
 let active=0;
 await runImageBatch(source,options,new AbortController().signal,event=>events.push(event),async file=>{
   assert.equal(active++,0);await new Promise(r=>setTimeout(r,1));active--;
   if(file===source[1])throw new Error('Damaged file');return {blob:new Blob(['PNG']),width:2,height:1};
 });
 assert.deepEqual(events.filter(e=>e.status!=='processing').map(e=>[e.index,e.status]),[[0,'done'],[1,'error'],[2,'done']]);
 assert.deepEqual(events.filter(e=>e.result).map(e=>e.result.filename),['001-photo.png','003-photo.png']);
});
test('cancellation discards a late image and marks untouched files without starting them',async()=>{
 const controller=new AbortController(),events=[];let calls=0;
 await runImageBatch(files(),options,controller.signal,e=>events.push(e),async()=>{calls++;controller.abort();return {blob:new Blob(['late']),width:2,height:1}});
 assert.equal(calls,1);assert.ok(events.every(e=>e.status!=='done'));assert.deepEqual(events.filter(e=>e.status==='cancelled').map(e=>e.index),[0,1,2]);
});
test('batch byte budget excludes an oversized result and permits later smaller outputs',async()=>{
 const sizes=[MAX_BATCH_BYTES-10,20,5],events=[];let index=0;
 await runImageBatch(files(),options,new AbortController().signal,e=>events.push(e),async()=>({blob:{size:sizes[index++]},width:2,height:1}));
 assert.deepEqual(events.filter(e=>e.status!=='processing').map(e=>e.status),['done','error','done']);
});
test('ZIP downloads preserve names and bytes, and reject empty, duplicate or cancelled archives',async()=>{
 const result=(index)=>({filename:batchImageName('同名.png',index,'png'),blob:new Blob([new Uint8Array([137,80,78,71,index])]),width:2,height:1});
 const images=[result(0),result(1)],zip=await zipBatchImages(images,new AbortController().signal);assert.equal(zip.type,'application/zip');const entries=unzipSync(new Uint8Array(await zip.arrayBuffer()));assert.deepEqual(Object.keys(entries),['001-同名.png','002-同名.png']);assert.deepEqual(entries['002-同名.png'],new Uint8Array([137,80,78,71,1]));
 await assert.rejects(()=>zipBatchImages([],new AbortController().signal));
 await assert.rejects(()=>zipBatchImages([images[0],images[0]],new AbortController().signal));
 await assert.rejects(()=>zipBatchImages([{...images[0],filename:'../bad.png'}],new AbortController().signal));
 const controller=new AbortController();controller.abort();await assert.rejects(()=>zipBatchImages(images,controller.signal),{name:'AbortError'});
});
