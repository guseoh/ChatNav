const test=require('node:test'),assert=require('node:assert/strict');
const {QuestionIndex,parseConversation}=require('../adapter');

const sc={scrollTop:0};
const row=(id,turn,text=id)=>({id,text,node:{isConnected:true},order:turn,aliases:[id,'conversation-turn-'+turn]});

test('an edited question does not merge into the row whose turn number it takes over',()=>{
  const index=new QuestionIndex('/c/edit');
  index.adopt([{id:'a',text:'A'},{id:'b',text:'B'}]);
  index.update([row('a',1),row('b',3)],sc);
  index.update([row('a',1),row('b2',3,'B edited')],sc);
  assert.equal(index.canonical('b2'),'b2');
  assert.equal(index.rows.find(r=>r.id==='b').text,'b');
  // The reloaded list drops the replaced question.
  index.nodes.delete('b');
  index.adopt([{id:'a',text:'A'},{id:'b2',text:'B edited'}]);
  assert.deepEqual(index.rows.map(r=>r.id),['a','b2']);
  // Going back to the first version must not fold the two together either.
  index.update([row('a',1),row('b',3)],sc);
  assert.equal(index.canonical('b'),'b');
});

test('a bubble that only shows its turn number still resolves to its row',()=>{
  const index=new QuestionIndex('/c/place');
  index.update([row('a',1)],sc);
  index.update([{id:'conversation-turn-1',text:'a',node:{isConnected:true},order:1,aliases:['conversation-turn-1']}],sc);
  assert.deepEqual(index.rows.map(r=>r.id),['a']);
});

const user=(id,parent,children)=>({id,parent,children,message:{id,author:{role:'user'},content:{parts:[id]}}});
const branched={current_node:'new2',mapping:{
  root:{id:'root',children:['q1']},
  q1:user('q1','root',['old','new']),
  old:user('old','q1',['old2']),old2:user('old2','old',[]),
  new:user('new','q1',['new2']),new2:user('new2','new',[])
}};
const ids=shown=>parseConversation(branched,shown).map(r=>r.id);

test('the list follows the version the page shows, else the server branch',()=>{
  assert.deepEqual(ids([]),['q1','new','new2']);
  assert.deepEqual(ids(['q1','old']),['q1','old','old2']);
  assert.deepEqual(ids(['q1','new']),['q1','new','new2']);
  // Ids the server does not know yet leave the server branch in place.
  assert.deepEqual(ids(['q1','just-typed']),['q1','new','new2']);
});
