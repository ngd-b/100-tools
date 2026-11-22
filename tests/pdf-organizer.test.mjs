import assert from 'node:assert/strict';
import test from 'node:test';
import {PDFDocument, degrees} from 'pdf-lib';
import {inspectPdfPages,organizePdf} from '../src/lib/pdf-organizer.ts';
import {parsePageSelection,pdfRenderSize} from '../src/lib/pdf-pages.ts';

test('page ranges preserve order, remove duplicates and validate bounds',()=>{
  assert.deepEqual(parsePageSelection('3,1-2，2',4),[3,1,2]);
  for(const input of ['', '0','2-1','5','1,','NaN','1.5','1-1000000000']) assert.throws(()=>parsePageSelection(input,4));
  assert.throws(()=>parsePageSelection('1-21',30,20),/20/);
});
test('extracted pages preserve dimensions and apply rotations relative to source',async()=>{
  const doc=await PDFDocument.create();doc.addPage([100,200]);doc.addPage([300,400]).setRotation(degrees(90));doc.addPage([500,600]);
  const bytes=await doc.save();const info=await inspectPdfPages(bytes);assert.equal(info[1].rotation,90);
  const output=await PDFDocument.load(await organizePdf(bytes,[{page:3,rotation:90},{page:2,rotation:180}]));
  assert.deepEqual(output.getPages().map(p=>[p.getWidth(),p.getHeight(),p.getRotation().angle]),[[500,600,90],[300,400,270]]);
  assert.equal((await PDFDocument.load(bytes)).getPageCount(),3);
  for(const edits of [[],[{page:4,rotation:0}],[{page:1,rotation:1}],[{page:1,rotation:0},{page:1,rotation:90}]]) await assert.rejects(()=>organizePdf(bytes,edits));
  await assert.rejects(()=>organizePdf(new TextEncoder().encode('broken'),[{page:1,rotation:0}]),/损坏/);
});
test('PDF image sizing scales DPI and rejects unsafe canvas allocations',()=>{
  assert.deepEqual(pdfRenderSize(200,300,144),{width:400,height:600});
  assert.deepEqual(pdfRenderSize(100.5,100,72),{width:101,height:100});
  for(const args of [[0,10,72],[10,10,90],[Infinity,1,72],[10000,1,72],[4001,4001,72]])assert.throws(()=>pdfRenderSize(...args));
});
