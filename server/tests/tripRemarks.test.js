import assert from "node:assert/strict";
import { test } from "node:test";
import mongoose from "mongoose";
import Trip from "../db/models/Vehicle-Model/trip.model.js";
import User from "../db/models/User-Model/user.model.js";
import { addTripRemark } from "../controllers/tripRemarks.controller.js";

const tripId = new mongoose.Types.ObjectId().toString();
const factoryId = new mongoose.Types.ObjectId();
const authorId = new mongoose.Types.ObjectId();
const account = {
  _id: authorId,
  name: "Security Operator",
  role: "user",
  workLocation: "atGate",
  status: "active",
  factory: { _id: factoryId, name: "2060" },
  siteId: { name: "Security" },
  blockId: { name: "Gate 1" },
};

async function invoke(t, { body = { text: "Documents pending" }, id = tripId, user = account, matchedCount = 1 } = {}) {
  const writes = [];
  const query = {
    select() { return this; },
    populate() { return this; },
    then(resolve, reject) { return Promise.resolve(user).then(resolve, reject); },
  };
  t.mock.method(User, "findById", (id) => { assert.equal(id, authorId); return query; });
  t.mock.method(Trip, "updateOne", async (...args) => { writes.push(args); return { matchedCount }; });
  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; },
  };
  await addTripRemark({ params: { tripId: id }, body, userId: authorId }, response);
  return { response, writes };
}

for (const [workLocation, department] of [["atGate", "Security"], ["storeSite", "Store"], ["dispatchSite", "Dispatch"]]) {
  test(`${department} can append a shared remark without changing workflow fields`, async (t) => {
    const { response, writes } = await invoke(t, { user: { ...account, workLocation } });
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.remark.department, department);
    assert.equal(writes.length, 1);
    const [filter, update, options] = writes[0];
    assert.equal(filter._id, tripId);
    assert.deepEqual(filter.$or, [{ sourceFactoryId: factoryId }, { destinationFactoryId: factoryId }, { currentFactoryId: factoryId }]);
    assert.deepEqual(Object.keys(update), ["$push"]);
    assert.deepEqual(Object.keys(update.$push), ["remarks"]);
    assert.deepEqual(options, { runValidators: true, timestamps: false });
    assert.equal(update.$push.remarks, response.body.remark);
    assert.equal(response.body.remark.authorName, account.name);
    assert.equal(response.body.remark.factoryName, "2060");
    assert.equal(response.body.remark.blockName, "Gate 1");
    assert.ok(response.body.remark.createdAt instanceof Date);
  });
}

test("author and location cannot be forged in the request", async (t) => {
  const { response } = await invoke(t, {
    body: { text: "  Documents pending  ", authorName: "Fake", department: "Dispatch", factoryId: new mongoose.Types.ObjectId(), createdAt: "2000-01-01" },
  });
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.remark.text, "Documents pending");
  assert.equal(response.body.remark.authorId, authorId);
  assert.equal(response.body.remark.authorName, account.name);
  assert.equal(response.body.remark.department, "Security");
  assert.equal(response.body.remark.factoryId, factoryId);
});

for (const text of ["", "  \n  ", "a".repeat(1001), null, 42, { $ne: "" }]) {
  test(`rejects invalid remark text: ${JSON.stringify(text).slice(0, 45)}`, async (t) => {
    const { response, writes } = await invoke(t, { body: { text } });
    assert.equal(response.statusCode, 400);
    assert.equal(writes.length, 0);
  });
}

test("accepts a 1000-character remark", async (t) => {
  const { response } = await invoke(t, { body: { text: "a".repeat(1000) } });
  assert.equal(response.statusCode, 201);
});

test("invalid trip ID returns 400 before any database write", async (t) => {
  const { response, writes } = await invoke(t, { id: "not-an-id" });
  assert.equal(response.statusCode, 400);
  assert.equal(writes.length, 0);
});

test("unrelated factory cannot add a remark", async (t) => {
  const { response, writes } = await invoke(t, { matchedCount: 0 });
  assert.equal(response.statusCode, 404);
  assert.equal(writes.length, 1);
  assert.equal(response.body.remark, undefined);
});

for (const patch of [null, { isBlocked: true }, { isDeleted: true }, { status: "inactive" }, { role: "executive" }, { role: "admin" }, { workLocation: "pickupSite" }, { factory: null }]) {
  test(`rejects unauthorized account: ${JSON.stringify(patch)}`, async (t) => {
    const { response, writes } = await invoke(t, { user: patch === null ? null : { ...account, ...patch } });
    assert.equal(response.statusCode, 403);
    assert.equal(writes.length, 0);
  });
}

test("save failure returns a retryable error without reporting success", async (t) => {
  t.mock.method(User, "findById", () => { throw new Error("Database unavailable"); });
  t.mock.method(console, "error", () => {});
  const response = { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  await addTripRemark({ params: { tripId }, body: { text: "A note" } }, response);
  assert.equal(response.statusCode, 500);
  assert.equal(response.body.remark, undefined);
});

test("existing trips need no remarks and new entries are validated", () => {
  const trip = new Trip({ vehicleId: new mongoose.Types.ObjectId(), type: "external_delivery" });
  assert.deepEqual(trip.remarks.toObject(), []);
  assert.equal(trip.validateSync(), undefined);
  trip.remarks.push({ text: "  Verified  ", authorId, authorName: account.name, department: "Security", factoryId });
  assert.equal(trip.validateSync(), undefined);
  assert.equal(trip.remarks[0].text, "Verified");
  assert.ok(trip.remarks[0]._id);
  trip.remarks[0].department = "Other";
  assert.ok(trip.validateSync().errors["remarks.0.department"]);
});


test("Mongoose applies remark validation without adding workflow timestamps", async (t) => {
  let persisted;
  t.mock.method(Trip.collection, "updateOne", async (filter, update) => {
    persisted = { filter, update };
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
  });
  const remark = { text: "  Documents checked  ", authorId, authorName: account.name, department: "Security", factoryId };
  await Trip.updateOne({ _id: tripId }, { $push: { remarks: remark } }, { runValidators: true, timestamps: false });
  assert.deepEqual(Object.keys(persisted.update), ["$push"]);
  assert.equal(persisted.update.$push.remarks.text, "Documents checked");
  assert.ok(persisted.update.$push.remarks.createdAt instanceof Date);
  assert.equal(persisted.update.$set, undefined);
  assert.equal(persisted.update.$setOnInsert, undefined);
  await assert.rejects(
    Trip.updateOne({ _id: tripId }, { $push: { remarks: { ...remark, text: "a".repeat(1001) } } }, { runValidators: true, timestamps: false }),
    /longer than the maximum allowed length/,
  );
});
