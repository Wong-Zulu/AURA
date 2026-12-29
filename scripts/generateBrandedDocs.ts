import fs from 'node:fs';
import path from 'node:path';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';

const BRAND_TEAL = '0F4C5C';
const BRAND_TEAL_LIGHT = 'E6F2F4';
const BRAND_TEAL_CALLOUT = 'F0FDFA';
const SLATE_900 = '0F172A';
const SLATE_800 = '1E293B';
const SLATE_600 = '475569';
const SLATE_100 = 'F1F5F9';
const SLATE_50 = 'F8FAFC';
const BORDER_SLATE = 'CBD5E1';

interface DocTarget {
  inputMd: string;
  outputDocx: string;
  docCode: string;
  subtitle: string;
}

const DOC_TARGETS: DocTarget[] = [
  {
    inputMd: 'docs/01_AURA_Full_Feature_Set.md',
    outputDocx: 'docs/01_AURA_Full_Feature_Set.docx',
    docCode: 'AURA-DOC-01',
    subtitle: 'Full Feature Set Specification (v3.0 · Register Scanner, Delayed Arrivals, Field Help & Reporting)',
  },
  {
    inputMd: 'docs/02_AURA_Technical_Dossier_and_NLP_Benchmarks.md',
    outputDocx: 'docs/02_AURA_Technical_Dossier_and_NLP_Benchmarks.docx',
    docCode: 'AURA-DOC-02',
    subtitle: 'Technical Architecture, Cloud Firestore Hardening & NLP Benchmarks',
  },
  {
    inputMd: 'docs/07_Deployment_and_Database_Architecture.md',
    outputDocx: 'docs/07_Deployment_and_Database_Architecture.docx',
    docCode: 'AURA-DOC-07',
    subtitle: 'Deployment & Cloud Database Architecture Guide',
  },
  {
    inputMd: 'docs/08_AURA_Comprehensive_Test_Plan.md',
    outputDocx: 'docs/08_AURA_Comprehensive_Test_Plan.docx',
    docCode: 'AURA-DOC-08',
    subtitle: 'Comprehensive User Acceptance Test (UAT) Plan (v3.0 · TC-01 to TC-54)',
  },
  {
    inputMd: 'docs/09_Production_Rollout_and_AI_Reliability_Guide.md',
    outputDocx: 'docs/09_Production_Rollout_and_AI_Reliability_Guide.docx',
    docCode: 'AURA-DOC-09',
    subtitle: 'Production Rollout, AI Capacity Scaling & Offline Resilience Guide (40-CHW Deployment)',
  },
  {
    inputMd: 'docs/10_Zambia_DPA_Data_Residency_and_Edge_AI_Guarantee.md',
    outputDocx: 'docs/10_Zambia_DPA_Data_Residency_and_Edge_AI_Guarantee.docx',
    docCode: 'AURA-DOC-10',
    subtitle: 'Zambia Data Protection Act (2021), In-Country Residency & Edge AI Guarantee',
  },
  {
    inputMd: 'docs/11_Icibemba_Cinyanja_Codesign_and_Voice_Collection_Guide.md',
    outputDocx: 'docs/11_Icibemba_Cinyanja_Codesign_and_Voice_Collection_Guide.docx',
    docCode: 'AURA-DOC-11',
    subtitle: 'Icibemba & Cinyanja Co-Design Workshop, Phrase Templates & Voice Recording SOP',
  },
  {
    inputMd: 'docs/12_AURA_CHW_User_Training_Manual.md',
    outputDocx: 'docs/12_AURA_CHW_User_Training_Manual.docx',
    docCode: 'AURA-DOC-12',
    subtitle: 'Community Health Worker (CHW) User Training Manual — English Workshop Edition',
  },
  {
    inputMd: 'docs/13_AURA_Security_Architecture_and_Pentest_Plan.md',
    outputDocx: 'docs/13_AURA_Security_Architecture_and_Pentest_Plan.docx',
    docCode: 'AURA-DOC-13',
    subtitle: 'Security Architecture, Vulnerability Review & Penetration Test Plan',
  },
];

function loadBrandingPng(relPath: string): Buffer | null {
  try {
    const full = path.resolve(process.cwd(), relPath);
    if (fs.existsSync(full)) return fs.readFileSync(full);
  } catch {
    // Fallback to text-only banner if asset missing
  }
  return null;
}

const COAT_OF_ARMS_PNG = loadBrandingPng('public/assets/aistudio/zambia_coat_of_arms_539b5964.png');
const AURA_LOGO_PNG = loadBrandingPng('public/assets/aistudio/logo_01_f088e1a1.png');

