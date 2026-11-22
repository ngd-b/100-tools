import assert from 'node:assert/strict';import test from 'node:test';
import {convertChinese} from '../src/lib/chinese-convert.ts';
test('simplified/traditional conversion preserves paragraphs, punctuation and emoji',()=>{
 assert.equal(convertChinese('汉语，头发！\n\n😀 test 123','cn','tw'),'漢語，頭髮！\n\n😀 test 123');
 assert.equal(convertChinese('漢語，頭髮！\r\n😀','tw','cn'),'汉语，头发！\r\n😀');
 assert.equal(convertChinese('漢語','hk','cn'),'汉语');
});
test('Taiwan vocabulary mode converts regional phrases in both directions',()=>{
 assert.equal(convertChinese('软件和鼠标','cn','twp'),'軟體和滑鼠');
 assert.equal(convertChinese('軟體和滑鼠','twp','cn'),'软件和鼠标');
 assert.equal(convertChinese('软件和鼠标','cn','tw'),'軟件和鼠標');
});
test('empty, excessive and invalid conversion options are rejected',()=>{
 assert.throws(()=>convertChinese('','cn','tw'));
 assert.throws(()=>convertChinese('字'.repeat(200001),'cn','tw'));
 assert.throws(()=>convertChinese('字','unknown','tw'));
});
