"use client";

import { FormEvent, useState } from "react";

import { profileName } from "@/lib/school";
import { supabase } from "@/lib/supabase";
import type { SchoolData } from "@/lib/types";
import { DataTable } from "../components/DataTable";
import type { MutatingViewProps } from "../types";

export function ClassesView({
  data,
  onCreated,
  setError,
  setNotice,
}: MutatingViewProps) {
  return (
    <div className="grid">
      <div className="grid two-column">
        <section className="card">
          <h3 className="section-title">Classes</h3>
          <DataTable
            emptyText="No classes yet."
            headers={["Class", "Teacher", "Capacity", "Status"]}
            rows={data.classes.map((classRow) => [
              classRow.name,
              profileName(data, classRow.teacher_id),
              `${classRow.current_students ?? 0}/${classRow.capacity ?? 0}`,
              classRow.is_active ? "Active" : "Inactive",
            ])}
          />
        </section>
        <section className="card">
          <h3 className="section-title">Create class</h3>
          <ClassCreateForm
            data={data}
            onCreated={onCreated}
            setError={setError}
            setNotice={setNotice}
          />
        </section>
      </div>

      <div className="grid two-column">
        <section className="card">
          <h3 className="section-title">Modules</h3>
          <DataTable
            emptyText="No modules yet."
            headers={["Name", "Code", "Description"]}
            rows={data.modules.map((moduleRow) => [
              moduleRow.name,
              moduleRow.code,
              moduleRow.description ?? "-",
            ])}
          />
        </section>
        <section className="card">
          <h3 className="section-title">Create module</h3>
          <ModuleCreateForm
            onCreated={onCreated}
            setError={setError}
            setNotice={setNotice}
          />
        </section>
      </div>
    </div>
  );
}

function ClassCreateForm({
  data,
  onCreated,
  setError,
  setNotice,
}: {
  data: SchoolData;
  onCreated: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const teachers = data.profiles.filter((profile) => profile.role === "teacher");
  const activeYear =
    data.academicYears.find((year) => year.is_active) ?? data.academicYears[0];
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("30");
  const [teacherId, setTeacherId] = useState("");
  const [academicYearId, setAcademicYearId] = useState(activeYear?.id ?? "");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    const { error } = await supabase.from("classes").insert({
      name: name.trim(),
      capacity: Number.parseInt(capacity, 10) || 30,
      teacher_id: teacherId || null,
      academic_year_id: academicYearId || null,
      description: description.trim() || null,
    });

    if (error) {
      setError(error.message);
    } else {
      setName("");
      setDescription("");
      setNotice("Class created.");
      await onCreated();
    }

    setIsSubmitting(false);
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Class name</span>
        <input onChange={(event) => setName(event.target.value)} required value={name} />
      </label>
      <label className="field">
        <span>Capacity</span>
        <input
          min={1}
          onChange={(event) => setCapacity(event.target.value)}
          type="number"
          value={capacity}
        />
      </label>
      <label className="field">
        <span>Teacher</span>
        <select onChange={(event) => setTeacherId(event.target.value)} value={teacherId}>
          <option value="">Unassigned</option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.full_name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Academic year</span>
        <select
          onChange={(event) => setAcademicYearId(event.target.value)}
          value={academicYearId}
        >
          <option value="">No academic year</option>
          {data.academicYears.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Description</span>
        <textarea
          onChange={(event) => setDescription(event.target.value)}
          value={description}
        />
      </label>
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Saving..." : "Save class"}
      </button>
    </form>
  );
}

function ModuleCreateForm({
  onCreated,
  setError,
  setNotice,
}: {
  onCreated: () => Promise<void>;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    const { error } = await supabase.from("modules").insert({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim() || null,
    });

    if (error) {
      setError(error.message);
    } else {
      setName("");
      setCode("");
      setDescription("");
      setNotice("Module created.");
      await onCreated();
    }

    setIsSubmitting(false);
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <label className="field">
        <span>Name</span>
        <input onChange={(event) => setName(event.target.value)} required value={name} />
      </label>
      <label className="field">
        <span>Code</span>
        <input onChange={(event) => setCode(event.target.value)} required value={code} />
      </label>
      <label className="field">
        <span>Description</span>
        <textarea
          onChange={(event) => setDescription(event.target.value)}
          value={description}
        />
      </label>
      <button className="button" disabled={isSubmitting} type="submit">
        {isSubmitting ? "Saving..." : "Save module"}
      </button>
    </form>
  );
}
