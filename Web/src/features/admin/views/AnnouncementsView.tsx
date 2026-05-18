"use client";

import { FormEvent, useState } from "react";

import { supabase } from "@/lib/supabase";
import type { Audience, Profile, SchoolData } from "@/lib/types";
import { AnnouncementCard } from "../components/AnnouncementCard";
import type { ActorViewProps } from "../types";

export function AnnouncementsView({
  actor,
  data,
  onCreated,
  setError,
  setNotice,
}: ActorViewProps) {
  return (
    <div className="grid two-column">
      <section className="card">
        <h3 className="section-title">Announcements</h3>
        {data.announcements.length === 0 ? (
          <p className="empty">No announcements yet.</p>
        ) : (
          <div className="grid">
            {data.announcements.map((announcement) => (
              <AnnouncementCard
                announcement={announcement}
                data={data}
                key={announcement.id}
              />
            ))}
          </div>
        )}
      </section>
      <section className="card">
        <h3 className="section-title">Publish announcement</h3>
        <AnnouncementCreateForm
          actor={actor}
          data={data}
          onCreated={onCreated}
          setError={setError}
          setNotice={setNotice}
        />
      </section>
    </div>
  );
}

function AnnouncementCreateForm({
  actor,
  data,
  onCreated,
  setError,
  setNotice,
}: {
  actor: Profile;
  data: SchoolData;
  onCreated: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [classId, setClassId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      content: content.trim(),
      author_id: actor.id,
      target_audience: audience,
      target_class_id: audience === "specific_class" ? classId || null : null,
      is_published: true,
    });

    if (error) {
      setError(error.message);
    } else {
      setTitle("");
      setContent("");
      setNotice("Announcement published.");
      await onCreated();
    }

    setIsSubmitting(false);
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Title</span>
        <input onChange={(event) => setTitle(event.target.value)} required value={title} />
      </label>
      <label className="field">
        <span>Message</span>
        <textarea
          onChange={(event) => setContent(event.target.value)}
          required
          value={content}
        />
      </label>
      <label className="field">
        <span>Audience</span>
        <select
          onChange={(event) => setAudience(event.target.value as Audience)}
          value={audience}
        >
          <option value="all">All</option>
          <option value="parents">Parents</option>
          <option value="teachers">Teachers</option>
          <option value="specific_class">Specific class</option>
        </select>
      </label>
      {audience === "specific_class" ? (
        <label className="field">
          <span>Class</span>
          <select
            onChange={(event) => setClassId(event.target.value)}
            required
            value={classId}
          >
            <option value="">Select class</option>
            {data.classes.map((classRow) => (
              <option key={classRow.id} value={classRow.id}>
                {classRow.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Publishing..." : "Publish"}
      </button>
    </form>
  );
}