function parseInlineRuns(
  rawText: string,
  baseOpts: {
    size?: number;
    color?: string;
    bold?: boolean;
    italics?: boolean;
  } = {}
): TextRun[] {
  const size = baseOpts.size ?? 20; // 10pt
  const color = baseOpts.color ?? SLATE_800;
  const text = rawText
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/&ge;/g, '≥')
    .replace(/&le;/g, '≤')
    .replace(/&amp;/g, '&');

  const runs: TextRun[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      runs.push(
        new TextRun({
          text: text.slice(lastIdx, match.index),
          font: 'Calibri',
          size,
          color,
          bold: baseOpts.bold,
          italics: baseOpts.italics,
        })
      );
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      runs.push(
        new TextRun({
          text: token.slice(2, -2),
          font: 'Calibri',
          size,
          color,
          bold: true,
          italics: baseOpts.italics,
        })
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      runs.push(
        new TextRun({
          text: token.slice(1, -1),
          font: 'Consolas',
          size: Math.max(16, size - 2),
          color: BRAND_TEAL,
          bold: baseOpts.bold,
        })
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      runs.push(
        new TextRun({
          text: token.slice(1, -1),
          font: 'Calibri',
          size,
          color,
          bold: baseOpts.bold,
          italics: true,
        })
      );
    }

    lastIdx = match.index + token.length;
  }

  if (lastIdx < text.length) {
    runs.push(
      new TextRun({
        text: text.slice(lastIdx),
        font: 'Calibri',
        size,
        color,
        bold: baseOpts.bold,
        italics: baseOpts.italics,
      })
    );
  }

  if (runs.length === 0) {
    runs.push(new TextRun({ text: '', font: 'Calibri', size, color }));
  }

  return runs;
}

function splitMarkdownTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isMarkdownSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.startsWith('|')) return false;
  const cells = splitMarkdownTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function buildStyledTable(tableLines: string[]): Table {
  const dataLines = tableLines.filter((line, idx) => !(idx === 1 && isMarkdownSeparatorRow(line)));
  const rows = dataLines.map(splitMarkdownTableRow);
  const colCount = Math.max(...rows.map((r) => r.length), 1);

  const tableRows = rows.map((cells, rowIdx) => {
    const isHeader = rowIdx === 0;
    const fill = isHeader
      ? BRAND_TEAL
      : rowIdx % 2 === 1
        ? 'FFFFFF'
        : SLATE_50;

    const paddedCells = Array.from({ length: colCount }, (_, idx) => cells[idx] ?? '');

    return new TableRow({
      tableHeader: isHeader,
      cantSplit: true,
      children: paddedCells.map((cellText) => {
        const lines = cellText.split(/<br\s*\/?>/gi).map((l) => l.trim());
        const paragraphs = lines.map(
          (lineText, lineIdx) =>
            new Paragraph({
              spacing: { before: lineIdx === 0 ? 0 : 40, after: 40, line: 260 },
              children: parseInlineRuns(lineText, {
                size: isHeader ? 19 : 18,
                color: isHeader ? 'FFFFFF' : SLATE_800,
                bold: isHeader,
              }),
            })
        );

        return new TableCell({
          shading: {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill,
          },
          margins: {
            top: 90,
            bottom: 90,
            left: 110,
            right: 110,
          },
          borders: {
            top: { style: BorderStyle.SINGLE, size: 4, color: isHeader ? BRAND_TEAL : BORDER_SLATE },
            bottom: { style: BorderStyle.SINGLE, size: 4, color: isHeader ? BRAND_TEAL : BORDER_SLATE },
            left: { style: BorderStyle.SINGLE, size: 4, color: isHeader ? BRAND_TEAL : BORDER_SLATE },
            right: { style: BorderStyle.SINGLE, size: 4, color: isHeader ? BRAND_TEAL : BORDER_SLATE },
          },
          children: paragraphs,
        });
      }),
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: tableRows,
  });
}

function buildBrandBanner(title: string, target: DocTarget): (Paragraph | Table)[] {
  const bannerCells: TableCell[] = [];
  const noBorders = {
    top: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
    bottom: { style: BorderStyle.SINGLE, size: 18, color: '14B8A6' },
    left: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
    right: { style: BorderStyle.NONE, size: 0, color: BRAND_TEAL },
  };

  if (COAT_OF_ARMS_PNG) {
    bannerCells.push(
      new TableCell({
        width: { size: 15, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL },
        margins: { top: 180, bottom: 180, left: 200, right: 80 },
        borders: noBorders,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 0 },
            children: [
              new ImageRun({
                type: 'png',
                data: COAT_OF_ARMS_PNG,
                transformation: { width: 58, height: 64 },
              }),
            ],
          }),
        ],
      })
    );
  }

  bannerCells.push(
    new TableCell({
      width: {
        size: COAT_OF_ARMS_PNG ? (AURA_LOGO_PNG ? 70 : 85) : AURA_LOGO_PNG ? 85 : 100,
        type: WidthType.PERCENTAGE,
      },
      verticalAlign: VerticalAlign.CENTER,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL },
      margins: { top: 200, bottom: 200, left: COAT_OF_ARMS_PNG ? 120 : 240, right: 160 },
      borders: noBorders,
      children: [
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: `REPUBLIC OF ZAMBIA  ·  MINISTRY OF HEALTH  ·  AURA (${target.docCode})`,
              font: 'Calibri',
              size: 16,
              bold: true,
              color: '99F6E4',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 70 },
          children: [
            new TextRun({
              text: title,
              font: 'Calibri',
              size: 31,
              bold: true,
              color: 'FFFFFF',
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 50 },
          children: [
            new TextRun({
              text: target.subtitle,
              font: 'Calibri',
              size: 19,
              color: 'E2E8F0',
            }),
          ],
        }),
        new Paragraph({
          spacing: { before: 30, after: 0 },
          children: [
            new TextRun({
              text: 'Kasakula Rural Health Centre · Kasama District Health Office · Northern Province, Zambia  |  Updated: 22 December 2026',
              font: 'Calibri',
              size: 16,
              color: 'CCFBF1',
            }),
          ],
        }),
      ],
    })
  );

  if (AURA_LOGO_PNG) {
    bannerCells.push(
      new TableCell({
        width: { size: 15, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL },
        margins: { top: 180, bottom: 180, left: 60, right: 180 },
        borders: noBorders,
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 0 },
            children: [
              new ImageRun({
                type: 'png',
                data: AURA_LOGO_PNG,
                transformation: { width: 58, height: 58 },
              }),
            ],
          }),
        ],
      })
    );
  }

  const bannerTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        cantSplit: true,
        children: bannerCells,
      }),
    ],
  });

  return [
    bannerTable,
    new Paragraph({ spacing: { after: 140 }, children: [] }),
  ];
}

