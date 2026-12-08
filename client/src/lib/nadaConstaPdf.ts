import { jsPDF } from "jspdf";
import { formatDate } from "../utils/format";
import {
  BORDER,
  CONTENT_WIDTH,
  INK,
  INK_MUTED,
  INK_SECONDARY,
  MARGIN_X,
  PAGE_HEIGHT,
  PAGE_WIDTH,
  PRIMARY,
  WHITE,
  drawBox,
  drawLabel,
  drawSignatureScribble,
  drawValue,
} from "./receiptPdf";

export type NadaConstaCategoria = "aluguel" | "fianca" | "agua_esgoto";

export const CATEGORIA_LABEL: Record<NadaConstaCategoria, string> = {
  aluguel: "aluguel",
  fianca: "fiança",
  agua_esgoto: "água e esgoto",
};

export interface NadaConstaData {
  dataEmissao: string;
  proprietarioNome: string;
  tenantNome: string;
  tenantCpf?: string | null;
  propertyNome: string;
  propertyEndereco: string;
  categorias: NadaConstaCategoria[];
}

function listaCategorias(categorias: NadaConstaCategoria[]): string {
  const labels = categorias.map((c) => CATEGORIA_LABEL[c]);
  if (labels.length === 1) return labels[0];
  return `${labels.slice(0, -1).join(", ")} e ${labels[labels.length - 1]}`;
}

export function generateNadaConstaPdfBlob(data: NadaConstaData): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4" });

  drawHeader(doc, data);
  let y = drawInfoSection(doc, 168);
  y = drawDeclaration(doc, data, y + 26);
  y = drawItensCertificados(doc, data, y + 20);
  drawFooter(doc, data, y + 40);

  return doc.output("blob");

  function drawInfoSection(d: jsPDF, startY: number): number {
    const gap = 16;
    const colWidth = (CONTENT_WIDTH - gap) / 2;
    const rowHeight = 74;

    drawBox(d, MARGIN_X, startY, colWidth, rowHeight);
    drawLabel(d, "Locador(a)", MARGIN_X + 16, startY + 24);
    drawValue(d, data.proprietarioNome, MARGIN_X + 16, startY + 46);

    const col2X = MARGIN_X + colWidth + gap;
    drawBox(d, col2X, startY, colWidth, rowHeight);
    drawLabel(d, "Locatário(a)", col2X + 16, startY + 24);
    drawValue(d, data.tenantNome, col2X + 16, startY + 46);
    if (data.tenantCpf) {
      drawValue(d, `CPF ${data.tenantCpf}`, col2X + 16, startY + 61, { muted: true, size: 9.5 });
    }

    const propertyY = startY + rowHeight + 14;
    drawBox(d, MARGIN_X, propertyY, CONTENT_WIDTH, rowHeight);
    drawLabel(d, "Imóvel", MARGIN_X + 16, propertyY + 24);
    drawValue(d, data.propertyNome, MARGIN_X + 16, propertyY + 46);
    drawValue(d, data.propertyEndereco, MARGIN_X + 16, propertyY + 61, { muted: true, size: 9.5 });

    return propertyY + rowHeight;
  }
}

