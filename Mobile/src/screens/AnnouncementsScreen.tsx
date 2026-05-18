import { useState } from "react";
import { View } from "react-native";

import { AnnouncementCard } from "../components/cards";
import {
  ChoiceRow,
  EmptyState,
  Field,
  PrimaryButton,
  Section,
  SmallButton,
} from "../components/ui";
import { audiences } from "../constants/school";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Audience, Profile } from "../types";
import { isUuid, nullableUuid } from "../utils/ids";
import { isStaff, titleCase } from "../utils/school";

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

  return (
    <View style={styles.stack}>
      <Section
        title="Announcements"
        action={
          isStaff(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "New"}
              onPress={() => setShowForm((value) => !value)}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <AnnouncementForm
            data={data}
            onRefresh={onRefresh}
            profile={profile}
            setNotice={setNotice}
          />
        ) : null}

        {data.announcements.length === 0 ? (
          <EmptyState text="No announcements found." />
        ) : (
          data.announcements.map((announcement) => (
            <AnnouncementCard
              key={announcement.id}
              announcement={announcement}
              data={data}
            />
          ))
        )}
      </Section>
    </View>
  );
}

function AnnouncementForm({
  data,
  onRefresh,
  profile,
  setNotice,
}: {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
}) {
  const classChoices = data.classes.filter((classRow) => isUuid(classRow.id)).map((classRow) => ({
    label: classRow.name,
    value: classRow.id,
  }));
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [audience, setAudience] = useState<Audience>("all");
  const [classId, setClassId] = useState(classChoices[0]?.value ?? "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const { error } = await supabase.from("announcements").insert({
      title: title.trim(),
      content: content.trim(),
      author_id: profile.id,
      target_audience: audience,
      target_class_id:
        audience === "specific_class" ? nullableUuid(classId) : null,
      is_published: true,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setTitle("");
      setContent("");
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
        label={isSubmitting ? "Publishing..." : "Publish"}
        onPress={handleSubmit}
      />
    </View>
  );
}
