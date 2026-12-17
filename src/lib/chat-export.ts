type ExportMessage = { role: "user" | "assistant"; content: string };

// A conversation as a Markdown file. Questions are quoted so they stand apart from the
// answers; answers keep their own formatting and [hlm. N] citations.
export function conversationToMarkdown(fileName: string, messages: ExportMessage[], exportedAt = new Date()) {
  const when = exportedAt.toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const turns = messages
    .filter((message) => message.content.trim())
    .map((message) =>
      message.role === "user"
        ? `## Pertanyaan\n\n${message.content
            .trim()
            .split("\n")
            .map((line) => `> ${line}`)
            .join("\n")}`
        : `## Jawaban\n\n${message.content.trim()}`
    );
  return [`# Percakapan tentang ${fileName}`, `Diunduh dari Pedeef, ${when}. Tanda [hlm. N] menunjuk halaman di dokumen aslinya.`, ...turns].join("\n\n") + "\n";
}
