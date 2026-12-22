const test=require('node:test'),assert=require('node:assert/strict');
const {tidy,firstHeading,parseConversation,QuestionIndex}=require('../adapter');

test('titles lose markdown marks but keep code-like text',()=>{
  assert.equal(tidy('**02.9 REST API 설계** 진행'),'02.9 REST API 설계 진행');
  assert.equal(tidy('**설계**를 `int`로 [문서](https://a.b/c) 참고'),'설계를 int로 문서 참고');
  for(const kept of ['src/**/*.ts 와 lib/**/a','2**10','__init__ 설명','a[0](x)'])assert.equal(tidy(kept),kept);
});

test('the first heading is found outside code blocks',()=>{
  assert.equal(firstHeading('intro\n```bash\n# comment\n```\n## **03.2** 입력 검증 ##\n# later'),'03.2 입력 검증');
  assert.equal(firstHeading('제목 없는 답변'),undefined);
});

const message=(id,parent,role,parts,extra={})=>({id,parent,message:{id,author:{role},content:{content_type:'text',parts},...extra}});
const conversation={current_node:'a3',mapping:{
  q1:message('q1',null,'user',['다음 진행']),
  call:message('call','q1','assistant',['# 검색 요청'],{recipient:'web'}),
  a1:message('a1','call','assistant',['## 03.2 입력 데이터 검증\n본문'],{recipient:'all'}),
  q2:message('q2','a1','user',[''],{metadata:{attachments:[{name:'mvc2.pdf',mime_type:'application/pdf'},{name:'b.zip'}]}}),
  a2:message('a2','q2','assistant',['제목 없음']),
  q3:message('q3','a2','user',[{content_type:'image_asset_pointer'}],{metadata:{attachments:[{name:'image.png',mime_type:'image/png'}]}}),
  a3:message('a3','q3','assistant',['# 화면 분석'])
}};

test('rows carry the answer heading and name attached files',()=>{
  assert.deepEqual(parseConversation(conversation).map(r=>[r.text,r.sub]),[
    ['다음 진행','03.2 입력 데이터 검증'],
    ['mvc2.pdf 외 1개',undefined],
    ['이미지 첨부','화면 분석']
  ]);
});

test('page snapshots keep the heading and the file name from the list',()=>{
  const index=new QuestionIndex('/c/titles');
  index.adopt(parseConversation(conversation));
  index.update([{id:'q1',text:'다음 진행',node:{}},{id:'q2',text:'파일 첨부',node:{}}],{scrollTop:0});
  assert.equal(index.rows[1].text,'mvc2.pdf 외 1개');
  assert.equal(index.subs.get('q1'),'03.2 입력 데이터 검증');
  // A heading read from the page is a change worth redrawing.
  assert.equal(index.update([{id:'q2',text:'파일 첨부',sub:'새 제목',node:{}}],{scrollTop:0}),true);
  assert.equal(index.subs.get('q2'),'새 제목');
});
