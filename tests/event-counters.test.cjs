'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const repo = name => path.join(root, name);
const read = (name, file) => fs.readFileSync(path.join(repo(name), file), 'utf8');
const main = 'belanjawan-2027-game';
const source = read(main, 'event-counters.js');
const counters = ['visitors','cari_kenali','cari_perbezaan','tekan_jawab','teka_cari_kata'];
function boot(event = '', options = {}) {
  const values = options.values || new Map();
  const calls = [];
  const nodes = new Map(counters.map(key => [key, [{textContent:'—'}]]));
  const suffix = [{textContent:''}], names = [{textContent:''}];
  const anchors = (options.anchors || []).map(item => typeof item === 'string' ? {href:item} : {...item});
  for (const a of anchors) {
    a.getAttribute = key => a[key];
    a.hasAttribute = key => key === 'data-event-picker' && !!a.picker;
  }
  const document = {
    documentElement: {dataset: {event:options.pageEvent || ''}},
    readyState:'complete',
    querySelectorAll(selector) {
      if (selector === 'a[href]') return anchors;
      if (selector === '[data-event-suffix]') return suffix;
      if (selector === '[data-event-name]') return names;
      const key = selector.match(/^\[data-count="(.+)"\]$/)?.[1];
      return nodes.get(key) || [];
    },
    querySelector(selector) {return this.querySelectorAll(selector)[0];}
  };
  const href = 'https://ismailyjoe.github.io/belanjawan-2027-game/index.html' + (event ? '?event='+event : '');
  const context = {
    document, location:{href,search:new URL(href).search}, URL, URLSearchParams, Intl, console,
    fetch: async (url, request) => {
      calls.push({url,request});
      if (options.fail) return {ok:false,status:403};
      const name = url.split('/').pop().replace('.json','');
      if (request.method === 'PUT') {
        assert.deepEqual(JSON.parse(request.body), {'.sv':{increment:1}});
        values.set(name,(values.get(name)||0)+1);
      }
      return {ok:true,status:200,json:async()=>values.get(name) ?? null};
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(source,context);
  return {api:context.BudgetEvents,context,calls,values,nodes,suffix,names,anchors};
}
test('event identities and all counter names stay isolated, including activity and visitors', async()=>{
  const values = new Map();
  for (const event of ['kl','kampar','papar']) {
    const app = boot(event,{values});
    assert.equal(app.calls.length,0,'module load must never count a visit or play');
    for (const key of counters) {
      assert.match(app.api.counterUrl(key),new RegExp('/'+event+'_'+key+'\\.json$'));
      assert.equal(await app.api.read(key),0);
      assert.equal(values.size,['kl','kampar','papar'].indexOf(event)*5);
    }
    for (const key of counters) assert.equal(await app.api.increment(key),1);
    assert.equal(await app.api.increment('cari_kenali'),2);
  }
  for(const event of ['kl','kampar','papar']){
    assert.equal(values.get(event+'_visitors'),1);
    assert.equal(values.get(event+'_cari_kenali'),2);
    for(const key of ['cari_perbezaan','teka_cari_kata','tekan_jawab'])assert.equal(values.get(event+'_'+key),1);
  }
  assert.equal(values.size,15);
});
test('legacy totals are preserved, unsupported events never become arbitrary database paths', async()=>{
  for(const event of ['', 'unknown', '__proto__','constructor','kl%2Fvisitors']){
    const app=boot(event,{values:new Map([['cari_kenali',741]])});
    assert.equal(app.api.id,null);
    assert.equal(await app.api.read('cari_kenali'),741);
    assert.match(app.api.counterUrl('cari_kenali'),/\/counters\/cari_kenali.json$/);
  }
  assert.equal(boot('KL').api.id,'kl');
  assert.throws(()=>boot('kl').api.counterUrl('../other'));
});
test('static event page identity takes precedence over conflicting query string',()=>{
  assert.equal(boot('papar',{pageEvent:'kl'}).api.id,'kl');
});
test('game links and menu links preserve the event, chooser and outside links do not change',()=>{
  for(const event of ['kl','kampar','papar']){
    const app=boot(event,{anchors:[
      'landing.html',
      {href:'landing.html',picker:true},
      'https://ismailyjoe.github.io/belanjawan-2027-teka-cari-kata/',
      'https://ismailyjoe.github.io/belanjawan-2027-cari-perbezaan/?v=2',
      'https://manfaat.mof.gov.my/',
      'index.html'
    ]});
    assert.equal(app.anchors[0].href,'https://ismailyjoe.github.io/belanjawan-2027-game/'+event+'.html');
    assert.equal(app.anchors[1].href,'landing.html');
    assert.equal(new URL(app.anchors[2].href).searchParams.get('event'),event);
    assert.equal(new URL(app.anchors[3].href).searchParams.get('event'),event);
    assert.equal(new URL(app.anchors[3].href).searchParams.get('v'),'2');
    assert.equal(app.anchors[4].href,'https://manfaat.mof.gov.my/');
    assert.equal(new URL(app.anchors[5].href).searchParams.get('event'),event);
    assert.equal(app.suffix[0].textContent,' ('+app.api.label+')');
    assert.equal(app.api.menuUrl,app.anchors[0].href);
    app.api.decorate();
    assert.equal(new URL(app.anchors[2].href).searchParams.getAll('event').length,1);
  }
});
test('network failures cannot fabricate a count and stale reads cannot lower visible totals',async()=>{
  const app=boot('kl',{fail:true});
  await assert.rejects(app.api.increment('cari_kenali'),/403/);
  assert.equal(app.nodes.get('cari_kenali')[0].textContent,'—');
  app.api.render('cari_kenali',5);app.api.render('cari_kenali',3);
  assert.equal(app.nodes.get('cari_kenali')[0].textContent,'5');
  assert.throws(()=>app.api.render('cari_kenali',NaN));
});
test('event landing pages display only visits and carry static event links to all activities',()=>{
  for(const event of ['kl','kampar','papar']){
    const html=read(main,event+'.html');
    assert.match(html,new RegExp('data-event="'+event+'"'));
    const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    const keys=[...markup.matchAll(/data-count="([^"]+)"/g)].map(m=>m[1]);
    assert.deepEqual(keys,['visitors']);
    assert.equal((html.match(/BudgetEvents.increment\("visitors"\)/g)||[]).length,1);
    assert.equal((html.match(/class="game"/g)||[]).length,3);
    assert.match(html,/class="portal activity"/);
    assert.equal((html.match(new RegExp('\\?event='+event,'g'))||[]).length,4);
    assert.match(html,/<a href="landing.html" data-event-picker>/);
  }
  const hub=read(main,'landing.html');
  assert.doesNotMatch(hub,/data-count|budgetCount|BudgetEvents.increment|Jumlah dimainkan/);
  for(const event of ['kl','kampar','papar'])assert.match(hub,new RegExp('href="'+event+'\\.html"'));
});
test('counter module copies are identical, all executable scripts parse',()=>{
  for(const name of [main,'belanjawan-2027-cari-perbezaan','belanjawan-2027-teka-cari-kata','belanjawan-2027-soalan-santai']){
    assert.equal(read(name,'event-counters.js'),source);
    for(const file of fs.readdirSync(repo(name))){
      if(!file.endsWith('.js')&&!file.endsWith('.html'))continue;
      const code=read(name,file);
      if(file.endsWith('.js'))new vm.Script(code,{filename:name+'/'+file});
      if(file.endsWith('.html'))for(const m of code.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
        if(!m[1].includes('application/json'))new vm.Script(m[2],{filename:name+'/'+file+' inline'});
      }
    }
  }
});
test('actual game counter adapters read on load and increment only when requested',async()=>{
  const visual=read(main,'visual-game.js');
  const visualAdapter=visual.slice(visual.indexOf('async function budgetCount(key)'),visual.indexOf('function initialise()'));
  const words=read('belanjawan-2027-teka-cari-kata','index.html');
  const wordAdapter=words.slice(words.indexOf('async function updatePlayCount('),words.indexOf('\nconst SETS ='));
  const diff=read('belanjawan-2027-cari-perbezaan','classic-upgrade.js');
  const diffAdapter=diff.slice(diff.indexOf('    async function count(increment)'),diff.indexOf('    count(false);'));
  const quiz=read('belanjawan-2027-soalan-santai','index.html');
  const quizAdapter=quiz.match(/<script>\s*(window.budgetCount[\s\S]*?)<\/script>/)[1];
  for(const event of ['kl','kampar','papar']){
    for(const [script,readCall,playCall,key]of [
      [visualAdapter,'readCount()',"budgetCount('cari_kenali')",'cari_kenali'],
      [wordAdapter,'updatePlayCount()','updatePlayCount(true)','teka_cari_kata'],
      [diffAdapter,'count(false)','count(true)','cari_perbezaan'],
      [quizAdapter,'budgetRead()',"budgetCount('tekan_jawab')",'tekan_jawab']
    ]){
      const app=boot(event);vm.runInContext(script,app.context);
      await vm.runInContext(readCall,app.context);
      assert.equal(app.values.size,0);
      assert.equal(app.calls.length,1);
      assert.equal(app.calls[0].request.method,undefined);
      await vm.runInContext(playCall,app.context);
      assert.equal(app.values.get(event+'_'+key),1);
      assert.equal(app.values.size,1);
    }
  }
});
test('Firebase rule whitelist covers exactly supported event and legacy counters',()=>{
  const rules=JSON.parse(read(main,'database.rules.json')).rules;
  assert.equal(rules['.read'],false);assert.equal(rules['.write'],false);
  const expr=rules.counters.$counter['.write'];
  const regex=new RegExp(expr.slice(expr.indexOf('/^')+1,expr.indexOf('$/')+1));
  for(const event of ['', 'kl_', 'kampar_', 'papar_'])for(const key of counters)assert.ok(regex.test(event+key));
  for(const bad of ['kl','kl_other','other_visitors','papar_visitors/extra','kl_kl_visitors'])assert.ok(!regex.test(bad));
  assert.match(rules.counters.$counter['.validate'],/newData.val\(\) == data.val\(\) \+ 1/);
  assert.match(expr,/newData.exists\(\)/);
});
