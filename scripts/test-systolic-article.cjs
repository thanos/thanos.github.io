/* Build the site, then run with Node and jsdom 26.1.0. See docs/systolic-finance.md. */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {JSDOM,VirtualConsole}=require('jsdom');
const root=path.resolve(__dirname,'../public/interactive/systolic-finance'),errors=[],checks=[];
const built=path.resolve(__dirname,'../dist/articles/2026-12-30-beyond-matrix-multiplication/index.html');
const html=fs.readFileSync(built,'utf8').replace(/<script[^>]*src="\/interactive\/systolic-finance\/exhibits.js"[^>]*><\/script>/,()=>'<script>'+fs.readFileSync(path.join(root,'exhibits.js'),'utf8')+'</script>');
const virtualConsole=new VirtualConsole();virtualConsole.on('jsdomError',e=>errors.push(e.message));
const intervals=new Map();let timerId=0;const downloads=[];
const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://example.test/article/',virtualConsole,beforeParse(w){
 w.setInterval=fn=>{intervals.set(++timerId,fn);return timerId;};w.clearInterval=id=>intervals.delete(id);
 w.setTimeout=fn=>{fn();return 1;};w.Blob=Blob;
 w.URL.createObjectURL=blob=>{downloads.push(blob);return 'blob:test';};w.URL.revokeObjectURL=()=>{};
 w.HTMLAnchorElement.prototype.click=function(){downloads.at(-1).filename=this.download;};
}});
const w=dom.window,d=w.document;
const q=s=>{const el=d.querySelector(s);assert.ok(el,`Missing ${s}`);return el;};
const click=s=>q(s).click();
const action=(id,a)=>click(`#${id} [data-action="${a}"]`);
const value=(id,v,event='input')=>{q('#'+id).value=String(v);q('#'+id).dispatchEvent(new w.Event(event,{bubbles:true}));};
const ann=id=>q(`#${id} .annotation`).textContent;
const step=(id,n)=>{for(let i=0;i<n;i++)action(id,'next');};
function test(name,fn){fn();checks.push(name);}
(async()=>{
 test('Complete article initializes with eight SVG exhibits and no script exceptions',()=>{assert.equal(d.querySelectorAll('.exhibit svg').length,8);assert.deepEqual(errors,[]);assert.ok(w.ArticleTest);});
 test('Native article keeps the site layout, canonical URL, scoped assets and valid anchors',()=>{assert.ok(q('link[rel=canonical]').href.endsWith('/articles/2026-12-30-beyond-matrix-multiplication/'));assert.ok(q('link[href="/interactive/systolic-finance/exhibits.css"]'));assert.equal(d.querySelectorAll('h1').length,1);assert.equal(d.querySelectorAll('.systolic-exhibit').length,8);d.querySelectorAll('a[href^="#"]').forEach(a=>assert.ok(d.getElementById(a.hash.slice(1))));const ids=[...d.querySelectorAll('[id]')].map(e=>e.id);assert.equal(ids.length,new Set(ids).size);});
 test('Classical wavefront reaches [19,22;43,50] and reset restores zeros',()=>{step('classic',4);for(const n of [19,22,43,50])assert.ok(q('#classic .drawing').textContent.includes(String(n)));assert.ok(q('#classic [data-action=next]').disabled);action('classic','reset');assert.ok(ann('classic').includes('all four accumulators are zero'));assert.ok(q('#classic [data-action=prev]').disabled);});
 test('Play, pause, speed change and end-of-playback are deterministic',()=>{action('classic','play');assert.equal(intervals.size,1);[...intervals.values()][0]();assert.ok(q('#classic output').textContent.includes('1 / 4'));action('classic','play');assert.equal(intervals.size,0);action('classic','play');const speed=q('#classic .controls select');speed.value='300';speed.dispatchEvent(new w.Event('change'));assert.equal(intervals.size,1);for(let i=0;i<3;i++){for(const cb of [...intervals.values()])cb();}assert.equal(intervals.size,0);assert.equal(q('#classic [data-action=play]').textContent,'Play');action('classic','reset');});
 test('Dependency event selector updates affected-path explanation',()=>{value('event-kind','trade','change');assert.ok(ann('dependency').includes('quantity and cash'));value('event-kind','lifecycle','change');assert.ok(ann('dependency').includes('complete snapshot'));value('event-kind','price','change');assert.ok(ann('dependency').includes('stay fixed'));});
 test('Price slider matches independent portfolio arithmetic at both bounds and baseline',()=>{for(const p of [19000,20000,20100,21000]){value('price',p);const total=25000*(p-20000)/100;assert.ok(ann('valuation').includes(new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(total)));}value('price',20100);});
 test('Section 5 conserves economic value for at-mark purchase and handles execution slippage',()=>{for(let p=2000;p<=2200;p+=5){const s=w.ArticleTest.storyStates(p);assert.equal(s[2].q*s[2].p+s[2].c,231000-10*p);assert.equal(s[3].q*s[3].p+s[3].c-200000,42000-10*p);}step('story',3);assert.ok(ann('story').includes('$210.00'));value('execution',2150);assert.ok(ann('story').includes('$205.00'));action('story','prev');assert.ok(ann('story').includes('-$5.00'));action('story','reset');value('execution',2100);});
 test('Three queued trades overlap, drain and reset; late injection still drains',()=>{for(let i=0;i<3;i++)click('#inject');assert.ok(q('#inject').disabled);step('pipeline',6);assert.ok(ann('pipeline').includes('3 completed'));assert.ok(ann('pipeline').includes('-$12.50'));action('pipeline','reset');assert.ok(!q('#inject').disabled);step('pipeline',6);for(let i=0;i<3;i++)click('#inject');step('pipeline',6);assert.ok(ann('pipeline').includes('3 completed'));action('pipeline','reset');assert.ok(ann('pipeline').includes('0 completed'));});
 test('Call/put and long/short signs, commit barrier, no exercise and invalid input',()=>{for(const direction of [1,-1])for(const side of [1,-1]){value('opt-type',direction);value('opt-side',side);value('spot',direction===1?120:80);const r=w.ArticleTest.expiryData();assert.equal(r.stock,10*side*100*direction);assert.equal(r.cash,-r.stock*10000);assert.equal(r.old,r.newValue);step('expiry',2);assert.ok(ann('expiry').includes('unpublished'));assert.ok(q('#expiry .details').textContent.includes('Waiting for all legs'));step('expiry',1);assert.ok(ann('expiry').includes('conserved'));action('expiry','reset');}value('exercise','no');assert.equal(w.ArticleTest.expiryData().stock,0);step('expiry',3);assert.ok(ann('expiry').includes('changes economic value'));value('contracts','');assert.equal(w.ArticleTest.expiryData(),null);assert.ok(ann('expiry').includes('Enter whole contracts'));value('contracts',10);value('exercise','yes');value('opt-side',1);value('opt-type',1);value('spot',120);});
 test('Scale chart changes operation counts without claiming elapsed time',()=>{value('trades-count',10000);value('books-count',20);assert.ok(ann('scale').includes('10,000 vs 20 vs 1'));assert.ok(ann('scale').includes('not elapsed times'));});
 const actual=JSON.parse(fs.readFileSync(path.join(root,'financial-trace.json')));
 test('Independent JS simulation matches every actual PE before/after state over six ticks',()=>{const simulated=JSON.parse(JSON.stringify(w.ArticleTest.simulate()));assert.equal(actual.frames.length,6);assert.equal(actual.frames.length,simulated.frames.length);actual.frames.forEach((f,i)=>{assert.equal(f.tick,simulated.frames[i].tick);f.cells.forEach(c=>{const s=simulated.frames[i].cells.find(x=>x.coord.join()===c.coord.join());assert.deepEqual(c.before,s.before);assert.deepEqual(c.after,s.after);assert.deepEqual(c.outputs,s.outputs);});});});
 test('Actual and simulation modes label provenance and reach $50,050 after tick 3',()=>{step('runtime',3);assert.ok(ann('runtime').includes('RECORDED'));assert.ok(ann('runtime').includes('$50,050.00'));value('trace-mode','simulation','change');assert.ok(ann('runtime').includes('SIMULATED'));step('runtime',3);assert.ok(ann('runtime').includes('$50,050.00'));value('trace-cell','2,1','change');assert.ok(q('#runtime .details').textContent.includes('4000000'));value('trace-mode','recorded','change');});
 test('Trace validator accepts real export and rejects malformed, duplicate and unsafe data',()=>{w.ArticleTest.validateTrace(actual);for(const mutate of [t=>t.schema='wrong',t=>t.frames=[],t=>t.frames[0].cells.pop(),t=>t.frames[0].cells[1].coord=[0,0],t=>t.frames[0].cells[0].after.cash=1e30,t=>t.frames[1].tick=0]){const bad=structuredClone(actual);mutate(bad);assert.throws(()=>w.ArticleTest.validateTrace(bad));}});
 async function upload(content,size=content.length){Object.defineProperty(q('#trace-file'),'files',{configurable:true,value:[{size,text:async()=>content}]});await q('#trace-file').onchange();}
 await upload(JSON.stringify(actual));assert.ok(ann('runtime').includes('IMPORTED'));checks.push('File chooser handler loads exported JSON and labels it user-supplied');
 await upload('{bad');assert.ok(q('#trace-error').textContent.includes('Trace not loaded'));assert.ok(ann('runtime').includes('IMPORTED'));await upload('{}',6*1024*1024);assert.ok(q('#trace-error').textContent.includes('smaller than 5 MB'));checks.push('Invalid and oversized uploads are rejected without replacing the current trace');
 for(const name of ['article.md','financial-systolic.livemd','financial-trace.json','standalone.html']){assert.ok(q(`a[href="/interactive/systolic-finance/${name}"]`));assert.ok(fs.statSync(path.join(root,name)).size>0);}checks.push('All four companion download links resolve to nonempty assets');
 const repo=path.resolve(__dirname,'..');
 for(const name of ['index.html','articles/index.html','rss.xml','sitemap-0.xml'])assert.ok(fs.readFileSync(path.join(repo,'dist',name),'utf8').includes('2026-12-30-beyond-matrix-multiplication'),name);
 checks.push('Article is discovered by the homepage, article index, RSS and sitemap');
 assert.deepEqual(errors,[]);assert.equal(intervals.size,0);dom.window.close();
 console.log(JSON.stringify({passed:checks.length,checks,scope:'JavaScript and DOM emulation; not visual rendering or a real browser'},null,2));
})().catch(err=>{console.error(err);process.exitCode=1;dom.window.close();});