function convertMarkdownToDocxElements(mdContent: string, target: DocTarget): (Paragraph | Table)[] {
  const lines = mdContent.replace(/\r\n/g, '\n').split('\n');
  let docTitle = target.docCode;
  let startIdx = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const t = lines[i].trim();
    if (!t) continue;
    if (t.startsWith('# ')) {
      docTitle = t.slice(2).trim();
      startIdx = i + 1;
    }
    break;
  }

  const elements: (Paragraph | Table)[] = [...buildBrandBanner(docTitle, target)];

  let i = startIdx;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      elements.push(
        new Paragraph({
          spacing: { before: 80, after: 120 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 6, color: BORDER_SLATE },
          },
          children: [],
        })
      );
      i += 1;
      continue;
    }

    // Fenced code blocks
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // Skip closing fence

      codeLines.forEach((codeLine, idx) => {
        elements.push(
          new Paragraph({
            spacing: {
              before: idx === 0 ? 80 : 0,
              after: idx === codeLines.length - 1 ? 120 : 20,
              line: 240,
            },
            indent: { left: 200, right: 200 },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: SLATE_100 },
            border: {
              left: { style: BorderStyle.SINGLE, size: 12, color: BRAND_TEAL },
            },
            children: [
              new TextRun({
                text: codeLine || ' ',
                font: 'Consolas',
                size: 17,
                color: SLATE_900,
              }),
            ],
          })
        );
      });
      continue;
    }

    // Markdown table
    if (trimmed.startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i]);
        i += 1;
      }
      if (tableLines.length > 0) {
        elements.push(buildStyledTable(tableLines));
        elements.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      }
      continue;
    }

    // Headings
    if (trimmed.startsWith('## ')) {
      elements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          keepNext: true,
          spacing: { before: 240, after: 100 },
          border: {
            bottom: { style: BorderStyle.SINGLE, size: 8, color: BRAND_TEAL_LIGHT },
          },
          children: parseInlineRuns(trimmed.slice(3).trim(), {
            size: 27,
            color: BRAND_TEAL,
            bold: true,
          }),
        })
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          keepNext: true,
          spacing: { before: 180, after: 70 },
          children: parseInlineRuns(trimmed.slice(4).trim(), {
            size: 23,
            color: SLATE_900,
            bold: true,
          }),
        })
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      elements.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          keepNext: true,
          spacing: { before: 120, after: 50 },
          children: parseInlineRuns(trimmed.slice(5).trim(), {
            size: 21,
            color: BRAND_TEAL,
            bold: true,
          }),
        })
      );
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('> ')) {
      elements.push(
        new Paragraph({
          spacing: { before: 80, after: 100, line: 270 },
          indent: { left: 200, right: 160 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: BRAND_TEAL_CALLOUT },
          border: {
            left: { style: BorderStyle.SINGLE, size: 16, color: BRAND_TEAL },
          },
          children: parseInlineRuns(trimmed.slice(2).trim(), {
            size: 20,
            color: SLATE_800,
          }),
        })
      );
      i += 1;
      continue;
    }

    // Bullet lists (top-level or nested 2+ spaces)
    const bulletMatch = line.match(/^(\s*)[-*]\s+(.+)$/);
    if (bulletMatch) {
      const indentSpaces = bulletMatch[1].length;
      const level = indentSpaces >= 2 ? 1 : 0;
      const content = bulletMatch[2].trim();
      elements.push(
        new Paragraph({
          spacing: { before: 30, after: 50, line: 270 },
          indent: {
            left: level === 1 ? 620 : 340,
            hanging: 180,
          },
          children: [
            new TextRun({
              text: level === 1 ? '◦  ' : '•  ',
              font: 'Calibri',
              size: 20,
              bold: true,
              color: BRAND_TEAL,
            }),
            ...parseInlineRuns(content, { size: 20, color: SLATE_800 }),
          ],
        })
      );
      i += 1;
      continue;
    }

    // Numbered lists (top-level or nested)
    const numMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (numMatch) {
      const indentSpaces = numMatch[1].length;
      const level = indentSpaces >= 2 ? 1 : 0;
      const numLabel = `${numMatch[2]}. `;
      const content = numMatch[3].trim();
      elements.push(
        new Paragraph({
          spacing: { before: 30, after: 55, line: 270 },
          indent: {
            left: level === 1 ? 640 : 340,
            hanging: 220,
          },
          children: [
            new TextRun({
              text: numLabel,
              font: 'Calibri',
              size: 20,
              bold: true,
              color: BRAND_TEAL,
            }),
            ...parseInlineRuns(content, { size: 20, color: SLATE_800 }),
          ],
        })
      );
      i += 1;
      continue;
    }

    // Regular paragraph
    elements.push(
      new Paragraph({
        spacing: { before: 40, after: 80, line: 276 },
        children: parseInlineRuns(trimmed, { size: 20, color: SLATE_800 }),
      })
    );
    i += 1;
  }

  return elements;
}

