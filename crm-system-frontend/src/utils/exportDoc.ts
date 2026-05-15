import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Document as DocxDocument, Packer, Paragraph, HeadingLevel,
  TextRun, AlignmentType,
} from 'docx';

// ── .md export ──────────────────────────────────────────────
export function downloadMd(title: string, content: string) {
  const blob = new Blob([`# ${title}\n\n${content}`], { type: 'text/markdown' });
  triggerDownload(blob, `${slugify(title)}.md`);
}

// ── PDF export ───────────────────────────────────────────────
export async function downloadPdf(title: string, contentEl: HTMLElement) {
  // Clone so we can mutate without affecting the live DOM
  const clone = contentEl.cloneNode(true) as HTMLElement;
  clone.style.cssText = [
    `position:absolute`,
    `left:-9999px`,
    `top:0`,
    `width:${contentEl.offsetWidth}px`,
    `background:#fff`,
    `color:#1e293b`,
  ].join(';');
  document.body.appendChild(clone);

  try {
    // Replace PDF iframes with a styled placeholder (html2canvas can't capture iframes)
    clone.querySelectorAll<HTMLIFrameElement>('iframe').forEach(iframe => {
      const box = document.createElement('div');
      box.style.cssText =
        'border:1px dashed #cbd5e1;border-radius:8px;padding:14px 18px;background:#f8fafc;' +
        'color:#64748b;font-size:13px;margin:12px 0;display:flex;align-items:center;gap:8px;';
      box.innerHTML = `<span>PDF 첨부: ${iframe.title || '문서'}</span>`;
      iframe.replaceWith(box);
    });

    // Convert all images to inline data-URLs to avoid CORS canvas taint
    const imgs = Array.from(clone.querySelectorAll<HTMLImageElement>('img'));
    await Promise.all(imgs.map(img => fetchAsDataURL(img)));

    const canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      imageTimeout: 20000,
    });

    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

    // Title page header
    pdf.setFontSize(18);
    pdf.setTextColor(30, 41, 59);
    pdf.text(title, 15, 18);
    pdf.setDrawColor(229, 231, 235);
    pdf.line(15, 22, 195, 22);

    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 15;
    const contentW = pageW - margin * 2;
    const imgH = (canvas.height * contentW) / canvas.width;

    let remaining = imgH;
    let firstPage = true;

    while (remaining > 0) {
      const availH = firstPage ? pageH - 30 : pageH - margin * 2;
      const sliceH = Math.min(remaining, availH);
      const srcY = (imgH - remaining) * (canvas.height / imgH);
      const srcH = sliceH * (canvas.height / imgH);

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = Math.round(srcH);
      const ctx = sliceCanvas.getContext('2d')!;
      ctx.drawImage(canvas, 0, srcY, canvas.width, srcH, 0, 0, canvas.width, srcH);

      if (!firstPage) pdf.addPage();
      const yPos = firstPage ? 26 : margin;
      pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', margin, yPos, contentW, sliceH);
      remaining -= sliceH;
      firstPage = false;
    }

    pdf.save(`${slugify(title)}.pdf`);
  } finally {
    document.body.removeChild(clone);
  }
}

async function fetchAsDataURL(img: HTMLImageElement) {
  const src = img.src;
  if (!src || src.startsWith('data:')) return;
  try {
    const res = await fetch(src, { mode: 'cors', credentials: 'omit' });
    if (!res.ok) return;
    const blob = await res.blob();
    await new Promise<void>(resolve => {
      const reader = new FileReader();
      reader.onloadend = () => { img.src = reader.result as string; resolve(); };
      reader.onerror = () => resolve();
      reader.readAsDataURL(blob);
    });
  } catch {
    // Leave original src; html2canvas will attempt with useCORS
  }
}

// ── DOCX export ──────────────────────────────────────────────
export async function downloadDocx(title: string, content: string) {
  const lines = content.split('\n');
  const children: Paragraph[] = [];

  for (const line of lines) {
    if (/^# (.+)/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^# /, ''), heading: HeadingLevel.HEADING_1 }));
    } else if (/^## (.+)/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^## /, ''), heading: HeadingLevel.HEADING_2 }));
    } else if (/^### (.+)/.test(line)) {
      children.push(new Paragraph({ text: line.replace(/^### /, ''), heading: HeadingLevel.HEADING_3 }));
    } else if (/^[-*] (.+)/.test(line)) {
      children.push(new Paragraph({
        children: [new TextRun(line.replace(/^[-*] /, ''))],
        bullet: { level: 0 },
      }));
    } else if (line.trim() === '') {
      children.push(new Paragraph({ text: '' }));
    } else {
      // Strip inline markdown
      const plain = line
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/\*(.+?)\*/g, '$1')
        .replace(/`(.+?)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, '[이미지: $1]')
        .replace(/\[pdf:[^\]]+\]/g, '[PDF 첨부파일]');
      children.push(new Paragraph({
        children: [new TextRun(plain)],
        alignment: AlignmentType.LEFT,
      }));
    }
  }

  const doc = new DocxDocument({
    sections: [{
      properties: {},
      children: [
        new Paragraph({ text: title, heading: HeadingLevel.TITLE }),
        new Paragraph({ text: '' }),
        ...children,
      ],
    }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${slugify(title)}.docx`);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugify(str: string) {
  return str.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '') || 'document';
}
