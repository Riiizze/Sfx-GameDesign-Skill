// Studi dengar, sumber sepenuhnya sintetis. Jalankan dari akar repo dengan Node.
// Tanpa argumen untuk memeriksa WAV, atau beri nama file WAV baru untuk merender.
import {readFileSync, writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {encodePCM, db} from '../../scripts/release-wav.mjs';

const rate = 48000, slot = 3 * rate, hit = 1.6;
const layer = () => new Float64Array(slot);
const swell = layer(), lock = layer(), crash = layer(), cancel = layer();
const tau = 2 * Math.PI, {sin, exp} = Math;
let seed = 415;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function fade(t, from, to) {
  const u = Math.max(0, Math.min(1, (t-from)/(to-from)));
  return u*u*(3-2*u);
}
function add(track, at, duration, fn) {
  const start = Math.round(at*rate), end = Math.min(slot, start+Math.round(duration*rate));
  for (let i=start; i<end; ++i) {
    const t = (i-start)/rate;
    track[i] += fn(t) * (1-fade(t, duration*0.86, duration));
  }
}
// Dua filter lolos rendah pada derau yang sama menyisakan satu pita frekuensi.
function wash(track, at, duration, lo, hi, envelope) {
  const slow = 1-exp(-tau*lo/rate), fast = 1-exp(-tau*hi/rate);
  let a=0, b=0;
  add(track, at, duration, t => {
    const x = rand()*2-1;
    a += (x-a)*slow;
    b += (x-b)*fast;
    return (b-a)*envelope(t);
  });
}
function glide(track, at, duration, f0, f1, decay, level, attack=0.003) {
  add(track, at, duration, t => {
    const phase = f1*t + (f0-f1)*decay*(1-exp(-t/decay));
    return sin(tau*phase)*level*fade(t,0,attack)*exp(-4*t/duration);
  });
}

// Air naik, riak kecil, lalu tanda area terkunci.
wash(swell, .04, 1.95, 48, 370, t => fade(t,0,.6)*(.78+.26*sin(11*t)+.38*t));
wash(swell, .08, 1.9, 390, 3200, t => fade(t,0,.27)*(.17+.24*t+.075*sin(19*t)));
wash(swell, .13, .66, 1900, 7900, t => .21*sin(Math.PI*t/.66)**3);
glide(swell, .10, .82, 350, 82, .04, .29);
for (const [at,f] of [[.16,660],[.23,990],[.42,1320]]) {
  glide(swell, at, .82, f*1.03, f, .016, .088);
  glide(swell, at, .32, f*2.73, f*2.71, .015, .024);
}
for (let n=0;n<70;n++) {
  const f = 370+rand()*1300;
  glide(swell, .12+rand()*1.39, .02+rand()*.06, f, f*1.64, .018, .017+rand()*.036);
}
glide(lock, 1.04, .18, 480, 1340, .032, .18);
glide(lock, 1.13, .33, 1810, 1760, .01, .13);
wash(lock, 1.13, .09, 2100, 8100, t => .48*exp(-60*t));

// Satu hasil dengan artikulasi pendek, bobot, buih dan tetesan yang makin jarang.
wash(crash, hit, .12, 620, 9000, t => .98*exp(-40*t));
glide(crash, hit, .72, 213, 57, .042, .79, .001);
glide(crash, hit+.004, .38, 386, 128, .03, .34);
wash(crash, hit, 1.18, 39, 560, t => 3.8*exp(-4.2*t));
wash(crash, hit+.024, 1.24, 390, 5100, t => .91*fade(t,0,.03)*exp(-3.9*t));
for (let n=0;n<106;n++) {
  const t = .04+rand()**2*.98, f=450+rand()*2350;
  glide(crash, hit+t, .035+rand()*.13, f, f*1.52, .017, .077*exp(-1.5*t));
}
glide(cancel, .94, .49, 640, 170, .085, .114, .025);
wash(cancel, .94, .48, 255, 2300, t => .27*fade(t,0,.06)*exp(-6*t));

const mix = new Float64Array(slot*3);
for (let i=0;i<slot;i++) {
  const t = i/rate;
  const bed = swell[i]*(1-fade(t,1.57,hit));
  mix[i] = bed+lock[i]+crash[i];
  mix[slot+i] = bed*(1-.87*fade(t,1.26,1.4))+lock[i]+crash[i];
  mix[2*slot+i] = swell[i]*(1-fade(t,.94,1.05))+cancel[i];
}
const peak = mix.reduce((p,x) => Math.max(p, Math.abs(x)),0);
const pcm = encodePCM([mix.map(x => x*.55/peak)]);
const part = (n, from, to) => pcm.subarray(44+2*(n*slot+Math.round(from*rate)),44+2*(n*slot+Math.round(to*rate)));
assert.deepEqual(part(0,0,1.26),part(1,0,1.26));
assert.deepEqual(part(0,hit,3),part(1,hit,3));
assert.deepEqual(part(0,0,.94),part(2,0,.94));
assert.ok(part(2,hit,3).every(byte => byte===0));
function before(n) {
  const b = part(n,1.46,1.56);
  let sum = 0;
  for (let i=0;i<b.length;i+=2) sum += (b.readInt16LE(i)/32768)**2;
  return db(Math.sqrt(sum/(b.length/2)));
}
assert.ok(before(0)-before(1)>15);
const out = process.argv[2];
if (out) writeFileSync(out,pcm,{flag:'wx'});
else assert.ok(readFileSync(new URL('./gelombang-abc.wav',import.meta.url)).equals(pcm));
console.log({peakDbfs:db(.55*32766/32768), beforeDbfs:[before(0),before(1)], seconds:mix.length/rate});