async function generateAllBrandedDocs(): Promise<void> {
  for (const target of DOC_TARGETS) {
    const mdPath = path.resolve(process.cwd(), target.inputMd);
    const outPath = path.resolve(process.cwd(), target.outputDocx);
    const mdRaw = fs.readFileSync(mdPath, 'utf-8');
    const bodyChildren = convertMarkdownToDocxElements(mdRaw, target);

    const doc = new Document({
      title: `${target.docCode} — AURA Documentation`,
      creator: 'AURA Health Platform (Kasakula RHC & Kasama DHO)',
      description: target.subtitle,
      sections: [
        {
          properties: {
            titlePage: true,
            page: {
              margin: {
                top: 900,
                right: 900,
                bottom: 900,
                left: 900,
              },
            },
          },
          headers: {
            first: new Header({ children: [] }),
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  border: {
                    bottom: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
                  },
                  spacing: { after: 80 },
                  children: [
                    new TextRun({
                      text: `AURA  ·  ${target.docCode}  |  Kasakula RHC & Kasama District Health Office`,
                      font: 'Calibri',
                      size: 16,
                      color: SLATE_600,
                    }),
                  ],
                }),
              ],
            }),
          },
          footers: {
            first: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({
                      text: `AURA Community Health Platform  ·  ${target.docCode}  ·  Page 1`,
                      font: 'Calibri',
                      size: 16,
                      color: SLATE_600,
                    }),
                  ],
                }),
              ],
            }),
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  border: {
                    top: { style: BorderStyle.SINGLE, size: 4, color: BORDER_SLATE },
                  },
                  spacing: { before: 60 },
                  children: [
                    new TextRun({
                      text: `AURA Community Health Platform  ·  ${target.docCode}  ·  Page `,
                      font: 'Calibri',
                      size: 16,
                      color: SLATE_600,
                    }),
                    new TextRun({
                      children: [PageNumber.CURRENT],
                      font: 'Calibri',
                      size: 16,
                      bold: true,
                      color: BRAND_TEAL,
                    }),
                    new TextRun({
                      text: ' of ',
                      font: 'Calibri',
                      size: 16,
                      color: SLATE_600,
                    }),
                    new TextRun({
                      children: [PageNumber.TOTAL_PAGES],
                      font: 'Calibri',
                      size: 16,
                      bold: true,
                      color: BRAND_TEAL,
                    }),
                  ],
                }),
              ],
            }),
          },
          children: bodyChildren,
        },
      ],
    });

    const buf = await Packer.toBuffer(doc);
    fs.writeFileSync(outPath, buf);
    console.log(`Generated ${target.outputDocx} (${buf.byteLength} bytes)`);
  }
}

void generateAllBrandedDocs();
