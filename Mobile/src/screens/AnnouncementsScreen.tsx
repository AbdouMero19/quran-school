import { useState } from "react";
import { View } from "react-native";

import { AnnouncementCard } from "../components/cards";
import {
  ChoiceRow,
  DeleteButton,
  EditButton,
  EmptyState,
  Field,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { audiences } from "../constants/school";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { Announcement, AppData, Audience, Profile } from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { canManageSchool, isStaff, titleCase } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function AnnouncementsScreen({
  data,
  onRefresh,
  profile,
  setNotice,
}: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] =
    useState<Announcement | null>(null);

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

        {data.announcements.length === 0 ? (
          <EmptyState text="No announcements found." />
        ) : (
          data.announcements.map((announcement) => (
            <View key={announcement.id} style={styles.stackSmall}>
              <AnnouncementCard announcement={announcement} data={data} />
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
          ))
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
    editingAnnouncement?.target_audience ?? "all",
  );
  const [classId, setClassId] = useState(
    editingAnnouncement?.target_class_id ?? classChoices[0]?.value ?? "",
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const payload = {
      title: title.trim(),
      content: content.trim(),
      author_id: editingAnnouncement?.author_id ?? profile.id,
      target_audience: audience,
      target_class_id:
        audience === "specific_class" ? nullableUuid(classId) : null,
      is_published: true,
    };
    const request = editingAnnouncement
      ? supabase
          .from("announcements")
          .update(payload)
          .eq("id", editingAnnouncement.id)
      : supabase.from("announcements").insert(payload);
    const { error } = await request;

    if (error) {
      setNotice(error.message);
    } else {
      setNotice(
        editingAnnouncement ? "Announcement updated." : "Announcement published.",
      );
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
        onChange={(value) => setAudience(value as Audience)}
        value={audience}
      />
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
