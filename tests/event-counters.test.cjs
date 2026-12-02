const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const script=read('event-counters.js');
function boot(event,values=new Map(),fail=false){
 const node={textContent:'—'},requests=[];
 const context={document:{documentElement:{dataset:{event}},querySelector:()=>node},Intl,
 fetch:async(url,options)=>{
 requests.push({url,options});if(fail)return{ok:false};
 const key=url.split('/').pop();
 assert.deepEqual(JSON.parse(options.body),{'.sv':{increment:1}});
 values.set(key,(values.get(key)||0)+1);
 return{ok:true,json:async()=>values.get(key)};
 }};
 context.window=context;vm.createContext(context);vm.runInContext(script,context);
 return{api:context.BudgetEvents,node,requests,values};
}
test('landing visits are independent for KL, Kampar and Papar',async()=>{
 const values=new Map();
 for(const event of ['kl','kampar','papar']){
 const app=boot(event,values);assert.equal(app.requests.length,0);
 assert.equal(await app.api.increment('visitors'),1);
 assert.equal(app.node.textContent,'1');
 assert.ok(app.requests[0].url.endsWith('/'+event+'_visitors.json'));
 }
 assert.equal(await boot('kl',values).api.increment('visitors'),2);
 assert.deepEqual([...values.values()],[2,1,1]);
});
test('landing helper cannot increment a game or arbitrary location',async()=>{
 const app=boot('kl');
 await assert.rejects(app.api.increment('cari_kenali'));
 await assert.rejects(boot('other').api.increment('visitors'));
 assert.equal(app.requests.length,0);
});
test('failed requests do not fabricate visitor totals',async()=>{
 const app=boot('kl',new Map(),true);
 await assert.rejects(app.api.increment('visitors'));
 assert.equal(app.node.textContent,'—');
});
test('three landing pages share the existing game URLs and show no play totals',()=>{
 const gameLinks=[
 'index.html',
 'https://ismailyjoe.github.io/belanjawan-2027-cari-perbezaan/',
 'https://ismailyjoe.github.io/belanjawan-2027-teka-cari-kata/',
 'https://ismailyjoe.github.io/belanjawan-2027-soalan-santai/'
 ];
 for(const event of ['kl','kampar','papar']){
 const html=read(event+'.html');
 assert.ok(html.includes('data-event="'+event+'"'));
 assert.doesNotMatch(html,/\?event=|Jumlah dimainkan|data-event-suffix/);
 for(const href of gameLinks)assert.ok(html.includes('href="'+href+'"'));
 const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
 assert.deepEqual([...markup.matchAll(/data-count="([^"]+)"/g)].map(m=>m[1]),['visitors']);
 assert.equal((html.match(/BudgetEvents.increment\("visitors"\)/g)||[]).length,1);
 assert.equal((html.match(/class="game"/g)||[]).length,3);
 assert.match(html,/class="portal activity"/);
 }
 const hub=read('landing.html');
 assert.doesNotMatch(hub,/data-count|BudgetEvents|budgetCount/);
 for(const event of ['kl','kampar','papar'])assert.ok(hub.includes('href="'+event+'.html"'));
});
test('inline landing scripts parse',()=>{
 new vm.Script(script);
 for(const file of ['landing.html','kl.html','kampar.html','papar.html']){
 for(const m of read(file).matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 }
});
test('rules allow location visitor totals and existing shared game totals only',()=>{
 const r=JSON.parse(read('database.rules.json')).rules.counters.$counter;
 const regex=new RegExp(r['.write'].slice(r['.write'].indexOf('/^')+1,r['.write'].indexOf('$/')+1));
 for(const key of ['visitors','cari_kenali','cari_perbezaan','tekan_jawab','teka_cari_kata','kl_visitors','kampar_visitors','papar_visitors'])assert.ok(regex.test(key));
 for(const key of ['kl_cari_kenali','kampar_tekan_jawab','papar_teka_cari_kata','other_visitors'])assert.ok(!regex.test(key));
 assert.match(r['.validate'],/newData.val\(\) == data.val\(\) \+ 1/);
});
