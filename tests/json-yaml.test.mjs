import assert from 'node:assert/strict';import test from 'node:test';
import {convertJsonYaml} from '../src/lib/json-yaml.ts';

test('JSON/YAML round trip preserves nested values, Unicode and special object keys',()=>{
 const input='{"__proto__":{"polluted":true},"constructor":"text","<<":"literal","name":"中文 😀","list":[1,true,null,"2026-11-22","yes"],"nested":{"x":1.5}}';
 assert.deepEqual(JSON.parse(convertJsonYaml(convertJsonYaml(input,'yaml'),'json')),JSON.parse(input));
 assert.equal({}.polluted,undefined);
 for(const value of ['null','false','42','"hello"','[]','{}']) assert.deepEqual(JSON.parse(convertJsonYaml(convertJsonYaml(value,'yaml'),'json')),JSON.parse(value));
});
test('YAML core scalar rules and multiline strings are handled without implicit dates',()=>{
 assert.deepEqual(JSON.parse(convertJsonYaml('date: 2026-11-22\nflag: yes\ntext: |\n  第一行\n  第二行\n','json')),{date:'2026-11-22',flag:'yes',text:'第一行\n第二行\n'});
});
test('reject malformed, duplicate, multi-document, alias and unsupported YAML content',()=>{
 for(const yaml of ['%YAML 1.1\n---\na: yes','a: [','a: 1\na: 2','---\na: 1\n---\nb: 2','a: &a [1]\nb: *a','a: &a [*a]','a: !custom test','? [a, b]\n: value','1: value','<<: {a: 1}','a: .inf','a: .nan','a: 9007199254740993','!!set {a: null}']) assert.throws(()=>convertJsonYaml(yaml,'json'),yaml);
 for(const json of ['','{','1e999','9007199254740993'])assert.throws(()=>convertJsonYaml(json,'yaml'));
 assert.throws(()=>convertJsonYaml('['.repeat(101)+'0'+']'.repeat(101),'yaml'),/100/);
 assert.throws(()=>convertJsonYaml('['.repeat(101)+'0'+']'.repeat(101),'json'),/100/);
 assert.throws(()=>convertJsonYaml('a'.repeat(200001),'json'),/20 万/);
});
