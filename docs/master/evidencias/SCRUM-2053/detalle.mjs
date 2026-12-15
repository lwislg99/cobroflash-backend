import fs from 'node:fs';
const l = fs.readFileSync(process.argv[2], 'utf8').split('\n').filter(Boolean).map((x) => JSON.parse(x));
for (let i = 0; i < l.length; i++) {
  if (l[i].st === 200) continue;
  console.log(`--- no-200 #${i}`);
  for (const r of l.slice(Math.max(0, i - 3), i + 4)) {
    console.log(`${r.t.slice(11, 23)} d=${r.d ? r.d.slice(17, 25) : '-'} st=${r.st} ms=${r.ms} v=${r.v ? r.v.slice(0, 9) : '-'}`);
  }
}
