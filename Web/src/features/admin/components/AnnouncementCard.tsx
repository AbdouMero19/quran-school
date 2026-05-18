import { className, formatDate, titleCase } from "@/lib/school";
import type { Announcement, SchoolData } from "@/lib/types";

export function AnnouncementCard({
  announcement,
  data,
}: {
  announcement: Announcement;
  data: SchoolData;
}) {
  const target =
    announcement.target_audience === "specific_class"
      ? className(data, announcement.target_class_id)
      : titleCase(announcement.target_audience);

  return (
    <article className="card">
      <p className="muted">{formatDate(announcement.published_at)}</p>
      <h4 className="section-title">{announcement.title}</h4>
      <p>{announcement.content}</p>
      <span className="badge">{target}</span>
    </article>
  );
}
