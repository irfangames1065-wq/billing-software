import html2canvas from "html2canvas";
import jsPDF from "jspdf";

const colorCache = new Map<string, string>();

function colorToRgb(colorStr: string): string {
  if (colorCache.has(colorStr)) return colorCache.get(colorStr)!;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return '#000000';
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = colorStr;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const res = a === 0 ? 'rgba(0, 0, 0, 0)' : a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`;
    colorCache.set(colorStr, res);
    return res;
  } catch (e) {
    return '#000000';
  }
}

function sanitizeColorString(str: string): string {
  return str.replace(/(?:oklch|oklab|lch|lab|color|color-mix|hwb)\([^\(\)]+(?:\([^\(\)]+\)[^\(\)]*)*\)/gi, (match) => {
    return colorToRgb(match);
  });
}

export function prepareForHtml2Canvas(element: HTMLElement) {
  const stylesToRestore: Array<{el: HTMLElement, prop: string, val: string}> = [];
  try {
    const allElements = [element, ...Array.from(element.querySelectorAll('*'))] as HTMLElement[];
    for (const el of allElements) {
      if (!el || !el.style) continue;
      const computed = window.getComputedStyle(el);

      // Removed dimension freezing hack as it interferes with onclone isolation

      // Fix unsupported CSS color functions
      const colorOverrides: Record<string, string> = {};
      for (let i = 0; i < computed.length; i++) {
        const prop = computed[i];
        const val = computed.getPropertyValue(prop);
        if (val && /(?:oklch|oklab|lch|lab|color|color-mix|hwb)\(/i.test(val)) {
          colorOverrides[prop] = sanitizeColorString(val);
        }
      }

      for (const [prop, val] of Object.entries(colorOverrides)) {
        stylesToRestore.push({el, prop, val: el.style.getPropertyValue(prop)});
        el.style.setProperty(prop, val, 'important');
      }
    }
  } catch (e) {
    console.warn("Error preparing element for html2canvas:", e);
  }
  return stylesToRestore;
}

export function restoreAfterHtml2Canvas(stylesToRestore: Array<{el: HTMLElement, prop: string, val: string}>) {
  try {
    for (const {el, prop, val} of stylesToRestore) {
      if (val === '') {
        el.style.removeProperty(prop);
      } else {
        el.style.setProperty(prop, val);
      }
    }
  } catch (e) {
    console.warn("Error restoring element styles:", e);
  }
}

export async function downloadPdf(elementId: string, filename: string, isThermal: boolean = false) {
  const element = document.getElementById(elementId);
  if (!element) return false;

  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn("Font loading wait error:", e);
    }
  }

  const stylesToRestore = prepareForHtml2Canvas(element);

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: 1920,
      windowHeight: 1080,
      onclone: (clonedDoc) => {
        const clonedElement = clonedDoc.getElementById(elementId);
        if (clonedElement) {
          const fontStyle = clonedDoc.createElement('style');
          fontStyle.textContent = `
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Regular.ttf') format('truetype');
              font-weight: 400;
              font-style: normal;
              font-display: block;
            }
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Bold.ttf') format('truetype');
              font-weight: 700;
              font-style: normal;
              font-display: block;
            }
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Bold.ttf') format('truetype');
              font-weight: bold;
              font-style: normal;
              font-display: block;
            }
          `;
          clonedDoc.head.appendChild(fontStyle);

          let current = clonedElement.parentElement;
          while (current && current !== clonedDoc.body) {
            current.style.transform = 'none';
            current.style.overflow = 'visible';
            current = current.parentElement;
          }
          
          clonedElement.style.position = 'absolute';
          clonedElement.style.top = '0px';
          clonedElement.style.left = '0px';
          clonedElement.style.zIndex = '9999';
          clonedElement.style.transform = 'none';
          clonedElement.style.maxWidth = 'none';
          clonedElement.style.width = isThermal ? '604px' : '794px';
          clonedElement.style.margin = '0px';
        }
      }
    });
    
    restoreAfterHtml2Canvas(stylesToRestore);

    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    
    const pdfWidth = isThermal ? 80 : 210;
    const margin = isThermal ? 0 : 10;
    
    const innerWidth = pdfWidth - (margin * 2);
    const imgProps = { width: canvas.width, height: canvas.height };
    const pdfHeight = (imgProps.height * innerWidth) / imgProps.width + (margin * 2);

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pdfWidth, pdfHeight],
    });

    doc.addImage(imgData, 'JPEG', margin, margin, innerWidth, pdfHeight - (margin * 2));
    let cleanBase = sanitizePdfNamePart(filename.endsWith(".pdf") ? filename.slice(0, -4) : filename) || "document";
    if (/^(purchase_bill_|purchase_tax_|purchase_|PUR)/i.test(cleanBase) || /PUR[_-]/i.test(cleanBase)) {
      try {
        const domEl = document.getElementById(elementId);
        let supFromDom = '';
        if (domEl) {
          const txt = domEl.innerText || domEl.textContent || '';
          const m = txt.match(/To:\s*([^\n\r]+)/);
          if (m && m[1]) supFromDom = m[1].trim();
        }
        if (supFromDom && !/^(cash|cash\s+(purchase|supplier)|supplier|unknown|unnamed)$/i.test(supFromDom)) {
          const clSup = sanitizePdfNamePart(supFromDom).slice(0, 60);
          const docPart = cleanBase.replace(/^(purchase_bill_|purchase_tax_|purchase_)/i, '');
          if (clSup && !cleanBase.includes(clSup)) {
            cleanBase = `${docPart}_${clSup}`;
          }
        }
      } catch (_err) {}
    }
    doc.setProperties({
      title: cleanBase,
      subject: 'Purchase Bill',
      author: 'Billing Software',
      creator: 'Billing Software'
    });
    doc.save(`${cleanBase}.pdf`);
    
    return true;
  } catch (error) {
    restoreAfterHtml2Canvas(stylesToRestore);
    console.error("Error generating PDF:", error);
    return false;
  }
}

export async function getPdfBlob(elementId: string, isThermal: boolean = false, filename: string = 'Purchase Bill'): Promise<Blob | null> {
  const element = document.getElementById(elementId);
  if (!element) return null;

  if (typeof document !== 'undefined' && document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn("Font loading wait error:", e);
    }
  }

  const stylesToRestore = prepareForHtml2Canvas(element);

  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      windowWidth: 1920,
      windowHeight: 1080,
      onclone: (clonedDoc) => {
        const clonedElement = clonedDoc.getElementById(elementId);
        if (clonedElement) {
          const fontStyle = clonedDoc.createElement('style');
          fontStyle.textContent = `
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Regular.ttf') format('truetype');
              font-weight: 400;
              font-style: normal;
              font-display: block;
            }
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Bold.ttf') format('truetype');
              font-weight: 700;
              font-style: normal;
              font-display: block;
            }
            @font-face {
              font-family: 'Noto Sans Tamil';
              src: url('/fonts/NotoSansTamil-Bold.ttf') format('truetype');
              font-weight: bold;
              font-style: normal;
              font-display: block;
            }
          `;
          clonedDoc.head.appendChild(fontStyle);

          let current = clonedElement.parentElement;
          while (current && current !== clonedDoc.body) {
            current.style.transform = 'none';
            current.style.overflow = 'visible';
            current = current.parentElement;
          }
          
          clonedElement.style.position = 'absolute';
          clonedElement.style.top = '0px';
          clonedElement.style.left = '0px';
          clonedElement.style.zIndex = '9999';
          clonedElement.style.transform = 'none';
          clonedElement.style.maxWidth = 'none';
          clonedElement.style.width = isThermal ? '604px' : '794px';
          clonedElement.style.margin = '0px';
        }
      }
    });

    restoreAfterHtml2Canvas(stylesToRestore);

    const imgData = canvas.toDataURL('image/jpeg', 0.98);
    
    const pdfWidth = isThermal ? 80 : 210;
    const margin = isThermal ? 0 : 10;
    
    const innerWidth = pdfWidth - (margin * 2);
    const imgProps = { width: canvas.width, height: canvas.height };
    const pdfHeight = (imgProps.height * innerWidth) / imgProps.width + (margin * 2);

    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: [pdfWidth, pdfHeight],
    });

    doc.addImage(imgData, 'JPEG', margin, margin, innerWidth, pdfHeight - (margin * 2));
    doc.setProperties({
      title: filename,
      subject: 'Purchase Bill',
      author: 'Billing Software',
      creator: 'Billing Software'
    });
    return doc.output('blob');
  } catch (error) {
    restoreAfterHtml2Canvas(stylesToRestore);
    console.error("Error generating PDF Blob:", error);
    return null;
  }
}


/**
 * Sanitize a string segment for use in PDF filenames.
 * - Preserves Tamil and English letters, numbers, spaces, underscores, and hyphens.
 * - Replaces slashes, backslashes, colons, and illegal filesystem characters.
 * - Collapses consecutive spaces and trims leading/trailing whitespace.
 */
export function sanitizePdfNamePart(str: string): string {
  if (!str || typeof str !== 'string') return '';
  return str
    .normalize('NFC')
    .replace(/[/\\:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
}

/**
 * Centrally generate a standard PDF filename across the Billing Software:
 * Purchase Bills: Supplier Name + Bill Number (e.g. சில்லரை_வியாபாரம்_PUR_2026-27_461.pdf)
 * Sales Bills: Customer Name + Bill Number (e.g. CUSTOMER_NAME_SAL_2026-27_123.pdf)
 * Other Documents: Party Name + Document Number
 * Fallback: Clean Document Number (if party name unavailable)
 */
export function generateBillPdfFilename(data: any, fallbackDocType: string = 'bill'): string {
  const party = data?.party;
  
  // 1. Extract the actual party name
  let rawPartyName = (
    (typeof party?.name === 'string' && party.name.trim()) ||
    (typeof party?.nameTamil === 'string' && party.nameTamil.trim()) ||
    (typeof data?.partyName === 'string' && data.partyName.trim()) ||
    (typeof data?.partyNameTamil === 'string' && data.partyNameTamil.trim()) ||
    (typeof data?.buyerDetails?.name === 'string' && data.buyerDetails.name.trim()) ||
    (typeof data?.customerName === 'string' && data.customerName.trim()) ||
    (typeof data?.supplierName === 'string' && data.supplierName.trim()) ||
    (typeof data?.clientName === 'string' && data.clientName.trim()) ||
    ''
  );

  // If party name is a generic UI placeholder and no actual party entity exists
  const isGenericPlaceholder = /^(cash|cash\s+(purchase|sale|supplier|customer)|customer|supplier|unknown|unnamed|client\s+name)$/i.test(rawPartyName);
  if (isGenericPlaceholder && (!party?.id && !data?.partyId)) {
    rawPartyName = '';
  }

  // 2. Extract document number / bill number
  const rawDocNo = (
    (typeof data?.billNumber === 'string' && data.billNumber.trim()) ||
    (typeof data?.documentNo === 'string' && data.documentNo.trim()) ||
    (typeof data?.quotationNo === 'string' && data.quotationNo.trim()) ||
    (typeof data?.invoiceNo === 'string' && data.invoiceNo.trim()) ||
    (typeof data?.refNo === 'string' && data.refNo.trim()) ||
    (data?.id ? String(data.id).slice(0, 8) : '') ||
    fallbackDocType ||
    'bill'
  );

  const cleanParty = sanitizePdfNamePart(rawPartyName).slice(0, 60).replace(/^[-_]+|[-_]+$/g, '');
  const cleanDocNo = sanitizePdfNamePart(rawDocNo).slice(0, 60).replace(/^[-_]+|[-_]+$/g, '');

  let baseName = '';
  if (cleanDocNo && cleanParty) {
    baseName = `${cleanDocNo}_${cleanParty}`;
  } else if (cleanDocNo) {
    baseName = cleanDocNo;
  } else if (cleanParty) {
    baseName = cleanParty;
  } else {
    baseName = fallbackDocType || 'bill';
  }

  baseName = baseName.replace(/_+/g, '_').replace(/^[-_]+|[-_]+$/g, '');
  return baseName;
}
