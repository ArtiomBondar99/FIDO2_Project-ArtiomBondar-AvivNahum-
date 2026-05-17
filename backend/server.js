const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require("@simplewebauthn/server");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const {
  getUserByEmail,
  createUser,
  updateUserCounter,
  getUserById,
} = require("./db");

const app = express();
app.use(express.json());
app.use(cookieParser());

const CLIENT_URL = "http://localhost:5173";
const RP_ID = "localhost";

app.use(cors({ origin: CLIENT_URL, credentials: true }));

app.get("/init-register", async (req, res) => {
  try {
    const email = req.query.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ error: "Please enter your email" });
    }

    if (getUserByEmail(email) != null) {
      return res.status(400).json({
        error: "User already exists. Please use Log In instead.",
      });
    }

    const options = await generateRegistrationOptions({
      rpID: RP_ID,
      rpName: "My-app",
      userName: email,
      userDisplayName: email,

      attestationType: "none",

      authenticatorSelection: {
        authenticatorAttachment: "platform",
        residentKey: "preferred",
        userVerification: "preferred",
      },
    });

    res.cookie(
      "regInfo",
      JSON.stringify({
        userId: options.user.id,
        email,
        challenge: options.challenge,
      }),
      {
        httpOnly: true,
        maxAge: 60000,
        sameSite: "lax",
        secure: false,
      }
    );

    return res.json(options);
  } catch (err) {
    console.error("init-register error:", err);
    return res.status(500).json({ error: err.message });
  }
});

app.post("/verify-register", async (req, res) => {
  try {
    if (!req.cookies.regInfo) {
      return res.status(400).json({ error: "Registration info not found" });
    }

    const regInfo = JSON.parse(req.cookies.regInfo);

    const verification = await verifyRegistrationResponse({
      response: req.body,
      expectedChallenge: regInfo.challenge,
      expectedOrigin: CLIENT_URL,
      expectedRPID: RP_ID,
    });

    if (!verification.verified) {
      return res.status(400).json({
        verified: false,
        error: "Registration verification failed",
      });
    }

    const registrationInfo = verification.registrationInfo;

    createUser(regInfo.userId, regInfo.email, {
      id:
        registrationInfo.credential?.id ||
        registrationInfo.credentialID,

      publicKey:
        registrationInfo.credential?.publicKey ||
        registrationInfo.credentialPublicKey,

      counter:
        registrationInfo.credential?.counter ||
        registrationInfo.counter ||
        0,

      deviceType: registrationInfo.credentialDeviceType,
      backedUp: registrationInfo.credentialBackedUp,
      transports: req.body.response?.transports || req.body.transports || [],
    });

    res.clearCookie("regInfo", {
      sameSite: "lax",
      secure: false,
    });

    console.log("USER REGISTERED:", regInfo.email);

    return res.json({
      verified: true,
      message: `Successfully registered ${regInfo.email}`,
    });
  } catch (err) {
    console.error("verify-register error:", err);
    return res.status(400).json({ error: err.message });
  }
});

app.get("/init-auth", async (req, res) => {
  try {
    const email = req.query.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ error: "Please enter your email" });
    }

    const user = getUserByEmail(email);

    if (user == null) {
      return res.status(400).json({
        error: "No user for this email. Please sign up first.",
      });
    }

    const options = await generateAuthenticationOptions({
      rpID: RP_ID,
      allowCredentials: [
        {
          id: user.passKey.id,
          type: "public-key",
          transports: user.passKey.transports || [],
        },
      ],
      userVerification: "preferred",
    });

    res.cookie(
      "authInfo",
      JSON.stringify({
        userId: user.id,
        challenge: options.challenge,
      }),
      {
        httpOnly: true,
        maxAge: 60000,
        sameSite: "lax",
        secure: false,
      }
    );

    return res.json(options);
  } catch (err) {
    console.error("init-auth error:", err);
    return res.status(500).json({ error: err.message });
  }
});

app.post("/verify-auth", async (req, res) => {
  if (!req.cookies.authInfo) {
    return res.status(400).json({ error: "Authentication info not found" });
  }

  const authInfo = JSON.parse(req.cookies.authInfo);

  if (!authInfo) {
    return res.status(400).json({ error: "Authentication info not found" });
  }

  const user = getUserById(authInfo.userId);
  if (user == null || user.passKey.id != req.body.id) {
    return res.status(400).json({ error: "Invalid user" });
  }

  const verification = await verifyAuthenticationResponse({
    response: req.body,
    expectedChallenge: authInfo.challenge,
    expectedOrigin: CLIENT_URL,
    expectedRPID: RP_ID,
    authenticator: {
      credentialID: user.passKey.id,
      credentialPublicKey: user.passKey.publicKey,
      counter: user.passKey.counter,
      transports: user.passKey.transports,
    },
  });

  if (verification.verified) {
    updateUserCounter(user.id, verification.authenticationInfo.newCounter);
    res.clearCookie("authInfo");
    // Save user in a session cookie
    return res.json({ verified: verification.verified });
  } else {
    return res
      .status(400)
      .json({ verified: false, error: "Verification failed" });
  }
});

if (require.main === module) {
  app.listen(3000, () => {
    console.log("Server is running on http://localhost:3000");
  });
}

module.exports = app;
