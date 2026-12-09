import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import ts from 'typescript';
const compiled=ts.transpileModule(readFileSync(new URL('../lib/sender-accounts.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const loadedModule={exports:{}};
new Function('module','exports',compiled)(loadedModule,loadedModule.exports);
const {MAX_SENDER_ACCOUNTS,maxSenderAccounts,normalizeEmail,decideConnect,pickSenderAccount,nextDefaultAfterRemoval}=loadedModule.exports;
const acc=(id,email,isDefault=false)=>({id,email,isDefault});

test('normalizeEmail trims and lowercases',()=>{
 assert.equal(normalizeEmail('  Ana@Gmail.com '),'ana@gmail.com');
});
test('maxSenderAccounts defaults to 5 and accepts a positive integer override',()=>{
 assert.equal(MAX_SENDER_ACCOUNTS,5);
 assert.equal(maxSenderAccounts({MAX_SENDER_ACCOUNTS:'3'}),3);
 for(const value of ['0','x','-2','1.5',undefined])assert.equal(maxSenderAccounts({MAX_SENDER_ACCOUNTS:value}),5);
 assert.equal(maxSenderAccounts(),5);
});
test('decideConnect reconnects the same address regardless of case',()=>{
 assert.deepEqual(decideConnect([acc(7,'Ana@Gmail.com',true)],'ana@gmail.com',5),{action:'update',id:7});
});
test('decideConnect makes the first account default and later ones not',()=>{
 assert.deepEqual(decideConnect([],'a@x.com',5),{action:'insert',isDefault:true});
 assert.deepEqual(decideConnect([acc(1,'a@x.com',true)],'b@x.com',5),{action:'insert',isDefault:false});
});
test('decideConnect enforces the limit for new addresses but still allows reconnecting',()=>{
 const full=[1,2,3,4,5].map(i=>acc(i,`u${i}@x.com`,i===1));
 assert.deepEqual(decideConnect(full,'new@x.com',5),{action:'limit'});
 assert.deepEqual(decideConnect(full,'U3@x.com',5),{action:'update',id:3});
});
test('pickSenderAccount honours the requested id only when it belongs to the list',()=>{
 const list=[acc(1,'a@x.com',true),acc(4,'b@x.com')];
 assert.equal(pickSenderAccount(list,4).id,4);
 assert.equal(pickSenderAccount(list,99),undefined);
 assert.equal(pickSenderAccount([],5),undefined);
});
test('pickSenderAccount falls back to the default, then to the lowest id',()=>{
 assert.equal(pickSenderAccount([acc(1,'a@x.com'),acc(4,'b@x.com',true)]).id,4);
 assert.equal(pickSenderAccount([acc(9,'a@x.com'),acc(3,'b@x.com')],null).id,3);
 assert.equal(pickSenderAccount([]),undefined);
});
test('nextDefaultAfterRemoval promotes the lowest remaining id only when the default is removed',()=>{
 const list=[acc(1,'a@x.com',true),acc(4,'b@x.com'),acc(7,'c@x.com')];
 assert.equal(nextDefaultAfterRemoval(list,1),4);
 assert.equal(nextDefaultAfterRemoval(list,4),null);
 assert.equal(nextDefaultAfterRemoval([acc(1,'a@x.com',true)],1),null);
});
