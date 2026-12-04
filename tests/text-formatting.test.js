const {test}=require('node:test'),assert=require('node:assert/strict');
const S=require('../core');
test('card formatting survives JSON and renders in newsletter and letter exports with links intact',()=>{
 for(const type of ['newsletter','program-letter']){
  const data=S.createPublication(type),card={...S.newCard(),title:'A title',body:'Read this link.\n\nAnother paragraph.',textStyle:{titleSize:32,bodySize:20,titleColor:'#123456',color:'#654321',font:'serif',bold:true,italic:true,underline:true,align:'right'}};
  data.links.push({id:'test-link',label:'Calendar',url:'https://calendar.eddcomstudio.com/?event=spring-launch',approved:true});
  card.bodyLinks=[{start:5,end:14,destination:'test-link'}];data.sections[0].cards.push(card);
  const parsed=S.parseEdition(JSON.stringify(data));assert.deepEqual(parsed.sections[0].cards[0].textStyle,card.textStyle);
  for(const email of [false,true]){
   const html=S.render(parsed,{email});
   for(const css of ['font-size:32px','font-size:20px','color:#123456','color:#654321','font-weight:bold','font-style:italic','text-decoration:underline','text-align:right'])assert(html.includes(css),css);
   assert(html.includes('href="https://calendar.eddcomstudio.com/?event=spring-launch"'));
   assert(!html.includes('class="l-t32"'));assert(!html.includes('class="l-p" style="margin:0 0 12px;'));
  }
 }
});
test('untrusted styles are rejected by import and cannot inject CSS through rendering',()=>{
 const data=S.createPublication('newsletter'),card={...S.newCard(),title:'Title',body:'Body'};data.sections[0].cards.push(card);
 for(const style of [{color:'red;background:url(evil)'},{bodySize:200},{font:'evil'},{align:'justify'},{bold:'true'},{unknown:true},[],null]){
  card.textStyle=style;assert.throws(()=>S.parseEdition(JSON.stringify(data)),/text formatting/);assert.equal(S.textStyle(card),'');
 }
 delete card.textStyle;assert.doesNotThrow(()=>S.parseEdition(JSON.stringify(data)));
});

test('quotation size persists and affects only quotations in both publication types and outputs',()=>{
 for(const type of ['newsletter','program-letter']){
  const data=S.createPublication(type),card={...S.newCard(),title:'Dates',body:'Body remains unchanged.',quote:'First date\nSecond date'};
  data.sections[0].cards.push(card);
  const original=S.render(data,{email:true});
  card.textStyle={quoteSize:16};
  const parsed=S.parseEdition(JSON.stringify(data));
  assert.equal(parsed.sections[0].cards[0].textStyle.quoteSize,16);
  for(const email of [false,true]){
   const html=S.render(parsed,{email}),quote=html.match(/<blockquote\b[^>]*>/)[0];
   assert(quote.includes('font-size:16px;'));
   assert.equal(S.textStyle(card),'');assert.equal(S.textStyle(card,true),'');
  }
  for(const quoteSize of [11,61,16.5,'16',null]){
   card.textStyle={quoteSize};assert.throws(()=>S.parseEdition(JSON.stringify(data)),/text formatting/);
  }
  delete card.textStyle;assert.equal(S.render(data,{email:true}),original);
 }
});

test('body and quotation sizes stay independent when both are set and either is changed',()=>{
 for(const type of ['newsletter','program-letter']){
  const data=S.createPublication(type),card={...S.newCard(),title:'Dates',body:'Body text.',quote:'Quotation text.',textStyle:{bodySize:18,quoteSize:14}};
  data.sections[0].cards.push(card);
  for(const email of [false,true]){
   for(const [bodySize,quoteSize] of [[18,14],[24,14],[24,20]]){
    card.textStyle={bodySize,quoteSize};
    const html=S.render(data,{email}),quotation=html.match(/<blockquote\\b[^>]*>/)[0];
    assert(quotation.includes('font-size:'+quoteSize+'px;'));
    assert.equal(S.textStyle(card),'font-size:'+bodySize+'px;');
    assert.equal(S.textStyle(card,'quote'),'font-size:'+quoteSize+'px;');
   }
  }
 }
});
