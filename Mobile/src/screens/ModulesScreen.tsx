import { useState } from "react";
import { View } from "react-native";

import { ModuleCard } from "../components/cards";
import { ModuleDetailModal } from "../components/detailModals";
import { EmptyState, Field, PrimaryButton, Section, SmallButton } from "../components/ui";
import { supabase } from "../lib/supabase";
import { styles } from "../theme/styles";
import type { AppData, Module, Profile } from "../types";
import { canManageSchool } from "../utils/school";

type ScreenProps = {
  data: AppData;
  onRefresh: () => void;
  profile: Profile;
  setNotice: (message: string) => void;
};

export function ModulesScreen({ data, onRefresh, profile, setNotice }: ScreenProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedModule, setSelectedModule] = useState<Module | null>(null);

  return (
    <View style={styles.stack}>
      <ModuleDetailModal
        data={data}
        moduleRow={selectedModule}
        onClose={() => setSelectedModule(null)}
      />
      <Section
        title="Modules"
        action={
          canManageSchool(profile.role) ? (
            <SmallButton
              label={showForm ? "Close" : "New module"}
              onPress={() => setShowForm((value) => !value)}
            />
          ) : undefined
        }
      >
        {showForm ? (
          <ModuleForm onRefresh={onRefresh} setNotice={setNotice} />
        ) : null}

        {data.modules.length === 0 ? (
          <EmptyState text="No modules found." />
        ) : (
          data.modules.map((moduleRow) => (
            <ModuleCard
              key={moduleRow.id}
              moduleRow={moduleRow}
              onPress={() => setSelectedModule(moduleRow)}
            />
          ))
        )}
      </Section>
    </View>
  );
}

function ModuleForm({
  onRefresh,
  setNotice,
}: {
  onRefresh: () => void;
  setNotice: (message: string) => void;
}) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setNotice("");

    const { error } = await supabase.from("modules").insert({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim() || null,
    });

    if (error) {
      setNotice(error.message);
    } else {
      setName("");
      setCode("");
      setDescription("");
      onRefresh();
    }

    setIsSubmitting(false);
  };

  return (
    <View style={styles.formBox}>
      <Field label="Module name" value={name} onChangeText={setName} />
      <Field
        autoCapitalize="characters"
        label="Code"
        onChangeText={setCode}
        value={code}
      />
      <Field
        label="Description"
        multiline
        onChangeText={setDescription}
        value={description}
      />
      <PrimaryButton
        disabled={name.trim().length < 2 || code.trim().length < 2 || isSubmitting}
        label={isSubmitting ? "Saving..." : "Save module"}
        onPress={handleSubmit}
      />
    </View>
  );
}
