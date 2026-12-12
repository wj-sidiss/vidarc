// lib/yuz-krop.js: yuz takibi birim testleri. Python/mediapipe gerekmez.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const YK = require("../lib/yuz-krop");

test("cropXFiltre: merkez hizalama (cx=0.5) ve sinir klipleme", () => {
  const expr = YK.cropXFiltre([{t:0,cx:0.5},{t:5,cx:0.5}], 1920, 1080, 607);
  // 1920-607=1313; cx=0.5 -> (0.5*1920 - 607/2) = 656
  assert.match(expr, /65[67]/, "merkez krop X 656-657 olmali: " + expr);
  assert.match(expr, /max\(0,min\(1313/, "sinir kliplendi: " + expr);
});

test("cropXFiltre: sol yuz (cx=0.1) -> max(0,...) kliplemesiyle klipler", () => {
  const expr = YK.cropXFiltre([{t:0,cx:0.1}], 1920, 1080, 607);
  // cx=0.1 -> 0.1*1920 - 303 = -111 -> max(0,...) = 0
  assert.match(expr, /max\(0,/, "max(0,...) klipler: " + expr);
});

test("cropXFiltre: sag yuz (cx=0.9) -> X maksimum", () => {
  const expr = YK.cropXFiltre([{t:0,cx:0.9}], 1920, 1080, 607);
  // 0.9*1920 - 607/2 = 1728 - 303 = 1425; klip 1313'e
  assert.match(expr, /1313/, "sag yuz X 1313'e klipler: " + expr);
});

test("cropXFiltre: birden fazla keyframe piecewise-linear expr uretir", () => {
  const pts = [{t:0,cx:0.5},{t:1,cx:0.3},{t:2,cx:0.7}];
  const expr = YK.cropXFiltre(pts, 1920, 1080, 607);
  assert.match(expr, /lt\(t,/, "piecewise-linear: " + expr);
});

test("hazirMi: false ya da null doner (mediapipe yuklu degil)", () => {
  const h = YK.hazirMi();
  assert.ok(h === false || h === null, "mediapipe yuklu olmamali: " + h);
});

test("takipCalistir: mediapipe yokken null doner", () => {
  const r = YK.takipCalistir("hayalet.mp4", 0, 5);
  assert.equal(r, null, "mediapipe yok -> null");
});
