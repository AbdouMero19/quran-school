import DateTimePicker, {
  type DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";

import { useLanguage } from "../i18n/LanguageContext";
import { styles } from "../theme/styles";
import { formatDate as formatDisplayDate } from "../utils/school";

type CalendarFieldProps = {
  label: string;
  maxDate?: string;
  onChange: (date: string) => void;
  value: string;
};

function parseDate(value?: string) {
  const parsed = value ? new Date(`${value}T12:00:00`) : new Date();

  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatIsoDate(value: Date) {
  const year = value.getFullYear();
  const month = `${value.getMonth() + 1}`.padStart(2, "0");
  const day = `${value.getDate()}`.padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function CalendarField({
  label,
  maxDate,
  onChange,
  value,
}: CalendarFieldProps) {
  const { isRTL, language, translate } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseDate(value || maxDate));
  const maximumDate = maxDate ? parseDate(maxDate) : undefined;

  const openPicker = () => {
    setDraftDate(parseDate(value || maxDate));
    setIsOpen(true);
  };

  const handleAndroidChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setIsOpen(false);

    if (event.type === "set" && selectedDate) {
      onChange(formatIsoDate(selectedDate));
    }
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, isRTL && styles.rtlText]}>{translate(label)}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={openPicker}
        style={[styles.calendarFieldButton, isRTL && styles.rtlRow]}
      >
        <Ionicons color="#168f7d" name="calendar-outline" size={20} />
        <Text
          style={[
            styles.calendarFieldText,
            !value && styles.calendarFieldPlaceholder,
            isRTL && styles.rtlText,
          ]}
        >
          {value ? formatDisplayDate(value, language) : translate("Select a date")}
        </Text>
      </Pressable>

      {Platform.OS === "android" && isOpen ? (
        <DateTimePicker
          display="calendar"
          maximumDate={maximumDate}
          mode="date"
          onChange={handleAndroidChange}
          value={draftDate}
        />
      ) : null}

      {Platform.OS === "ios" ? (
        <Modal
          animationType="fade"
          onRequestClose={() => setIsOpen(false)}
          transparent
          visible={isOpen}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.calendarPickerPanel}>
              <View style={[styles.calendarPickerHeader, isRTL && styles.rtlRow]}>
                <Text style={[styles.calendarPickerTitle, isRTL && styles.rtlText]}>
                  {translate(label)}
                </Text>
                <Pressable
                  accessibilityLabel={translate("Close")}
                  onPress={() => setIsOpen(false)}
                  style={styles.modalCloseButton}
                >
                  <Ionicons color="#ffffff" name="close" size={21} />
                </Pressable>
              </View>
              <DateTimePicker
                accentColor="#168f7d"
                display="inline"
                locale={language === "ar" ? "ar" : "en"}
                maximumDate={maximumDate}
                mode="date"
                onChange={(_event, selectedDate) => {
                  if (selectedDate) {
                    setDraftDate(selectedDate);
                  }
                }}
                value={draftDate}
              />
              <View style={styles.calendarPickerActions}>
                <Pressable
                  onPress={() => setIsOpen(false)}
                  style={styles.calendarPickerCancel}
                >
                  <Text style={styles.calendarPickerCancelText}>{translate("Close")}</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    onChange(formatIsoDate(draftDate));
                    setIsOpen(false);
                  }}
                  style={styles.calendarPickerConfirm}
                >
                  <Text style={styles.calendarPickerConfirmText}>{translate("Select")}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
