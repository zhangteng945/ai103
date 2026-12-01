/**
 * node --test js/account-auth.access.test.js
 * exams 含 * 时应开通全部题库（含 AZ-305、DVA-C02）；单独勾选只开通勾中的科。
 */
var { test } = require("node:test");
var assert = require("node:assert/strict");

function Storage() { this._ = {}; }
Storage.prototype.getItem = function (k) { return Object.prototype.hasOwnProperty.call(this._, k) ? this._[k] : null; };
Storage.prototype.setItem = function (k, v) { this._[k] = String(v); };
Storage.prototype.removeItem = function (k) { delete this._[k]; };
Storage.prototype.key = function (i) { return Object.keys(this._)[i] || null; };
Object.defineProperty(Storage.prototype, "length", { get: function () { return Object.keys(this._).length; } });

var ls = new Storage();
global.Storage = Storage;
global.localStorage = ls;
global.sessionStorage = new Storage();
global.window = global;
global.navigator = { userAgent: "test" };
global.document = {
  readyState: "loading",
  documentElement: { classList: { add: function () {} } },
  body: { classList: { add: function () {}, toggle: function () {} }, appendChild: function () {} },
  head: { appendChild: function () {} },
  getElementById: function () { return null; },
  querySelector: function () { return null; },
  addEventListener: function () {},
  createElement: function () { return { style: {}, appendChild: function () {}, setAttribute: function () {}, classList: { add: function () {}, toggle: function () {} } }; },
};
global.confirm = function () { return true; };
global.location = { reload: function () {} };
global.CustomEvent = function (type, init) { this.type = type; this.detail = init && init.detail; };
document.dispatchEvent = function () {};

ls.setItem("itcert_account_session_v1", JSON.stringify({
  access: "tok", refresh: "ref", exp: Date.now() + 3600 * 1000,
  user: { id: "user-1", email: "stu@ai103.local", expires_at: null, exams: ["ai103"], role: "student" },
}));

global.__ITCERT_ACCOUNT__ = {
  enabled: true,
  apiBase: "https://example.test",
  anonKey: "anon",
  protectedBanks: true,
  emailDomain: "ai103.local",
  deviceLimit: false,
  allowOfflineCachedLogin: true,
};
global.__AI103_SUPABASE__ = { url: "https://example.test", anonKey: "anon" };
global.fetch = async function () { throw new Error("fetch disabled in access tests"); };

global.ITCERT_PROGRESS = require("./progress-core.js");
require("./exam-registry.js");
require("./account-auth.js");

var ALL = ["ai103", "dop-c02", "dp-700", "dp-420", "az305", "dva-c02", "scs-c03"];

function setUser(exams, role) {
  var st = global.ITCERT_SYNC._state;
  st.session = st.session || { user: {} };
  st.session.user = {
    id: "user-1",
    email: "stu@ai103.local",
    expires_at: null,
    exams: exams,
    role: role == null ? "student" : role,
  };
}

function can(id) {
  return global.AI103Auth.canAccessExam(id);
}

function accessMap() {
  var out = {};
  ALL.forEach(function (id) { out[id] = can(id); });
  return out;
}

test("管理员可访问全部题库，不依赖 exams 列表", function () {
  setUser(["ai103"], "admin");
  ALL.forEach(function (id) { assert.equal(can(id), true, id); });
});

test("exams 含 * 时开通全部题库，包括 AZ-305、DVA-C02 和 SCS-C03", function () {
  setUser(["*"], "student");
  ALL.forEach(function (id) { assert.equal(can(id), true, id); });
  setUser(["ai103", "*"], "student");
  assert.equal(can("az305"), true);
  assert.equal(can("dva-c02"), true);
  assert.equal(can("scs-c03"), true);
  assert.equal(can("dp-700"), true);
});

test("单独勾选只开通勾中的科", function () {
  setUser(["ai103"], "student");
  assert.deepEqual(accessMap(), {
    ai103: true, "dop-c02": false, "dp-700": false, "dp-420": false, az305: false, "dva-c02": false, "scs-c03": false,
  });
  setUser(["az305"], "student");
  assert.deepEqual(accessMap(), {
    ai103: false, "dop-c02": false, "dp-700": false, "dp-420": false, az305: true, "dva-c02": false, "scs-c03": false,
  });
  setUser(["ai103", "dva-c02"], "student");
  assert.equal(can("ai103"), true);
  assert.equal(can("dva-c02"), true);
  assert.equal(can("az305"), false);
  assert.equal(can("dop-c02"), false);
  assert.equal(can("scs-c03"), false);
});

test("空或缺失 exams 不会因旧逻辑自动开通 AZ-305 / DVA-C02；未受限的 SCS-C03 与其它公开科一致", function () {
  setUser(null, "student");
  assert.equal(can("ai103"), true);
  assert.equal(can("dop-c02"), true);
  assert.equal(can("scs-c03"), true);
  assert.equal(can("az305"), false);
  assert.equal(can("dva-c02"), false);
  setUser([], "student");
  assert.equal(can("ai103"), true);
  assert.equal(can("scs-c03"), true);
  assert.equal(can("az305"), false);
  assert.equal(can("dva-c02"), false);
});
