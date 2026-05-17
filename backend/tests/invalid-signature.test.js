const request = require("supertest");
const assert = require("assert");
const proxyquire = require("proxyquire");

describe("Negative security tests - invalid signature", function () {
  let app;

  beforeEach(function () {
    delete require.cache[require.resolve("../db")];

    app = proxyquire("../server", {
      "@simplewebauthn/server": {
        generateRegistrationOptions: async () => ({
          challenge: "register-challenge",
          user: {
            id: "user-123",
            name: "bad-signature@example.com",
            displayName: "bad-signature@example.com",
          },
          rp: {
            id: "localhost",
            name: "My-app",
          },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }],
          timeout: 60000,
        }),

        verifyRegistrationResponse: async () => ({
          verified: true,
          registrationInfo: {
            credentialID: "credential-123",
            credentialPublicKey: Buffer.from("fake-public-key"),
            counter: 0,
            credentialDeviceType: "singleDevice",
            credentialBackedUp: false,
          },
        }),

        generateAuthenticationOptions: async () => ({
          challenge: "auth-challenge",
          rpID: "localhost",
          allowCredentials: [
            {
              id: "credential-123",
              type: "public-key",
              transports: ["internal"],
            },
          ],
          timeout: 60000,
        }),

        verifyAuthenticationResponse: async () => ({
          verified: false,
        }),
      },
    });
  });

  it("should reject authentication when signature is invalid", async function () {
    const agent = request.agent(app);

    const initRegisterRes = await agent
      .get("/init-register")
      .query({ email: "bad-signature@example.com" });

    assert.strictEqual(initRegisterRes.status, 200);

    const verifyRegisterRes = await agent
      .post("/verify-register")
      .send({
        id: "credential-123",
        rawId: "credential-123",
        type: "public-key",
        response: {
          clientDataJSON: "fake-client-data",
          attestationObject: "fake-attestation-object",
          transports: ["internal"],
        },
      });

    assert.strictEqual(verifyRegisterRes.status, 200);
    assert.strictEqual(verifyRegisterRes.body.verified, true);

    const initAuthRes = await agent
      .get("/init-auth")
      .query({ email: "bad-signature@example.com" });

    assert.strictEqual(initAuthRes.status, 200);

    const verifyAuthRes = await agent
      .post("/verify-auth")
      .send({
        id: "credential-123",
        rawId: "credential-123",
        type: "public-key",
        response: {
          clientDataJSON: "tampered-client-data",
          authenticatorData: "tampered-authenticator-data",
          signature: "fake-invalid-signature",
          userHandle: "user-123",
        },
      });

    assert.strictEqual(verifyAuthRes.status, 400);
    assert.strictEqual(verifyAuthRes.body.verified, false);
    assert.strictEqual(verifyAuthRes.body.error, "Verification failed");
  });
});
