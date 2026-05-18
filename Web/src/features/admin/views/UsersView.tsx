"use client";

import { FormEvent, useMemo, useState } from "react";

import { canCreateRole, roleLabels } from "@/lib/school";
import { supabase } from "@/lib/supabase";
import type { Profile, UserRole } from "@/lib/types";
import { DataTable } from "../components/DataTable";
import type { ActorViewProps } from "../types";

export function UsersView({
  actor,
  data,
  onCreated,
  setError,
  setNotice,
}: ActorViewProps) {
  const staff = data.profiles.filter((profile) => profile.role !== "parent");
  const parents = data.profiles.filter((profile) => profile.role === "parent");

  return (
    <div className="grid two-column">
      <section className="card">
        <h3 className="section-title">Users</h3>
        <DataTable
          emptyText="No users yet."
          headers={["Name", "Role", "Phone", "Active"]}
          rows={[...staff, ...parents].map((profile) => [
            profile.full_name,
            roleLabels[profile.role],
            profile.phone_number ?? "-",
            profile.is_active ? "Yes" : "No",
          ])}
        />
      </section>
      <section className="card">
        <h3 className="section-title">
          {actor.role === "director" ? "Add parent or staff" : "Add parent"}
        </h3>
        <UserCreateForm
          actor={actor}
          onCreated={onCreated}
          setError={setError}
          setNotice={setNotice}
        />
      </section>
    </div>
  );
}

function UserCreateForm({
  actor,
  onCreated,
  setError,
  setNotice,
}: {
  actor: Profile;
  onCreated: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const roleOptions = useMemo<UserRole[]>(
    () => (actor.role === "director" ? ["parent", "teacher", "admin"] : ["parent"]),
    [actor.role],
  );
  const [role, setRole] = useState<UserRole>(roleOptions[0]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;

    if (!token) {
      setError("Your session expired. Sign in again.");
      setIsSubmitting(false);
      return;
    }

    const response = await fetch("/api/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        email,
        fullName,
        password,
        phoneNumber,
        role,
      }),
    });
    const payload = (await response.json()) as { error?: string };

    if (!response.ok) {
      setError(payload.error ?? "Could not create user.");
      setIsSubmitting(false);
      return;
    }

    setFullName("");
    setEmail("");
    setPhoneNumber("");
    setPassword("");
    setNotice("User created successfully.");
    await onCreated();
    setIsSubmitting(false);
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Role</span>
        <select
          onChange={(event) => setRole(event.target.value as UserRole)}
          value={role}
        >
          {roleOptions.map((option) => (
            <option disabled={!canCreateRole(actor.role, option)} key={option} value={option}>
              {roleLabels[option]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Full name</span>
        <input
          onChange={(event) => setFullName(event.target.value)}
          required
          value={fullName}
        />
      </label>
      <label className="field">
        <span>Email</span>
        <input
          onChange={(event) => setEmail(event.target.value)}
          required
          type="email"
          value={email}
        />
      </label>
      <label className="field">
        <span>Phone</span>
        <input
          onChange={(event) => setPhoneNumber(event.target.value)}
          value={phoneNumber}
        />
      </label>
      <label className="field">
        <span>Temporary password</span>
        <input
          minLength={6}
          onChange={(event) => setPassword(event.target.value)}
          required
          type="password"
          value={password}
        />
      </label>
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Creating..." : "Create user"}
      </button>
    </form>
  );
}
