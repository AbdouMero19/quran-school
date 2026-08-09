import { useMemo, useState } from "react";
import { View } from "react-native";

import { AnnouncementCard } from "../components/cards";
import {
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  MultiChoiceRow,
  PaginationControls,
  PrimaryButton,
  SearchFilterPanel,
  Section,
  SmallButton,
} from "../components/ui";
import { audiences, roleLabels } from "../constants/school";
import { usePagination } from "../hooks/usePagination";
import { markAnnouncementSeen } from "../lib/readReceipts";
import { sendSchoolNotification } from "../lib/schoolNotifications";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type {
  Announcement,
  AppData,
  Audience,
  Profile,
  UserRole,
} from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import {
  canManageSchool,
  className,
  isStaff,
  matchesSearch,
  profileName,
  studentName,
  titleCase,
} from "../utils/school";

const announcementRoles: UserRole[] = [
  "director",
  "admin",
  "teacher",
  "parent",
  "student",
];

type ScreenProps = {
  data: AppData;
  initialClassFilter?: string;
  onRefresh: () => void;
  onScrollToTop: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function AnnouncementsScreen({
  data,
  initialClassFilter,
  onRefresh,
  onScrollToTop,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] =
    useState<Announcement | null>(null);
  const [query, setQuery] = useState("");
  const [audienceFilter, setAudienceFilter] = useState(
    initialClassFilter ? "specific_class" : "__all",
  );
  const [publicationFilter, setPublicationFilter] = useState("__all");
  const [classFilter, setClassFilter] = useState(initialClassFilter ?? "__all");
  const announcementReadIds = useMemo(
    () =>
      new Set(
        data.announcementReads
          .filter((receipt) => receipt.user_id === profile.id)
          .map((receipt) => receipt.announcement_id),
      ),
    [data.announcementReads, profile.id],
  );
  const filteredAnnouncements = useMemo(
    () =>
      data.announcements.filter(
        (announcement) =>
          (audienceFilter === "__all" ||
            announcement.target_audience === audienceFilter) &&
          (classFilter === "__all" ||
            announcement.target_class_id === classFilter) &&
          (publicationFilter === "__all" ||
            (publicationFilter === "published"
              ? announcement.is_published === true
              : announcement.is_published !== true)) &&
          matchesSearch(
            query,
            announcement.title,
            announcement.content,
            profileName(data, announcement.author_id),
            announcement.target_audience,
            titleCase(announcement.target_audience),
            ...(announcement.target_roles ?? []).map((role) => roleLabels[role]),
            ...(announcement.target_student_ids ?? []).map((studentId) => {
              const student = data.students.find((row) => row.id === studentId);
              return student ? studentName(student) : "";
            }),
            className(data, announcement.target_class_id),
            announcement.published_at,
          ),
      ),
    [audienceFilter, classFilter, data, publicationFilter, query],
  );
  const activeFilterCount =
    Number(audienceFilter !== "__all") +
    Number(publicationFilter !== "__all") +
    Number(classFilter !== "__all");
  const pagination = usePagination(
    filteredAnnouncements,
    `${query}\u0000${audienceFilter}\u0000${publicationFilter}\u0000${classFilter}`,
  );

  const handleAnnouncementSeen = async (announcementId: string) => {
    try {
      await markAnnouncementSeen(announcementId);
      onRefresh();
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not mark announcement as seen.",
      );
    }
  };

  return (
    <View style={styles.stack}>
      <Section
        title="Announcements"
        action={
          isStaff(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "New"}
              onPress={() => {
                setEditingAnnouncement(null);
                setShowForm((value) => !value);
              }}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <AnnouncementForm
            data={data}
            editingAnnouncement={editingAnnouncement}
            key={editingAnnouncement?.id ?? "new-announcement"}
            onCancel={() => {
              setEditingAnnouncement(null);
              setShowForm(false);
            }}
            onRefresh={onRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}

        <SearchFilterPanel
          activeFilterCount={activeFilterCount}
          collapseFilters={showForm}
          onClear={() => {
            setQuery("");
            setAudienceFilter("__all");
            setPublicationFilter("__all");
            setClassFilter("__all");
          }}
          onQueryChange={setQuery}
          placeholder="Search announcements"
          query={query}
        >
          <ChoiceRow
            choices={[
              { label: "Any audience", value: "__all" },
              ...audiences.map((audience) => ({
                label: audience === "all" ? "Everyone" : titleCase(audience),
                value: audience,
              })),
            ]}
            label="Audience"
            onChange={(value) => {
              setAudienceFilter(value);
              if (value !== "specific_class") {
                setClassFilter("__all");
              }
            }}
            value={audienceFilter}
          />
          {audienceFilter === "specific_class" ? (
            <ChoiceRow
              choices={[
                { label: "All classes", value: "__all" },
                ...data.classes.map((classRow) => ({
                  label: classRow.name,
                  value: classRow.id,
                })),
              ]}
              label="Class"
              onChange={setClassFilter}
              value={classFilter}
            />
          ) : null}
          <ChoiceRow
            choices={[
              { label: "All", value: "__all" },
              { label: "Published", value: "published" },
              { label: "Draft", value: "draft" },
            ]}
            label="Publication"
            onChange={setPublicationFilter}
            value={publicationFilter}
          />
        </SearchFilterPanel>

        {data.announcements.length === 0 ? (
          <EmptyState text="No announcements found." />
        ) : filteredAnnouncements.length === 0 ? (
          <EmptyState text="No announcements match your search." />
        ) : (
          <>
            {pagination.pageItems.map((announcement) => (
              <View key={announcement.id} style={styles.stackSmall}>
                <AnnouncementCard
                  announcement={announcement}
                  data={data}
                  isUnread={
                    announcement.is_published === true &&
                    !announcementReadIds.has(announcement.id)
                  }
                  onPress={
                    announcement.is_published === true &&
                    !announcementReadIds.has(announcement.id)
                      ? () => void handleAnnouncementSeen(announcement.id)
                      : undefined
                  }
                />
                {canManageSchool(profile.role) ? (
                  <View style={styles.recordActions}>
                    <EditButton
                      label="Modify announcement"
                      onPress={() => {
                        setEditingAnnouncement(announcement);
                        setShowForm(true);
                      }}
                    />
                    <DeleteButton
                      confirmMessage="This announcement will be permanently deleted."
                      label="Delete announcement"
                      onConfirm={async () => {
                        const { error } = await supabase
                          .from("announcements")
                          .delete()
                          .eq("id", announcement.id);

                        if (error) {
                          setNotice(error.message);
                          return false;
                        }

                        setNotice("Announcement deleted.");
                        onRefresh();
                        return true;
                      }}
                    />
                  </View>
                ) : null}
              </View>
            ))}
            <PaginationControls
              currentPage={pagination.currentPage}
              onPageChange={pagination.setPage}
              onPageNavigation={onScrollToTop}
              onPageSizeChange={pagination.setPageSize}
              pageSize={pagination.pageSize}
              totalItems={pagination.totalItems}
              totalPages={pagination.totalPages}
            />
          </>
        )}
      </Section>
    </View>
  );
}

function AnnouncementForm({
  data,
  editingAnnouncement,
  onCancel,
  onRefresh,
  profile,
  setNotice,
}: {
  data: AppData;
  editingAnnouncement: Announcement | null;
  onCancel: () => void;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const classChoices = data.classes.filter((classRow) => isUuid(classRow.id)).map((classRow) => ({
    label: classRow.name,
    value: classRow.id,
  }));
  const [title, setTitle] = useState(editingAnnouncement?.title ?? "");
  const [content, setContent] = useState(editingAnnouncement?.content ?? "");
  const [audience, setAudience] = useState<Audience>(
    editingAnnouncement?.target_audience === "specific_students"
      ? "all"
      : editingAnnouncement?.target_audience ?? "all",
  );
  const [classId, setClassId] = useState(
    editingAnnouncement?.target_class_id ?? classChoices[0]?.value ?? "",
  );
  const [targetRoles, setTargetRoles] = useState<UserRole[]>(
    editingAnnouncement?.target_roles ?? [],
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const { data: savedAnnouncementId, error } = await supabase.rpc(
      "save_announcement",
      {
        announcement_audience: audience,
        announcement_content: content.trim(),
        announcement_title: title.trim(),
        target_announcement_id: editingAnnouncement?.id ?? null,
        target_class:
          audience === "specific_class" ? nullableUuid(classId) : null,
        target_roles:
          audience === "specific_roles" ? targetRoles : [],
        target_students: [],
      },
    );

    if (error) {
      setNotice(error.message);
    } else {
      let noticeMessage = editingAnnouncement
        ? "Announcement updated."
        : "Announcement published.";

      if (!editingAnnouncement && savedAnnouncementId) {
        try {
          await sendSchoolNotification({
            announcementId: savedAnnouncementId as string,
            type: "announcement",
          });
        } catch (notificationError) {
          const message =
            notificationError instanceof Error
              ? notificationError.message
              : "Unknown notification error.";
          noticeMessage += ` Push notification not sent: ${message}`;
        }
      }

      setNotice(noticeMessage);
      onCancel();
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <Field label="Title" value={title} onChangeText={setTitle} />
      <Field label="Message" multiline onChangeText={setContent} value={content} />
      <ChoiceRow
        choices={audiences.map((target) => ({
          label: titleCase(target),
          value: target,
        }))}
        label="Audience"
        onChange={(value) => {
          setAudience(value as Audience);
          if (value === "all") {
            setTargetRoles([]);
          }
        }}
        value={audience}
      />
      {audience === "specific_roles" ? (
        <MultiChoiceRow
          choices={announcementRoles.map((role) => ({
            label: roleLabels[role],
            value: role,
          }))}
          label="Target roles"
          onChange={(values) => {
            const nextRoles = values.filter((value): value is UserRole =>
              announcementRoles.includes(value as UserRole),
            );

            if (nextRoles.length === announcementRoles.length) {
              setTargetRoles([]);
              setAudience("all");
              return;
            }

            setTargetRoles(nextRoles);
          }}
          values={targetRoles}
        />
      ) : null}
      {audience === "specific_class" ? (
        <ChoiceRow
          choices={classChoices}
          emptyText="No classes available."
          label="Target class"
          onChange={setClassId}
          value={classId}
        />
      ) : null}
      <PrimaryButton
        disabled={
          title.trim().length < 2 ||
          content.trim().length < 2 ||
          (audience === "specific_roles" && targetRoles.length === 0) ||
          (audience === "specific_class" && !isUuid(classId)) ||
          isSubmitting
        }
        label={
          isSubmitting
            ? "Saving..."
            : editingAnnouncement
              ? "Update announcement"
              : "Publish"
        }
        onPress={handleSubmit}
      />
    </View>
  );
}
