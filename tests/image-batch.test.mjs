import assert from 'node:assert/strict';
import test from 'node:test';
import {unzipSync} from 'fflate';
import {batchImageSize,batchImageName,processBatchImage,validateBatchImages,validateBatchOptions,runImageBatch,zipBatchImages,MAX_BATCH_BYTES} from '../src/lib/image-batch.ts';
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

test('target size validates KB and retries PNG encoding until the actual blob fits', async (t) => {
  for (const targetKB of [0, -1, 0.5, Infinity, NaN]) {
    assert.throws(() => validateBatchOptions({...options, targetKB}), /KB/);
  }

  let encodes = 0;
  const bitmap = {width: 128, height: 64, close() {}};
  const canvas = {
    getContext: () => ({drawImage() {}}),
    toBlob(callback, type) {
      encodes++;
      callback(new Blob([new Uint8Array(this.width * this.height)], {type}));
    },
  };
  Object.defineProperties(globalThis, {
    createImageBitmap: {configurable: true, value: async () => bitmap},
    document: {configurable: true, value: {createElement: () => canvas}},
  });
  t.after(() => {
    delete globalThis.createImageBitmap;
    delete globalThis.document;
  });
  const signal = new AbortController().signal;
  const compress = (targetKB) => processBatchImage(files()[0], {...options, targetKB}, signal);
  const original = await compress(8);
  assert.equal(encodes, 1);
  assert.deepEqual([original.width, original.height], [128, 64]);
  const smaller = await compress(2);
  assert.ok(encodes > 2);
  assert.equal(smaller.blob.type, 'image/png');
  assert.ok(smaller.blob.size <= 2048);
  assert.equal(smaller.width, smaller.height * 2);
});

test('exact width and height respect dimension and pixel limits', () => {
  const settings = {...options, resize: 'exact', value: 512, height: 240};
  assert.deepEqual(batchImageSize(200, 300, settings), {width: 512, height: 240});
  for (const height of [undefined, 0, 1.5, 16385]) {
    assert.throws(() => validateBatchOptions({...settings, height}));
  }
  assert.throws(() => batchImageSize(1, 1, {...settings, value: 5000, height: 5000}), /2400/);
});

test('a static PNG already at the limit retains its bytes; APNG uses the encoder', async t => {
  const bitmap = {width: 1, height: 1, close() {}};
  Object.defineProperty(globalThis, 'createImageBitmap', {value: async () => bitmap, configurable: true});
  t.after(() => { delete globalThis.createImageBitmap; });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jT3sAAAAASUVORK5CYII=', 'base64');
  const file = new File([png], 'sample.png');
  const settings = {...options, format: 'auto', targetKB: 1};
  const signal = new AbortController().signal;
  const events = [];
  await runImageBatch([file], settings, signal, event => events.push(event));
  const {result} = events.at(-1);
  assert.equal(result.keptOriginal, true);
  assert.equal(result.blob.type, 'image/png');
  assert.equal(result.filename, '001-sample.png');
  assert.deepEqual(Buffer.from(await result.blob.arrayBuffer()), png);

  // Insert an animation control chunk after IHDR. The bitmap decoder is mocked.
  const animation = Buffer.alloc(20);
  animation.writeUInt32BE(8);
  animation.write('acTL', 4);
  const apng = new File([png.subarray(0, 33), animation, png.subarray(33)], 'animated.png');
  const canvas = {
    getContext: () => ({drawImage() {}}),
    toBlob: callback => callback(new Blob(['frame'], {type: 'image/png'})),
  };
  Object.defineProperty(globalThis, 'document', {configurable: true, value: {createElement: () => canvas}});
  t.after(() => { delete globalThis.document; });
  const frame = await processBatchImage(apng, settings, signal);
  assert.ok(!frame.keptOriginal);
  assert.equal(await frame.blob.text(), 'frame');
});

test('cancelling fixed-size PNG compression terminates the worker and releases the canvas', async t => {
  const controller = new AbortController();
  let closed = false, terminated = false;
  const bitmap = {width: 128, height: 64, close() { closed = true; }};
  const pixels = new Uint8ClampedArray(bitmap.width * bitmap.height * 4);
  const canvas = {
    getContext: () => ({drawImage() {}, getImageData: () => ({data: pixels})}),
    toBlob: callback => callback(new Blob([pixels], {type: 'image/png'})),
  };
  class PendingWorker {
    postMessage() { queueMicrotask(() => controller.abort()); }
    terminate() { terminated = true; }
  }
  Object.defineProperties(globalThis, {
    createImageBitmap: {configurable: true, value: async () => bitmap},
    document: {configurable: true, value: {createElement: () => canvas}},
    Worker: {configurable: true, value: PendingWorker},
  });
  t.after(() => {
    delete globalThis.createImageBitmap;
    delete globalThis.document;
    delete globalThis.Worker;
  });
  await assert.rejects(processBatchImage(files()[0], {
    ...options, targetKB: 1, lockDimensions: true,
  }, controller.signal), {name: 'AbortError'});
  assert.ok(terminated);
  assert.ok(closed);
  assert.deepEqual([canvas.width, canvas.height], [0, 0]);
});
