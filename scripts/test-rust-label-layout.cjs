const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

// Exercise the shipped renderer, not the older Electron source tree.
const dir = require('node:path').resolve(__dirname,'../rust-app/frontend/assets');
const bundle = fs.readFileSync(require('node:path').join(dir,fs.readdirSync(dir).find(n => /^index-.*\.js$/.test(n))), 'utf8');
const start = bundle.indexOf('const w=ru(_);f.font=w.font');
const end = bundle.indexOf('}else _.type==="custom"', start);
assert(start >= 0 && end > start, 'native label drawing contract');
const draw = vm.runInNewContext('(function(f,_,y,ru,hR,pR,mR,bE,Z0,x){' + bundle.slice(start, end) + '})');

for (const align of ['left', 'center', 'right']) {
  for (const count of [1, 2, 3]) {
    test(`native ${count}-line label starts at the top, ${align} aligned`, () => {
      const calls = [], rect = { x: 20, y: 30, w: 160, h: 100 };
      const style = { font: '10px sans-serif', lineHeight: 14 };
      draw({}, { text_alignment: align }, rect, () => style,
        v => v.text_alignment, () => Array.from({ length: count }, (_, i) => i),
        () => 3, (ctx, line, x, y, options) => calls.push({ x, y, align: options.align }),
        value => value, false);
      // The first line occupies the first line box, independently of control height.
      assert.equal(calls[0].y - 3, rect.y + style.lineHeight / 2);
      assert.equal(calls[0].x, align === 'left' ? 20 : align === 'right' ? 180 : 100);
      for (let i = 1; i < calls.length; i++) assert.equal(calls[i].y - calls[i - 1].y, 14);
      assert(calls.every(c => c.align === align));
    });
  }
}

test('anchors position the control without implicitly centering its text', () => {
  const a=bundle.indexOf('function hR(o){'),b=bundle.indexOf('function bE(',a);
  const align=vm.runInNewContext('('+bundle.slice(a,b)+')',{l0:{center:'center',top_right:'right'}});
  assert.equal(align({anchor_from:'center',anchor_to:'top_right'}),'left');
  assert.equal(align({text_alignment:'right'}),'right');
});
