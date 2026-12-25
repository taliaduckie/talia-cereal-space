
const vm = require('node:vm');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
// Run the actual inline script with minimal DOM and renderer doubles.
// This checks work without a CDN or GPU; it is not a browser rendering test.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
function node(dataset={}) {
 const attrs = new Map(), events = new Map();
 return {dataset, hidden:false, value:'', style:{}, open:false, innerHTML:'', children:[], handlers:events,
 classList:{toggle(){}}, addEventListener:(e,f)=>events.set(e,f),
 removeEventListener:(e)=>events.delete(e), click(){events.get('click')();}, setAttribute:(k,v)=>attrs.set(k,v), getAttribute:k=>attrs.get(k),
 removeAttribute:k=>attrs.delete(k), appendChild(x){this.children.push(x)}, insertCell(){const n=node();this.children.push(n);return n}
 };
}
function load(THREE, extras = {}){
 const ids = Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(([,id])=>[id,node()]));
 const tiers = [...html.matchAll(/data-tier="([^"]+)"/g)].map(([,tier])=>node({tier}));
 const buttons=[...html.matchAll(/data-score-sort="([^"]+)"/g)].map(([,scoreSort])=>{
   const b=node({scoreSort});b.parentElement=node();const span=node();b.querySelector=()=>span;return b;
 });
 const scoreBody = {rows:[],insertRow(){ const r=node();this.rows.push(r);return r;},append(...rows){this.rows=rows;}};
 ids['score-table'].querySelector=()=>scoreBody;
 ids['score-table'].querySelectorAll=()=>buttons;
 const window = node();
 const wrap = ids['canvas-wrap'];
 Object.assign(wrap, {clientWidth:900,clientHeight:440});
 vm.runInNewContext(script,{
   THREE, window, requestAnimationFrame: () => {},
   document:{
     getElementById:id=>ids[id],
     createElement:tag=> tag === 'canvas' ? {
       getContext:()=>({clearRect(){},fillText(){}})
     } : node(),
     querySelectorAll:()=>tiers
   },
   ...extras
 });
 return {ids,tiers,buttons,scoreBody,window};
}
for (const [name,THREE] of [['CDN missing',undefined],['WebGL creation failure',{WebGLRenderer:class {constructor(){throw Error('no WebGL');}}}]]){
 test('search and filters remain available: ' + name, () => {
 const {ids,tiers,buttons,scoreBody}=load(THREE);
 const visible=()=>scoreBody.rows.filter(r=>!r.hidden);
 const search=ids['cereal-search'];
 const query=s=>{search.value=s;search.handlers.get('input')();};
 assert.equal(ids['canvas-wrap'].hidden,true);
 assert.equal(ids['chart-controls'].hidden,false);
 assert.equal(ids['chart-search'].hidden,false);
 assert.equal(ids['score-table'].open,true);
 assert.equal(visible().length,36);
 query(' FROSTED flakes ');
 assert.deepEqual(visible().map(r=>r.children[0].textContent), ['Frosted Flakes']);
 assert.match(ids['search-result'].innerHTML,/Frosted Flakes/);
 tiers[0].click();
 assert.equal(visible().length,0);
 assert.match(ids['search-result'].innerHTML,/no cereal found/);
 assert.equal(tiers[0].getAttribute('aria-pressed'),'true');
 assert.equal(tiers[1].getAttribute('aria-pressed'),'false');
 ids['reset-filter'].click();
 assert.equal(visible().length,1);
 query('');
 assert.equal(visible().length,36);
 assert.equal(ids['search-result'].innerHTML,'');
 tiers[0].click();
 assert.equal(visible().length,4);
 buttons.at(-1).click();
 assert.deepEqual(visible().map(r=>Number(r.children.at(-1).textContent)),[4.05,3.90,3.50,2.45]);
 assert.equal(buttons.at(-1).parentElement.getAttribute('aria-sort'),'descending');
 });
}
function testResize(useObserver) {
  let camera;
  let renderer;
  let observer;
  let raycasts = [];
  const meshes = [];
  class Model {
    constructor() {
      this.position = {set(){}};
      this.scale = {set(){}};
      this.material = {};
    }
  }
  const THREE = {
    WebGLRenderer: class {
      constructor() {
        renderer = this;
        this.domElement = node();
        this.domElement.getBoundingClientRect = () => ({
          left: 10, top: 20, right: 10 + this.width, bottom: 20 + this.height,
          width: this.width, height: this.height,
        });
      }
      setSize(width, height) { Object.assign(this, {width, height}); }
      setPixelRatio() {}
      setClearColor() {}
      render() {}
    },
    PerspectiveCamera: class extends Model {
      constructor(fov, aspect) { super(); camera = this; this.aspect = aspect; this.updated = 0; }
      lookAt() {}
      updateProjectionMatrix() { this.updated++; }
    },
    Scene: class { add(){} },
    BufferGeometry: class { setFromPoints(){ return this; } },
    Raycaster: class {
      setFromCamera(mouse) { raycasts.push({...mouse}); }
      intersectObjects(){return []}
    },
    GridHelper: Model, Line: Model, Mesh: class extends Model {
      constructor() { super(); this.visible = true; meshes.push(this); }
      raycast() {}
    }, AmbientLight: Model, DirectionalLight: Model,
    Vector2: Model, Vector3: Model, LineBasicMaterial: Model, SphereGeometry: Model,
    MeshPhongMaterial: Model, CanvasTexture: Model, SpriteMaterial: Model, Sprite: Model, Color: Model,
  };
  const extras = useObserver ? {ResizeObserver: class {
    constructor(done) { this.done = done; observer = this; }
    observe(target) { this.target = target; }
    disconnect() { this.disconnected = true; }
  }} : {};
  const {ids, window} = load(THREE, extras);
  const wrap = ids['canvas-wrap'];
  const resize = useObserver ? observer.done : window.handlers.get('resize');
  if (observer) assert.equal(observer.target, wrap);

  assert.equal(renderer.width, 900);
  assert.equal(camera.aspect, 900/440);
  wrap.clientWidth = 400;
  resize();
  assert.equal(renderer.width, 400);
  assert.equal(camera.aspect, 400/440);
  assert.equal(camera.updated, 1);
  resize();
  assert.equal(camera.updated, 1);

  window.handlers.get('mousemove')({clientX:210,clientY:240});
  assert.equal(raycasts.length, 1);
  assert.equal(raycasts[0].x, 0);
  assert.equal(raycasts[0].y, 0);
  window.handlers.get('mousemove')({clientX:650,clientY:240});
  assert.equal(raycasts.length, 1);
  wrap.handlers.get('touchstart')({touches:[{clientX:210,clientY:240}],preventDefault(){}});
  wrap.handlers.get('touchend')({changedTouches:[{clientX:210,clientY:240}]});
  assert.equal(raycasts.length, 2);
  assert.equal(raycasts[1].x, 0);
  assert.equal(raycasts[1].y, 0);

  const search = ids['cereal-search'];
  const visibleSpheres = () => meshes.filter(mesh => mesh.visible).map(mesh => mesh.userData.name);
  const query = (value) => {
    search.value = value;
    search.handlers.get('input')();
  };
  assert.equal(visibleSpheres().length, 36);
  query('frosted flakes');
  assert.deepEqual(visibleSpheres(), ['Frosted Flakes']);
  assert.notEqual(meshes[0].raycast, THREE.Mesh.prototype.raycast);
  query('missing cereal');
  assert.deepEqual(visibleSpheres(), []);
  query('');
  assert.equal(visibleSpheres().length, 36);
  assert.equal(meshes[0].raycast, THREE.Mesh.prototype.raycast);

  wrap.clientWidth = 0;
  resize();
  assert.equal(renderer.width, 400);
  renderer.domElement.handlers.get('webglcontextlost')();
  if (observer) assert.equal(observer.disconnected, true);
  else assert.equal(window.handlers.has('resize'), false);
  assert.equal(wrap.hidden, true);
  query('frosted flakes');
  assert.match(ids['search-result'].innerHTML, /Frosted Flakes/);
}

test('resizing updates renderer, projection and hit coordinates', () => testResize(true));
test('window resize fallback and context-loss cleanup', () => testResize(false));
