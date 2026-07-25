"use client";

import { FormEvent, useState } from "react";

import { className, studentName, studentParentNames, titleCase } from "@/lib/school";
import { supabase } from "@/lib/supabase";
import type {
  ParentRelationship,
  SchoolData,
  StudentGender,
} from "@/lib/types";
import { DataTable } from "../components/DataTable";
import type { MutatingViewProps } from "../types";

export function StudentsView({
  data,
  onCreated,
  setError,
  setNotice,
}: MutatingViewProps) {
  return (
    <div className="grid two-column">
      <section className="card">
        <h3 className="section-title">Students</h3>
        <DataTable
          emptyText="No students yet."
          headers={["Student", "Parents", "Class", "Status"]}
          rows={data.students.map((student) => [
            studentName(student),
            studentParentNames(data, student),
            className(data, student.class_id),
            titleCase(student.status ?? "active"),
          ])}
        />
      </section>
      <section className="card">
        <h3 className="section-title">Register student</h3>
        <StudentCreateForm
          data={data}
          onCreated={onCreated}
          setError={setError}
          setNotice={setNotice}
        />
      </section>
    </div>
  );
}

function StudentCreateForm({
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
  const parents = data.profiles.filter((profile) => profile.role === "parent");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [gender, setGender] = useState<StudentGender>("male");
  const [parentId, setParentId] = useState(parents[0]?.id ?? "");
  const [primaryParentRelationship, setPrimaryParentRelationship] =
    useState<ParentRelationship>("other");
  const [secondaryParentId, setSecondaryParentId] = useState("");
  const [secondaryParentRelationship, setSecondaryParentRelationship] =
    useState<ParentRelationship>("other");
  const [classId, setClassId] = useState("");
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    const { data: createdStudent, error } = await supabase
      .from("students")
      .insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        gender,
        parent_id: parentId,
        class_id: classId || null,
        notes: notes.trim() || null,
      })
      .select("id")
      .single();

    if (error) {
      setError(error.message);
    } else {
      const links = [
        {
          student_id: createdStudent.id,
          parent_id: parentId,
          relationship: primaryParentRelationship,
          is_primary: true,
        },
      ];

      if (secondaryParentId && secondaryParentId !== parentId) {
        links.push({
          student_id: createdStudent.id,
          parent_id: secondaryParentId,
          relationship: secondaryParentRelationship,
          is_primary: false,
        });
      }

      const { error: linkError } = await supabase.from("student_parents").insert(links);

      if (linkError) {
        setError(linkError.message);
        setIsSubmitting(false);
        return;
      }

      setFirstName("");
      setLastName("");
      setNotes("");
      setNotice("Student registered.");
      await onCreated();
    }

    setIsSubmitting(false);
  };

  return (
    <form className="form" onSubmit={handleSubmit}>
      <div className="row">
        <label className="field">
          <span>First name</span>
          <input
            onChange={(event) => setFirstName(event.target.value)}
            required
            value={firstName}
          />
        </label>
        <label className="field">
          <span>Last name</span>
          <input
            onChange={(event) => setLastName(event.target.value)}
            required
            value={lastName}
          />
        </label>
      </div>
      <label className="field">
        <span>Gender</span>
        <select
          onChange={(event) => setGender(event.target.value as StudentGender)}
          value={gender}
        >
          <option value="male">Male</option>
          <option value="female">Female</option>
        </select>
      </label>
      <label className="field">
        <span>Primary parent</span>
        <select
          onChange={(event) => setParentId(event.target.value)}
          required
          value={parentId}
        >
          <option value="">Select parent</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.full_name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Primary parent relationship</span>
        <select
          onChange={(event) =>
            setPrimaryParentRelationship(
              event.target.value as ParentRelationship,
            )
          }
          value={primaryParentRelationship}
        >
          <option value="father">Father</option>
          <option value="mother">Mother</option>
          <option value="other">Other legal guardian</option>
        </select>
      </label>
      <label className="field">
        <span>Secondary contact</span>
        <select
          onChange={(event) => setSecondaryParentId(event.target.value)}
          value={secondaryParentId}
        >
          <option value="">None</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.full_name}
            </option>
          ))}
        </select>
      </label>
      {secondaryParentId ? (
        <label className="field">
          <span>Secondary contact relationship</span>
          <select
            onChange={(event) =>
              setSecondaryParentRelationship(
                event.target.value as ParentRelationship,
              )
            }
            value={secondaryParentRelationship}
          >
            <option value="father">Father</option>
            <option value="mother">Mother</option>
            <option value="other">Other legal guardian</option>
          </select>
        </label>
      ) : null}
      <label className="field">
        <span>Class</span>
        <select onChange={(event) => setClassId(event.target.value)} value={classId}>
          <option value="">Unassigned</option>
          {data.classes.map((classRow) => (
            <option key={classRow.id} value={classRow.id}>
              {classRow.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Notes</span>
        <textarea onChange={(event) => setNotes(event.target.value)} value={notes} />
      </label>
      <button className="button" disabled={isSubmitting || !parentId} type="submit">
        {isSubmitting ? "Saving..." : "Save student"}
      </button>
    </form>
  );
}
