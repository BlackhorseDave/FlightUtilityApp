// Run with node --test tests/flight.test.cjs from the project root.
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const c = vm.createContext({window: {}});
vm.runInContext(fs.readFileSync("lib/mgrs.js", "utf8"), c);
const app = fs.readFileSync("app.js", "utf8");
assert.ok(app.includes("\nwireTheme();"));
vm.runInContext(app.split("\nwireTheme();")[0], c);

test("time, arithmetic precedence and errors", () => {
  for (const [expr,value] of [["1:30+0:45",2.25],["1:90",2.5],["2+3×4",14],["1:00−2:30",-1.5],[".5×3",1.5]]) {
    assert.equal(c.evaluateDurationExpression(expr).resultHours, value);
  }
  assert.equal(c.decimalHoursToHhmm(-1.5),"-1:30");
  assert.throws(()=>c.evaluateDurationExpression("3÷0"),/zero/);
  assert.throws(()=>c.evaluateDurationExpression("1:2:3"));
});

test("100 L and reverse conversion from all fuel units", () => {
  for (const [fuel,kg] of Object.entries({"Jet A":80, Avgas:72, "Regular Gasoline":74, Diesel:84})) {
    const v = c.convertFuelValues("Litres",100,fuel);
    assert.equal(v.Kilograms, kg);
    for (const [unit,n] of Object.entries(v)) {
      assert.ok(Math.abs(c.convertFuelValues(unit,n,fuel).Litres - 100) < 1e-8);
    }
  }
});

test("reference grids, zone boundaries and copy formats", () => {
  for (const [lat,lon,mgrs] of [[49.9,-97.14,"14UPA3357329171"],[84,10,"33XVP4172130624"],
    [84,22,"35XMP4172130624"],[84,35,"37XDP5335629713"],[74.40269453330177,-76.33118905887049,"18XVH6005057411"],
    [0,-180,"1NAA6602100000"],[45,180,"60TYQ3644687329"],[-80,0,"31CDM4186716915"]]) {
    const out = c.formatCoordinateOutputs(lat,lon);
    assert.equal(out.mgrs,mgrs);
    for (const input of [...out.utm.split(" | "),out.mgrs,out.decimalDegrees,out.degreesDecimalMinutes,out.degreesMinutesSeconds,out.compactAviationDms]) {
      const p = c.parseCoordinateText(input);
      assert.ok(Math.abs(p.latitudeDd-lat)<0.00002, input);
      assert.ok(Math.abs(p.longitudeDd-lon)<0.0001, input);
    }
  }
});

test("a decimal point is never a degrees/minutes separator", () => {
  for (const input of ["49.50°N 097.15°W", "N49.50° W097.15°", "49.50°, -97.15°", "49.50N 097.15W"]) {
    const p=c.parseCoordinateText(input);
    assert.equal(p.detectedFormat,"Decimal Degrees");
    assert.equal(p.latitudeDd,49.5);
    assert.equal(p.longitudeDd,-97.15);
  }
  for (const input of ["49°30′N 097°15′W","N49 30 W097 15","49:30:00N 097:15:00W","4930N 09715W","493000N 0971500W"]) {
    const p=c.parseCoordinateText(input);
    assert.equal(p.latitudeDd,49.5);
    assert.equal(p.longitudeDd,-97.25);
  }
  for (const input of ["49°-30N 097°-15W","49AB30N 097AB15W","49.5.2N 097.1.2W"]) {
    assert.throws(()=>c.parseCoordinateText(input));
  }
});

test("invalid coordinates still fail", () => {
  for (const bad of ["91 0","0 181","12 23 34","32X 500000 9000000","34XEU1166928195","1N 166000 0","60N 834000 0","45°61'N 090°00'W"]) {
    assert.throws(()=>c.parseCoordinateText(bad),undefined,bad);
  }
});

test("packaging and cache agree", () => {
  const worker = fs.readFileSync("sw.js","utf8");
  assert.ok(app.includes(worker.match(/const CACHE_NAME = "([^"]+)"/)[1]));
  assert.equal(fs.readFileSync("www/sw.js","utf8"),worker);
  for(const [,file] of worker.matchAll(/"\.\/([^"]+)"/g)) {
    assert.deepEqual(fs.readFileSync("www/"+file),fs.readFileSync(file));
  }
});

test("home screen icons are cached PNGs at their declared sizes", () => {
  const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
  const worker = fs.readFileSync("sw.js", "utf8");
  const icons = [...manifest.icons, {src:"icons/apple-touch-icon.png", sizes:"180x180"}];
  for (const {src, sizes} of icons) {
    assert.ok(worker.includes('"./'+src+'"'));
    const png = fs.readFileSync("www/"+src);
    assert.equal(png.subarray(0,8).toString("hex"), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16)+"x"+png.readUInt32BE(20), sizes);
  }
});
