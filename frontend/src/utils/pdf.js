/* globals document, setTimeout */
import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

export function buildLetterHtml(content, { title, recipient, date } = {}) {
  const safeContent = escapeHtml(content);
  const paragraphs = safeContent
    .split(/\n{2,}/)
    .filter(Boolean)
    .map(p => p.trim().replace(/\n/g, '<br/>'))
    .map(p => `<p>${p}</p>`)
    .join('');

  const safeTitle = escapeHtml(title || 'Legal Letter');
  const safeRecipient = escapeHtml(recipient || '');
  const safeDate = escapeHtml(date || new Date().toLocaleDateString());

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
  @page { size: A4; margin: 18mm 20mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: Georgia, 'Times New Roman', Times, serif;
    color: #1a1a1a;
    background: #fff;
    line-height: 1.55;
    -webkit-print-color-adjust: exact;
  }
  .sheet {
    max-width: 210mm;
    margin: 0 auto;
    padding: 40px 44px 32px;
    border: 1px solid #ccc;
    border-radius: 2px;
    box-shadow: 0 2px 12px rgba(0,0,0,0.06);
  }
  .letterhead {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    border-bottom: 2px solid #111;
    padding-bottom: 10px;
    margin-bottom: 28px;
  }
  .brand { font-size: 19px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; }
  .date { font-size: 13px; color: #444; font-style: italic; }
  .recipient { font-size: 14.5px; margin-bottom: 20px; color: #222; }
  .recipient b { font-weight: 600; }
  .subject {
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    font-size: 13px;
    margin-bottom: 22px;
    color: #333;
  }
  .body p { font-size: 15px; margin-bottom: 14px; text-align: left; }
  .footer {
    margin-top: 32px;
    padding-top: 10px;
    border-top: 1px solid #ddd;
    font-size: 11px;
    color: #888;
    font-style: italic;
  }
  @media print {
    .sheet { box-shadow: none; border: none; padding: 0; }
    body { background: #fff; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="letterhead">
      <span class="brand">Gig Shield</span>
      <span class="date">${safeDate}</span>
    </div>
    ${safeRecipient ? `<div class="recipient">To: <b>${safeRecipient}</b></div>` : ''}
    <div class="subject">Subject: ${safeTitle}</div>
    <div class="body">${paragraphs}</div>
    <div class="footer">AI-generated draft. Review before sending. Not a substitute for legal advice.</div>
  </div>
</body>
</html>`;
}

export async function generatePDF(htmlContent, opts = {}) {
  const html = buildLetterHtml(htmlContent, opts);
  try {
    const { uri } = await Print.printToFileAsync({ html });
    return uri;
  } catch (err) {
    throw new Error('Failed to generate PDF: ' + (err.message || 'unknown error'));
  }
}

export async function sharePDF(uri) {
  try {
    if (Platform.OS === 'web') return;
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Share Legal Document',
      });
    }
  } catch (err) {
    throw new Error('Failed to share PDF: ' + (err.message || 'unknown error'));
  }
}

export function printLetterPdf(html) {
  return new Promise(resolve => {
    if (typeof document === 'undefined') {
      resolve();
      return;
    }
    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.title = 'Print letter';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    let fired = false;
    const fire = () => {
      if (fired) return;
      fired = true;
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => {
        iframe.remove();
        resolve();
      }, 1200);
    };

    iframe.onload = fire;
    setTimeout(fire, 150);
  });
}
