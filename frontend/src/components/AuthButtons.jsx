import { useState } from "react";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";

const SERVER_URL = "http://localhost:3000";

function AuthButtons({ email, setModalText, setShowModal, onSuccess }) {
  const [loading, setLoading] = useState(false);

  function showModal(text) {
    if (typeof setModalText === "function") {
      setModalText(text);
      setShowModal(true);
    } else {
      alert(text);
    }
  }

  async function signup(event) {
    event.preventDefault();

    try {
      console.log("Sign Up clicked");
      console.log("email:", email);

      if (!email || !email.trim()) {
        return showModal("Please enter your email");
      }

      const cleanEmail = email.trim().toLowerCase();

      const res = await fetch(
        `${SERVER_URL}/init-register?email=${encodeURIComponent(cleanEmail)}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const options = await res.json();

      console.log("init-register status:", res.status);
      console.log("init-register response:", options);

      if (!res.ok) {
        return showModal(options.error || "Failed to start registration");
      }

      const regData = await startRegistration({ optionsJSON: options });

      console.log("registration data:", regData);

      const verify = await fetch(`${SERVER_URL}/verify-register`, {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regData),
      });

      const verifyRes = await verify.json();

      console.log("verify-register status:", verify.status);
      console.log("verify-register response:", verifyRes);

      if (!verify.ok) {
        return showModal(verifyRes.error || "Failed to verify registration");
      }

      if (verifyRes.verified) {
        return showModal(
          verifyRes.message || `Successfully registered ${cleanEmail}`
        );
      }

      return showModal("Failed to register");
    } catch (err) {
      console.log("Registration error:", err);
      return showModal("Registration failed: " + err.message);
    }
  }

  async function login(event) {
    event.preventDefault();

    if (loading) return;

    try {
      setLoading(true);

      console.log("Log In clicked");
      console.log("email:", email);

      if (!email || !email.trim()) {
        return showModal("Please enter your email");
      }

      const cleanEmail = email.trim().toLowerCase();

      const res = await fetch(
        `${SERVER_URL}/init-auth?email=${encodeURIComponent(cleanEmail)}`,
        {
          method: "GET",
          credentials: "include",
        }
      );

      const options = await res.json();

      console.log("init-auth status:", res.status);
      console.log("init-auth response:", options);

      if (!res.ok) {
        return showModal(options.error || "Failed to start login");
      }

      const authData = await startAuthentication({
        optionsJSON: options,
      });

      console.log("auth data:", authData);

      const verify = await fetch(`${SERVER_URL}/verify-auth`, {
        credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(authData),
      });

      const verifyRes = await verify.json();

      console.log("verify-auth status:", verify.status);
      console.log("verify-auth response:", verifyRes);

      if (!verify.ok) {
        return showModal(verifyRes.error || "Failed to verify login");
      }

      if (verifyRes.verified) {
        setShowModal(false);
        onSuccess(authData);
        return;
      }

      return showModal("Failed to log in");
    } catch (err) {
      console.log("Login error:", err);

      if (err.name === "NotAllowedError") {
        return showModal(
          "Login was cancelled, timed out, or no matching passkey was found."
        );
      }

      if (err.name === "AbortError") {
        return showModal("Login was cancelled because another login attempt started.");
      }

      return showModal("Login failed: " + err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button type="button" onClick={signup} disabled={loading}>
        Sign Up
      </button>

      <button type="button" onClick={login} disabled={loading}>
        Log In
      </button>
    </>
  );
}

export default AuthButtons;