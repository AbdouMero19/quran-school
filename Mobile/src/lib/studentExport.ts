import { Platform } from "react-native";
import * as XLSX from "xlsx";

import type { AppData, Student } from "../types";
import { className, studentName } from "../utils/school";

const spreadsheetMimeType =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type ExportContact = {
  fullName: string;
  phoneNumber: string;
};

function unique(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.filter((value): value is string => Boolean(value))),
  );
}

function getStudentContacts(data: AppData, student: Student): ExportContact[] {
  const links = data.studentParents.filter(
    (link) => link.student_id === student.id,
  );
  const accountIds = unique([
    ...links
      .filter((link) => link.is_primary === true)
      .map((link) => link.parent_id),
    student.parent_id,
    ...links
      .filter((link) => link.is_primary !== true)
      .map((link) => link.parent_id),
  ]);
  const accountContacts = accountIds
    .map((parentId) => data.profiles.find((profile) => profile.id === parentId))
    .filter((profile) => profile !== undefined)
    .map((profile) => ({
      fullName: profile.full_name,
      phoneNumber: profile.phone_number ?? "",
    }));
  const contactOnlyRecords = data.studentContacts
    .filter((contact) => contact.student_id === student.id)
    .map((contact) => ({
      fullName: contact.full_name ?? contact.email ?? "",
      phoneNumber: contact.phone_number ?? "",
    }));

  return [...accountContacts, ...contactOnlyRecords];
}

function createWorkbook(data: AppData, students: Student[]) {
  const contactsByStudent = new Map(
    students.map((student) => [student.id, getStudentContacts(data, student)]),
  );
  const parentColumnCount = Math.max(
    1,
    ...Array.from(contactsByStudent.values(), (contacts) => contacts.length),
  );
  const header = ["Student full name", "Date of birth", "Class"];

  for (let index = 1; index <= parentColumnCount; index += 1) {
    header.push(`Parent ${index} name`, `Parent ${index} phone number`);
  }

  const rows = students.map((student) => {
    const row = [
      studentName(student),
      student.date_of_birth ?? "",
      className(data, student.class_id),
    ];
    const contacts = contactsByStudent.get(student.id) ?? [];

    for (let index = 0; index < parentColumnCount; index += 1) {
      const contact = contacts[index];
      row.push(contact?.fullName ?? "", contact?.phoneNumber ?? "");
    }

    return row;
  });
  const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
  worksheet["!cols"] = [
    { wch: 28 },
    { wch: 16 },
    { wch: 22 },
    ...Array.from({ length: parentColumnCount * 2 }, (_, index) => ({
      wch: index % 2 === 0 ? 26 : 22,
    })),
  ];
  worksheet["!autofilter"] = {
    ref: XLSX.utils.encode_range({
      e: { c: header.length - 1, r: 0 },
      s: { c: 0, r: 0 },
    }),
  };

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Students");

  return XLSX.write(workbook, {
    bookType: "xlsx",
    compression: true,
    type: "array",
  }) as ArrayBuffer;
}

function buildFileName() {
  const now = new Date();
  const date = [
    now.getFullYear(),
    `${now.getMonth() + 1}`.padStart(2, "0"),
    `${now.getDate()}`.padStart(2, "0"),
  ].join("-");
  const time = [
    `${now.getHours()}`.padStart(2, "0"),
    `${now.getMinutes()}`.padStart(2, "0"),
    `${now.getSeconds()}`.padStart(2, "0"),
  ].join("-");

  return `students-${date}-${time}.xlsx`;
}

export async function exportStudentsToExcel(
  data: AppData,
  students: Student[],
) {
  if (students.length === 0) {
    throw new Error("There are no students to export.");
  }

  const workbookBuffer = createWorkbook(data, students);
  const bytes = new Uint8Array(workbookBuffer);
  const fileName = buildFileName();

  if (Platform.OS === "web") {
    const blob = new Blob([workbookBuffer], { type: spreadsheetMimeType });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    return fileName;
  }

  const [{ File, Paths }, Sharing] = await Promise.all([
    import("expo-file-system"),
    import("expo-sharing"),
  ]);
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(bytes);

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("File sharing is not available on this device.");
  }

  await Sharing.shareAsync(file.uri, {
    UTI: "org.openxmlformats.spreadsheetml.sheet",
    dialogTitle: "Export students",
    mimeType: spreadsheetMimeType,
  });

  return fileName;
}
