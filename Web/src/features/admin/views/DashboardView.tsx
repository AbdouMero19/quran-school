import { profileName } from "@/lib/school";
import type { SchoolData } from "@/lib/types";
import { DataTable } from "../components/DataTable";
import { Metric } from "../components/Metric";
import { AnnouncementCard } from "../components/AnnouncementCard";

export function DashboardView({ data }: { data: SchoolData }) {
  const activeStudents = data.students.filter((student) => student.status !== "inactive");
  const staffCount = data.profiles.filter((profile) =>
    ["director", "admin", "teacher"].includes(profile.role),
  ).length;
  const recentAnnouncements = data.announcements.slice(0, 4);

  return (
    <div className="grid">
      <div className="grid metrics">
        <Metric label="Active students" value={activeStudents.length} />
        <Metric label="Classes" value={data.classes.length} />
        <Metric label="Parents" value={data.profiles.filter((p) => p.role === "parent").length} />
        <Metric label="Staff" value={staffCount} />
      </div>

      <div className="grid two-column">
        <section className="card">
          <h3 className="section-title">Class capacity</h3>
          <DataTable
            emptyText="No classes yet."
            headers={["Class", "Teacher", "Students", "Status"]}
            rows={data.classes.map((classRow) => [
              classRow.name,
              profileName(data, classRow.teacher_id),
              `${classRow.current_students ?? 0}/${classRow.capacity ?? 0}`,
              classRow.is_active ? "Active" : "Inactive",
            ])}
          />
        </section>

        <section className="card">
          <h3 className="section-title">Recent announcements</h3>
          {recentAnnouncements.length === 0 ? (
            <p className="empty">No announcements yet.</p>
          ) : (
            <div className="grid">
              {recentAnnouncements.map((announcement) => (
                <AnnouncementCard
                  announcement={announcement}
                  data={data}
                  key={announcement.id}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
