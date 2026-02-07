import jsPDF from "jspdf";

export function downloadAsPDF(meeting) {
  const pdf = new jsPDF();
  let y = 10;

  pdf.setFontSize(14);
  pdf.text(meeting.title, 10, y);
  y += 10;

  pdf.setFontSize(10);
  pdf.text(
    `Date: ${new Date(meeting.createdAt).toLocaleString()}`,
    10,
    y
  );
  y += 10;

  pdf.setFontSize(11);
  pdf.text("Transcript:", 10, y);
  y += 8;

  pdf.text(meeting.transcript || "No transcript", 10, y, {
    maxWidth: 180,
  });

  pdf.save(`${meeting.title}.pdf`);
}

export function downloadAsDOCX(meeting) {
  const content = `
${meeting.title}

Date: ${new Date(meeting.createdAt).toLocaleString()}

Transcript:
${meeting.transcript || "No transcript"}

Insights:
${meeting.insights || "No insights"}
`;

  const blob = new Blob([content], {
    type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${meeting.title}.docx`;
  link.click();
}
