import type { ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from "react-native";

import { styles } from "../theme/styles";
import type { Choice } from "../types";

export function Section({
  action,
  children,
  title,
}: {
  action?: ReactNode;
  children: ReactNode;
  title: string;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {action}
      </View>
      <View style={styles.stackSmall}>{children}</View>
    </View>
  );
}

export function MetricCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

export function Field({
  label,
  multiline,
  style,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        placeholderTextColor="#7b8494"
        style={[styles.input, multiline && styles.inputMultiline, style]}
      />
    </View>
  );
}

export function ChoiceRow({
  choices,
  emptyText,
  label,
  onChange,
  value,
}: {
  choices: Choice[];
  emptyText?: string;
  label: string;
  onChange: (value: string) => void;
  value: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {choices.length === 0 ? (
        <Text style={styles.itemMeta}>{emptyText ?? "No options."}</Text>
      ) : (
        <View style={styles.choiceWrap}>
          {choices.map((choice) => (
            <Pressable
              key={choice.value}
              onPress={() => onChange(choice.value)}
              style={[
                styles.choiceButton,
                value === choice.value && styles.choiceButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.choiceLabel,
                  value === choice.value && styles.choiceLabelActive,
                ]}
              >
                {choice.label}
              </Text>
              {choice.detail ? (
                <Text
                  style={[
                    styles.choiceDetail,
                    value === choice.value && styles.choiceDetailActive,
                  ]}
                >
                  {choice.detail}
                </Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

export function PrimaryButton({
  disabled,
  label,
  onPress,
}: {
  disabled?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[styles.primaryButton, disabled && styles.buttonDisabled]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}

export function SmallButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.smallButton}>
      <Text style={styles.smallButtonText}>{label}</Text>
    </Pressable>
  );
}

export function InlineNotice({
  message,
  tone = "warning",
}: {
  message: string;
  tone?: "warning" | "danger";
}) {
  return (
    <View style={[styles.notice, tone === "danger" && styles.noticeDanger]}>
      <Text style={styles.noticeText}>{message}</Text>
    </View>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

export function CenteredState({ body, title }: { body: string; title: string }) {
  return (
    <View style={styles.centeredState}>
      <ActivityIndicator color="#0f6b57" />
      <Text style={styles.centeredTitle}>{title}</Text>
      <Text style={styles.centeredBody}>{body}</Text>
    </View>
  );
}
