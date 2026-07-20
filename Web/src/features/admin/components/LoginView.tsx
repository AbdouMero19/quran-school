"use client";

import { FormEvent, useState } from "react";

import { supabase } from "@/lib/supabase";

export function LoginView({
  error,
  isLoading,
  notice,
  setError,
}: {
  error: string;
  isLoading: boolean;
  notice: string;
  setError: (message: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (signInError) {
      setError(signInError.message);
    }

    setIsSubmitting(false);
  };

  return (
    <main className="auth-page">
      <form className="auth-panel form" onSubmit={handleSubmit}>
        <div>
          <h1 className="brand-title">Quran School Admin</h1>
          <p className="muted">Sign in with a director or admin account.</p>
        </div>
        {notice ? <div className="notice">{notice}</div> : null}
        {error ? <div className="notice error">{error}</div> : null}
        {isLoading ? <div className="notice">Checking your session...</div> : null}
        <label className="field">
          <span>Email</span>
          <input
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </label>
        <label className="field">
          <span>Password</span>
          <input
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </label>
        <button className="button" disabled={isSubmitting} type="submit">
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </main>
  );
}
