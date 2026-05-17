const request = require("supertest");
const assert = require("assert");
const app = require("../server");

describe("FIDO2 / WebAuthn server tests", function () {
  it("should fail login when user does not exist", async function () {
    const res = await request(app)
      .get("/init-auth")
      .query({ email: "missing@example.com" });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error.includes("No user"), true);
  });

  it("should fail registration when email is missing", async function () {
    const res = await request(app).get("/init-register");

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });

  it("should return registration options for a new user", async function () {
    const res = await request(app)
      .get("/init-register")
      .query({ email: "test-options@example.com" });

    assert.strictEqual(res.status, 200);
    assert.ok(res.body.challenge);
    assert.ok(res.body.rp);
    assert.ok(res.body.user);
  });

  it("should fail registration verification without registration cookie", async function () {
    const res = await request(app)
      .post("/verify-register")
      .send({
        id: "fake-credential-id",
        rawId: "fake-credential-id",
        type: "public-key",
        response: {
          clientDataJSON: "fake-client-data",
          attestationObject: "fake-attestation-object",
        },
      });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });

  it("should fail authentication verification without auth cookie", async function () {
    const res = await request(app)
      .post("/verify-auth")
      .send({
        id: "fake-credential-id",
        rawId: "fake-credential-id",
        type: "public-key",
        response: {
          clientDataJSON: "fake-client-data",
          authenticatorData: "fake-authenticator-data",
          signature: "fake-signature",
          userHandle: "fake-user",
        },
      });

    assert.strictEqual(res.status, 400);
    assert.ok(res.body.error);
  });
});