function drawHeader(doc: jsPDF, data: NadaConstaData) {
  const headerHeight = 118;
  doc.setFillColor(...PRIMARY);
  doc.rect(0, 0, PAGE_WIDTH, headerHeight, "F");

  doc.setFillColor(...WHITE);
  doc.roundedRect(MARGIN_X, 34, 42, 42, 9, 9, "F");
  doc.setTextColor(...PRIMARY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("MA", MARGIN_X + 21, 34 + 27, { align: "center" });

  doc.setTextColor(...WHITE);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Meu Aluguel", MARGIN_X + 56, 34 + 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Gestão de imóveis, pagamentos e recibos", MARGIN_X + 56, 34 + 33);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12.5);
  doc.text("DECLARAÇÃO DE NADA CONSTA", PAGE_WIDTH - MARGIN_X, 34 + 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Emitido em ${formatDate(data.dataEmissao)}`, PAGE_WIDTH - MARGIN_X, 34 + 34, {
    align: "right",
  });
}

function drawDeclaration(doc: jsPDF, data: NadaConstaData, startY: number): number {
  const y = startY;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...PRIMARY);
  doc.text("DECLARAÇÃO", MARGIN_X, y);

  const texto =
    `Para os devidos fins, o(a) locador(a) declara que ${data.tenantNome}, ` +
    `locatário(a) do imóvel situado em ${data.propertyEndereco}, encontra-se em dia ` +
    `com suas obrigações financeiras relativas a ${listaCategorias(data.categorias)}, ` +
    `não havendo, até a presente data, nenhum débito ou pendência financeira referente ` +
    `a esses itens.`;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.setTextColor(...INK);
  const lines = doc.splitTextToSize(texto, CONTENT_WIDTH - 32);
  const lineHeight = 17;
  const boxHeight = lines.length * lineHeight + 32;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.setFillColor(...WHITE);
  doc.roundedRect(MARGIN_X, y + 12, CONTENT_WIDTH, boxHeight, 6, 6, "FD");
  lines.forEach((line: string, i: number) => {
    doc.text(line, MARGIN_X + 16, y + 12 + 24 + i * lineHeight);
  });

  return y + 12 + boxHeight;
}

function drawItensCertificados(doc: jsPDF, data: NadaConstaData, startY: number): number {
  let y = startY;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...PRIMARY);
  doc.text("ITENS CERTIFICADOS", MARGIN_X, y);
  y += 14;

  const rowHeight = 26;
  const boxHeight = data.categorias.length * rowHeight + 16;
  const boxTop = y;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.setFillColor(...WHITE);
  doc.rect(MARGIN_X, boxTop, CONTENT_WIDTH, boxHeight, "FD");

  data.categorias.forEach((categoria, i) => {
    const rowY = boxTop + 18 + i * rowHeight;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10.5);
    doc.setTextColor(...INK_SECONDARY);
    doc.text(
      CATEGORIA_LABEL[categoria].replace(/^./, (c) => c.toUpperCase()),
      MARGIN_X + 16,
      rowY
    );
    doc.setFont("helvetica", "bold");
    doc.setTextColor(12, 101, 12);
    doc.text("Sem pendências financeiras", PAGE_WIDTH - MARGIN_X - 16, rowY, { align: "right" });
    if (i < data.categorias.length - 1) {
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.5);
      doc.line(MARGIN_X + 16, rowY + rowHeight / 2, PAGE_WIDTH - MARGIN_X - 16, rowY + rowHeight / 2);
    }
  });

  return boxTop + boxHeight;
}

function drawFooter(doc: jsPDF, data: NadaConstaData, startY: number) {
  let y = startY;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...INK_SECONDARY);
  const footerLines = doc.splitTextToSize(
    "Esta declaração é válida para os fins a que se destina e pode ser apresentada " +
      "perante terceiros como comprovação de regularidade financeira da locação.",
    CONTENT_WIDTH
  );
  doc.text(footerLines, MARGIN_X, y);
  y += footerLines.length * 13 + 60;

  const sigWidth = 220;
  const sigX = (PAGE_WIDTH - sigWidth) / 2;
  drawSignatureScribble(doc, sigX + sigWidth / 2, y - 10);
  doc.setDrawColor(...INK_MUTED);
  doc.setLineWidth(0.75);
  doc.line(sigX, y, sigX + sigWidth, y);
  y += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...INK);
  doc.text(data.proprietarioNome, PAGE_WIDTH / 2, y, { align: "center" });
  y += 13;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...INK_MUTED);
  doc.text("Locador(a)", PAGE_WIDTH / 2, y, { align: "center" });

  const barY = PAGE_HEIGHT - 50;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.75);
  doc.line(MARGIN_X, barY, PAGE_WIDTH - MARGIN_X, barY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...INK_MUTED);
  doc.text("Meu Aluguel · Declaração gerada eletronicamente", MARGIN_X, barY + 16);
  doc.text(formatDate(data.dataEmissao), PAGE_WIDTH - MARGIN_X, barY + 16, { align: "right" });
}
