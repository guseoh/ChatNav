const test=require('node:test'),assert=require('node:assert/strict');
const {extract,merge}=require('../adapter.js');
const rows=s=>[...s].map(id=>({id,text:id}));
for(const [name,a,b,c] of [
 ['initial','','abc','abc'],['older','bcd','ab','abcd'],['newer','abc','cd','abcd'],
 ['unmount','abcd','bc','abcd'],['partial middle','abc','axc','abxc'],
 ['new window','abc','def','abcdef'],['no mounted rows','abc','','abc']
])test(name,()=>assert.deepEqual(merge(rows(a),rows(b)),rows(c)));
function mock(id,textContent,owner='one',legacy=false){
 return {textContent,closest:s=>s.includes('selection')?{getAttribute:()=>owner}:null,
 querySelector:()=>null,getAttribute:k=>k===(legacy?'data-message-id':'data-turn-key')?id:null}
}
test('duplicate text, nested ID, previous conversation, both layouts',()=>{
 const nodes=[mock('a',' 진행 '),mock('a','진행'),mock('b','진행','one',true),mock('c','other','two')];
 const result=extract({querySelectorAll:()=>nodes},'one');
 assert.deepEqual(result.map(x=>[x.id,x.text]),[['a','진행'],['b','진행']]);
});
test('edited text',()=>assert.equal(merge(rows('abc'),[{id:'b',text:'수정'}])[1].text,'수정'));
