// The 32 books of design/library/07-gallery-reading.html, newest first.
export type SeedBook = {
  title: string;
  authors: string[];
  status: "pending" | "reading" | "finished";
  format: "physical" | "digital";
  ratio: number; // height / width
  bg: string;
  fg: string;
  date: string; // date added, YYYY-MM-DD
};

const RAW: [string, string[], SeedBook["status"], SeedBook["format"], number, string, string, string][] = [
  ["Nuestra parte de noche", ["Mariana Enriquez"], "reading", "physical", 1.53, "#140d0b", "#d9b26f", "2026-12-09"],
  ["The Left Hand of Darkness", ["Ursula K. Le Guin"], "reading", "digital", 1.5, "#5a6e8c", "#f5efe0", "2026-12-06"],
  ["The Elements of Typographic Style", ["Robert Bringhurst"], "pending", "physical", 1.72, "#efe9dc", "#8a1c1c", "2026-12-04"],
  ["Los suicidas del fin del mundo", ["Leila Guerriero"], "pending", "physical", 1.5, "#d9d4c7", "#1b1b1b", "2026-12-02"],
  ["Zama", ["Antonio Di Benedetto"], "pending", "physical", 1.48, "#c4622d", "#f6ead8", "2026-12-01"],
  ["Rayuela", ["Julio Cortázar"], "reading", "physical", 1.52, "#1f3a5f", "#f2e8d5", "2026-11-27"],
  ["Piranesi", ["Susanna Clarke"], "finished", "physical", 1.53, "#9fb7b0", "#1d2a2a", "2026-11-22"],
  ["Interaction of Color", ["Josef Albers"], "pending", "physical", 1.0, "#f2b134", "#1c3f94", "2026-11-18"],
  ["Klara and the Sun", ["Kazuo Ishiguro"], "finished", "digital", 1.5, "#f4d35e", "#2d3047", "2026-11-15"],
  ["Distancia de rescate", ["Samanta Schweblin"], "finished", "digital", 1.5, "#cfe0d4", "#213326", "2026-11-10"],
  ["Good Omens", ["Terry Pratchett", "Neil Gaiman"], "finished", "physical", 1.55, "#2b2b52", "#f7d046", "2026-11-04"],
  ["Persépolis", ["Marjane Satrapi"], "finished", "physical", 1.38, "#f5f5f0", "#111111", "2026-10-29"],
  ["Las aventuras de la China Iron", ["Gabriela Cabezón Cámara"], "finished", "physical", 1.5, "#e86a92", "#2a1430", "2026-10-24"],
  ["Kafka en la orilla", ["Haruki Murakami"], "pending", "digital", 1.55, "#2f6f73", "#f6e7c8", "2026-10-19"],
  ["Stoner", ["John Williams"], "finished", "physical", 1.54, "#e7dcc5", "#5b3a1e", "2026-10-12"],
  ["Austerlitz", ["W. G. Sebald"], "pending", "physical", 1.38, "#6b6b6b", "#f0f0f0", "2026-10-05"],
  ["Los detectives salvajes", ["Roberto Bolaño"], "pending", "physical", 1.47, "#e4572e", "#fff7ea", "2026-09-28"],
  ["La uruguaya", ["Pedro Mairal"], "finished", "digital", 1.5, "#a7c4e5", "#13263d", "2026-09-21"],
  ["Las ciudades invisibles", ["Italo Calvino"], "finished", "physical", 1.42, "#f1ece2", "#1d3557", "2026-09-14"],
  ["Mrs Dalloway", ["Virginia Woolf"], "finished", "physical", 1.45, "#d8a7b1", "#2c1a1d", "2026-09-07"],
  ["El entenado", ["Juan José Saer"], "pending", "physical", 1.48, "#b89f72", "#1b1b1b", "2026-09-02"],
  ["Ensayo sobre la ceguera", ["José Saramago"], "finished", "physical", 1.53, "#ffffff", "#111111", "2026-08-25"],
  ["The Design of Everyday Things", ["Don Norman"], "pending", "physical", 1.35, "#e63946", "#ffffff", "2026-08-18"],
  ["Middlemarch", ["George Eliot"], "pending", "digital", 1.6, "#4a5d3a", "#efe6cf", "2026-08-09"],
  ["El Aleph", ["Jorge Luis Borges"], "finished", "physical", 1.55, "#1a1a1a", "#c9a227", "2026-07-30"],
  ["Siddhartha", ["Hermann Hesse"], "finished", "physical", 1.6, "#e9a03b", "#3b1f0f", "2026-07-21"],
  ["Bartleby, el escribiente", ["Herman Melville"], "finished", "physical", 1.35, "#e0ddd5", "#333333", "2026-07-12"],
  ["El túnel", ["Ernesto Sabato"], "finished", "physical", 1.5, "#0f0f0f", "#e9e4da", "2026-06-30"],
  ["Pedro Páramo", ["Juan Rulfo"], "finished", "digital", 1.6, "#d8cfc0", "#2b2b2b", "2026-06-14"],
  ["La invención de Morel", ["Adolfo Bioy Casares"], "pending", "physical", 1.45, "#2e4d3a", "#e8e1cf", "2026-05-27"],
  ["Cien años de soledad", ["Gabriel García Márquez"], "finished", "physical", 1.53, "#8c2f1b", "#f4e4c1", "2026-04-11"],
  ["Ficciones", ["Jorge Luis Borges"], "finished", "physical", 1.55, "#c9a227", "#1a1a1a", "2026-03-15"],
];

export const BOOKS: SeedBook[] = RAW.map(([title, authors, status, format, ratio, bg, fg, date]) => ({
  title,
  authors,
  status,
  format,
  ratio,
  bg,
  fg,
  date,
}));
