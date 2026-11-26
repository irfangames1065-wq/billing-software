import React, { useRef, useState, useEffect, useCallback } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Printer, Download, MessageCircle, X, ZoomIn, ZoomOut, Save as SaveIcon } from "lucide-react"
import { TaxInvoiceTemplate, TaxInvoiceTemplateProps } from "./TaxInvoiceTemplate"
import { ThermalBillTemplate } from "./ThermalBillTemplate"
import { DebitCreditNoteTemplate, DebitCreditNoteTemplateProps } from "./DebitCreditNoteTemplate"
import { PurchaseTaxBillTemplate } from "./PurchaseTaxBillTemplate"
import { QuotationTemplate } from "./QuotationTemplate"
import { downloadPdf, getPdfBlob, generateBillPdfFilename } from "@/lib/pdf"
import { generateWhatsAppLink } from "@/lib/whatsapp"
import { DocumentViewer, DocumentViewerRef } from "@/components/ui/DocumentViewer"

interface BillPreviewModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  templateType: "tax" | "rough" | "debit_note" | "credit_note" | "purchase_tax" | string
  data: any
  onSave?: () => void
  isSaving?: boolean
}


export function BillPreviewModal({ open, onOpenChange, templateType, data, onSave, isSaving }: BillPreviewModalProps) {
  const [isGenerating, setIsGenerating] = useState(false)
  const [showWaInput, setShowWaInput] = useState(false)
  const [currentZoom, setCurrentZoom] = useState(1)
  const viewerRef = useRef<DocumentViewerRef>(null)
  
  const handleOpenChange = (newOpen: boolean) => {
    onOpenChange(newOpen)
  }
  const [waNumber, setWaNumber] = useState(data.phone || "")
  const [selfSend, setSelfSend] = useState(false)
  
  const [hideBankDetails, setHideBankDetails] = useState(false)
  const [hideSignature, setHideSignature] = useState(false)
  
  const normType = (templateType || "").toLowerCase()
  const isDC = normType === "debit_note" || normType === "credit_note" || normType === "debit note" || normType === "credit note" || normType === "debit-note" || normType === "credit-note" || normType.includes("debit") || normType.includes("credit")
  const isPurchaseTax = !isDC && (
    normType === "purchase_tax" ||
    normType === "purchase-tax" ||
    normType === "purchase_bill" ||
    normType === "purchase bill" ||
    ((normType === "tax" || normType === "tax_invoice" || normType === "tax invoice" || normType === "gst" || normType === "eway") && (
      data?.type === "purchase" ||
      data?.documentType === "PURCHASE BILL" ||
      data?.documentType === "PURCHASE TAX BILL" ||
      data?.title === "PURCHASE BILL" ||
      data?.title === "PURCHASE TAX BILL"
    ))
  )
  const isQuotation = normType === "quotation"
  const isSalesTax = !isDC && !isPurchaseTax && !isQuotation && (normType === "tax" || normType === "tax_invoice" || normType === "tax invoice" || normType === "gst" || normType === "eway")
  const isRough = !isDC && !isPurchaseTax && !isSalesTax && !isQuotation
  const elementId = isDC 
    ? "dc-preview-element" 
    : isQuotation ? "quotation-preview-element" : isPurchaseTax ? "purchase-tax-preview-element" : isSalesTax ? "tax-preview-element" : "invoice-preview-element"

  const handleZoomIn = useCallback(() => {
    viewerRef.current?.zoomIn()
  }, [])
  
  const handleZoomOut = useCallback(() => {
    viewerRef.current?.zoomOut()
  }, [])

  const withUnscaledWrapper = async (callback: (targetId: string) => Promise<void> | void) => {
    const targetId = document.getElementById(elementId) 
      ? elementId 
      : (document.getElementById("purchase-tax-preview-element") ? "purchase-tax-preview-element" : "tax-preview-element")
    const sourceEl = document.getElementById(targetId)
    if (!sourceEl) {
      console.error("Preview source element not found:", targetId)
      return
    }

    if (viewerRef.current) {
      await viewerRef.current.resetAndRun(async () => {
        await callback(targetId)
      })
    } else {
      await callback(targetId)
    }
  }

  const handlePrint = async () => {
    await withUnscaledWrapper((targetId) => {
      const printContent = document.getElementById(targetId)
      if (!printContent) return

      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        window.print() // Fallback if popup blocked
        return
      }

      const html = `
        <html>
          <head>
            <title>Print Document</title>
            <!-- Need to copy styles from main window to keep tailwind -->
            ${Array.from(document.styleSheets)
              .map(styleSheet => {
                try {
                  return Array.from(styleSheet.cssRules)
                    .map(rule => rule.cssText)
                    .join('');
                } catch (e) {
                  return '';
                }
              })
              .filter(Boolean)
              .map(css => `<style>${css}</style>`)
              .join('\n')}
            <style>
              @page { 
                ${isRough || isQuotation ? 'margin: 0 !important;' : 'margin: 12mm !important; size: A4 portrait !important;'}
              }
              body { 
                margin: 0 !important; 
                padding: 0 !important;
                -webkit-print-color-adjust: exact !important; 
                print-color-adjust: exact !important; 
              }
              * { 
                box-sizing: border-box; 
                ${isRough ? '-webkit-font-smoothing: none !important; font-smooth: never !important; text-rendering: geometricPrecision !important;' : ''}
              }
              table { page-break-inside: auto; }
              tr { page-break-inside: avoid; page-break-after: auto; break-inside: avoid; }
              thead { display: table-header-group; }
              tfoot { display: table-footer-group; }
              .signature-block, [data-signature] {
                margin-left: auto !important;
                margin-right: 0 !important;
                width: fit-content !important;
                display: flex !important;
                flex-direction: column !important;
                align-items: flex-end !important;
                text-align: right !important;
              }
              img.signature-img, .signature-block img, [data-signature] img, img[alt="Signature"], img[alt*="Sign"] {
                margin-left: auto !important;
                margin-right: 0 !important;
                display: block !important;
              }
            </style>
          </head>
          <body>
            ${printContent.outerHTML}
            <script>
              setTimeout(() => {
                window.print();
                window.close();
              }, 500);
            <\/script>
          </body>
        </html>
      `
      printWindow.document.open()
      printWindow.document.write(html)
      printWindow.document.close()
    })
  }

  const transliterateTamil = (text: string) => {
    if (!text) return '';
    const knownMap: Record<string, string> = {
      'கே.ஆர்.எஸ் ஏஜென்சிஸ்': 'K.R.S-Agencies',
      'வெங்கடேஸ்வரா ஸ்க்ராப்ஸ்': 'Venkateswara-Scraps',
      'ஏ.வி.எம் ஸ்க்ராப் பையர்ஸ்': 'A.V.M-Scrap-Buyers',
      'கணேஷ் வேஸ்ட் பேப்பர் மார்ட்': 'Ganesh-Waste-Paper-Mart',
      'குமரன் பிளாஸ்டிக்ஸ்': 'Kumaran-Plastics',
      'நேஷனல் மெட்டல்ஸ் லிமிடெட்': 'National-Metals-Ltd',
      'சிவா ஸ்க்ராப்ஸ்': 'Siva-Scraps',
      'சென்னை சூப்பர் ஸ்க்ராப்ஸ்': 'Chennai-Super-Scraps',
      'திருச்சி மெட்டல் வொர்க்ஸ்': 'Trichy-Metal-Works',
      'கோவை ஐரன் & ஸ்டீல்ஸ்': 'Kovai-Iron-Steels',
      'மதுரை ஸ்க்ராப் டீலர்ஸ்': 'Madurai-Scrap-Dealers',
      'சேலம் பிளாஸ்டிக் ரீசைக்ளர்ஸ்': 'Salem-Plastic-Recyclers',
      'ஈரோடு பேப்பர் மில்ஸ்': 'Erode-Paper-Mills',
      'திருப்பூர் ஸ்க்ராப் டிரேடர்ஸ்': 'Tirupur-Scrap-Traders',
      'வேலூர் மெட்டல்ஸ்': 'Vellore-Metals',
      'தஞ்சாவூர் ஓல்ட் பேப்பர்ஸ்': 'Thanjavur-Old-Papers',
      'கரூர் ஸ்டீல் ஸ்க்ராப்ஸ்': 'Karur-Steel-Scraps',
      'ரமேஷ்': 'Ramesh',
      'சுரேஷ்': 'Suresh',
      'சிவா': 'Siva',
      'கார்த்திக்': 'Karthik',
      'கோபி': 'Gopi',
      'அம்மன் பவுண்டரி': 'Amman-Foundry',
      'ராயல் பிளாஸ்டிக்ஸ் ரீசைக்ளிங்': 'Royal-Plastics-Recycling',
      'மதுரை ஸ்க்ராப்ஸ்': 'Madurai-Scraps',
      'பிரகாஷ்': 'Prakash',
      'முத்து': 'Muthu',
      'கண்ணன்': 'Kannan',
      'டி.என். மெட்டல் டிரேடர்ஸ்': 'T.N-Metal-Traders',
      'பவானி இண்டஸ்ட்ரீஸ்': 'Bhavani-Industries',
      'விஜய்': 'Vijay',
      'செல்வம்': 'Selvam',
      'கவுதம்': 'Gowtham',
      'அசோக்': 'Ashok',
      'இராமநாதபுரம்': 'Ramanathapuram',
      'குமார்(மாவட்டம்)': 'Kumar(Mavattam)'
    };
    const t = String(text).trim().normalize('NFC');
    if (knownMap[t]) return knownMap[t];
    const pulliMap: Record<string, string> = {
      'க்': 'k', 'ங்': 'ng', 'ச்': 'ch', 'ஞ்': 'nj', 'ட்': 't', 'ண்': 'n',
      'த்': 'th', 'ந்': 'n', 'ன்': 'n', 'ப்': 'p', 'ம்': 'm', 'ய்': 'y',
      'ர்': 'r', 'ற்': 'r', 'ல்': 'l', 'ள்': 'l', 'ழ்': 'zh', 'வ்': 'v',
      'ஷ்': 'sh', 'ஸ்': 's', 'ஹ்': 'h', 'ஜ்': 'j', 'க்ஷ்': 'ksh'
    };
    const vowelMap: Record<string, string> = {
      'அ': 'A', 'ஆ': 'Aa', 'இ': 'I', 'ஈ': 'Ee', 'உ': 'U', 'ஊ': 'Oo',
      'எ': 'E', 'ஏ': 'Ae', 'ஐ': 'Ai', 'ஒ': 'O', 'ஓ': 'Oa', 'ஔ': 'Au'
    };
    const vowelSignMap: Record<string, string> = {
      'ா': 'aa', 'ி': 'i', 'ீ': 'ee', 'ு': 'u', 'ூ': 'oo',
      'ெ': 'e', 'ே': 'ae', 'ை': 'ai', 'ொ': 'o', 'ோ': 'oa', 'ௌ': 'au'
    };
    const consonantBaseMap: Record<string, string> = {
      'க': 'ka', 'ங': 'nga', 'ச': 'cha', 'ஞ': 'nja', 'ட': 'ta', 'ண': 'na',
      'த': 'tha', 'ந': 'na', 'ன': 'na', 'ப': 'pa', 'ம': 'ma', 'ய': 'ya',
      'ர': 'ra', 'ற': 'ra', 'ல': 'la', 'ள': 'la', 'ழ': 'zha', 'வ': 'va',
      'ஷ': 'sha', 'ஸ': 'sa', 'ஹ': 'ha', 'ஜ': 'ja', 'க்ஷ': 'ksha'
    };
    let r = '', i = 0;
    while (i < t.length) {
      const two = t.substr(i, 2);
      if (pulliMap[two]) { r += pulliMap[two]; i += 2; continue; }
      const ch = t[i], nx = t[i + 1];
      if (nx === '\u0BCD') {
        const cj = ch + nx;
        if (pulliMap[cj]) { r += pulliMap[cj]; i += 2; continue; }
      }
      if (vowelSignMap[nx]) {
        const b = pulliMap[ch + '\u0BCD'] || (consonantBaseMap[ch] ? consonantBaseMap[ch].replace(/a$/, '') : '');
        if (b) { r += b + vowelSignMap[nx]; i += 2; continue; }
      }
      if (vowelMap[ch]) { r += vowelMap[ch]; i++; continue; }
      if (consonantBaseMap[ch]) { r += consonantBaseMap[ch]; i++; continue; }
      r += ch; i++;
    }
    return r.replace(/([a-zA-Z])([a-zA-Z]*)/g, (_, f, x) => f.toUpperCase() + x.toLowerCase())
            .replace(/[^\x20-\x7E]/g, '')
            .replace(/[/\\:*?"<>|]/g, '-')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '')
            .trim();
  };

  const getWhatsAppSafeFilename = (name: string) => {
    if (!name) return 'purchase-bill';
    if (!/[^\x20-\x7E]/.test(name)) {
      return name;
    }
    const parts = name.split('_');
    if (parts.length > 1) {
      const docNo = parts[0];
      const party = parts.slice(1).join('_');
      const transliteratedParty = transliterateTamil(party) || party.replace(/[^\x20-\x7E]/g, '');
      return transliteratedParty ? `${docNo}_${transliteratedParty}` : docNo;
    }
    return transliterateTamil(name) || name.replace(/[^\x20-\x7E]/g, '');
  };

  const getPurchasePdfFilename = (billData: any, template: string) => {
    const isPurchase = billData?.type === "purchase" || 
                       /^PUR/i.test(billData?.billNumber || "") || 
                       template?.includes("purchase") || 
                       billData?.documentType?.includes("PURCHASE") ||
                       billData?.title?.includes("PURCHASE");
    
    const rawBillNo = billData?.billNumber || billData?.documentNo || (billData?.id ? `PUR-${billData.id}` : (template || 'purchase-bill'));
    const cleanBillNo = String(rawBillNo)
      .trim()
      .replace(/[/\\:*?"<>|]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .replace(/\.pdf$/i, '') || 'purchase-bill';

    if (!isPurchase) {
      return cleanBillNo;
    }

    const p = billData?.party;
    const isCash = (!p?.id && !billData?.partyId);
    let rawSup = (
      (typeof p?.nameTamil === 'string' && p.nameTamil.trim()) ||
      (typeof p?.tamilName === 'string' && p.tamilName.trim()) ||
      (typeof p?.name === 'string' && p.name.trim()) ||
      (typeof billData?.partyNameTamil === 'string' && billData.partyNameTamil.trim()) ||
      (typeof billData?.partyName === 'string' && billData.partyName.trim()) ||
      (typeof billData?.supplierName === 'string' && billData.supplierName.trim()) ||
      ''
    );

    if (/^(cash|cash\s+(purchase|supplier)|supplier|unknown|unnamed)$/i.test(rawSup) && isCash) {
      rawSup = '';
    }

    const cleanSup = String(rawSup)
      .trim()
      .normalize('NFC')
      .replace(/[/\\:*?"<>|]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 60);

    return cleanSup ? `${cleanBillNo}_${cleanSup}` : cleanBillNo;
  };

  const handleDownloadPdf = async () => {
    setIsGenerating(true)
    await withUnscaledWrapper(async (targetId) => {
      const filename = getPurchasePdfFilename(data, templateType);
      await downloadPdf(targetId, filename, isRough)
    })
    setIsGenerating(false)
  }

  const handleWhatsAppSend = async () => {
    setIsGenerating(true)
    const filename = getPurchasePdfFilename(data, templateType);
    const whatsappFilename = getWhatsAppSafeFilename(filename);
    
    try {
      let pdfBlob: Blob | null = null
      await withUnscaledWrapper(async (targetId) => {
        pdfBlob = await getPdfBlob(targetId, isRough, filename)
      })
      
      if (pdfBlob) {
        const file = new File([pdfBlob], `${whatsappFilename}.pdf`, { type: 'application/pdf', lastModified: Date.now() })
        const capSup = (data?.partyNameTamil || data?.partyName || data?.supplierName || data?.party?.nameTamil || data?.party?.name || '').trim();
        const capText = capSup
          ? `கொள்முதல் விலைப்பட்டியல்: ${data?.billNumber || filename}\nசப்ளையர்: ${capSup}\n\nநன்றி!`
          : `Purchase Bill: ${data?.billNumber || filename}\n\nThank you!`;
        
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: whatsappFilename,
            text: capText
          })
          setIsGenerating(false)
          setShowWaInput(false)
          return
        }
      }
      
      // Fallback if Web Share is not supported
      alert("Direct PDF sharing is not supported by your browser. The PDF will be downloaded, and you can attach it to the WhatsApp chat manually.")
      await withUnscaledWrapper(async (targetId) => {
        await downloadPdf(targetId, getPurchasePdfFilename(data, templateType), isRough)
      })
      
      setTimeout(() => {
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        
        if (waNumber) {
          const cleanedPhone = waNumber.replace(/[^\\d+]/g, '')
          const url = isMobile 
            ? `whatsapp://send?phone=${cleanedPhone}`
            : `https://web.whatsapp.com/send?phone=${cleanedPhone}`
          window.open(url, "_blank")
        }
        
        if (selfSend && data?.settings?.business_profile?.phone) {
          const selfPhone = data.settings.business_profile.phone.replace(/[^\\d+]/g, '')
          setTimeout(() => {
            const selfUrl = isMobile 
              ? `whatsapp://send?phone=${selfPhone}`
              : `https://web.whatsapp.com/send?phone=${selfPhone}`
            window.open(selfUrl, "_blank")
          }, 1000)
        }
        
        setIsGenerating(false)
        setShowWaInput(false)
      }, 500)
    } catch (e) {
      console.error(e)
      setIsGenerating(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent 
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        className="max-w-[1000px] w-[95vw] h-[90dvh] rounded-xl sm:rounded-2xl flex flex-col p-0 overflow-hidden bg-gray-100"
      >

        <DialogHeader className="p-3 sm:px-6 sm:py-4 bg-white border-b border-border flex flex-row items-center justify-between shadow-sm z-10 shrink-0">
          <DialogTitle className="text-sm sm:text-base">Document Preview</DialogTitle>
          <Button variant="ghost" size="icon" onClick={() => handleOpenChange(false)} className="h-7 w-7 rounded-lg text-text-secondary hover:text-text-primary hover:bg-black/5">
            <X className="w-4 h-4" />
          </Button>
        </DialogHeader>

        <DocumentViewer
          ref={viewerRef}
          onZoomChange={(scale) => {
            const valid = (typeof scale === "number" && !isNaN(scale) && isFinite(scale) && scale > 0) ? scale : 1
            setCurrentZoom(valid)
          }}
        >
          <div className="mx-auto shadow-lg print:shadow-none bg-white w-fit max-w-max">
            {isSalesTax && (
              <TaxInvoiceTemplate 
                {...(data as TaxInvoiceTemplateProps)} 
                hideBankDetails={hideBankDetails}
                hideSignature={hideSignature}
              />
            )}
            {isPurchaseTax && (
              <PurchaseTaxBillTemplate 
                {...(data as any)} 
                hideSignature={hideSignature}
              />
            )}
            {isRough && (
              <ThermalBillTemplate 
                {...(data as TaxInvoiceTemplateProps)} 
                title={(data as any).title || ((data as any).type === "purchase" || normType.includes("purchase") ? "PURCHASE BILL" : "ESTIMATE / ROUGH BILL")} 
              />
            )}
            {isQuotation && (
              <div id={elementId}>
                <QuotationTemplate 
                  {...(data as any)}
                />
              </div>
            )}
            {isDC && (
              <DebitCreditNoteTemplate 
                {...(data as DebitCreditNoteTemplateProps)} 
                documentType={normType.includes("debit") ? "Debit Note" : "Credit Note"} 
                documentNo={(data as any).documentNo || (data as any).billNumber || "DRAFT"}
                hideBankDetails={hideBankDetails}
                hideSignature={hideSignature}
              />
            )}
          </div>
        </DocumentViewer>

        <div className="p-3 sm:px-6 sm:py-4 bg-white border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10 shrink-0">
          
          <div className="flex flex-row items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
            {!isRough && (
              <div className="flex items-center justify-center gap-3 bg-surface p-1 px-3 rounded-lg border border-border flex-1 sm:flex-none h-8">
                <label className="flex items-center gap-1.5 text-[11px] text-text-primary cursor-pointer font-semibold">
                  <input 
                    type="checkbox" 
                    checked={!hideBankDetails} 
                    onChange={e => setHideBankDetails(!e.target.checked)} 
                    className="rounded text-primary border-border focus:ring-primary h-3 w-3"
                  />
                  Bank
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-text-primary cursor-pointer font-semibold">
                  <input 
                    type="checkbox" 
                    checked={!hideSignature} 
                    onChange={e => setHideSignature(!e.target.checked)} 
                    className="rounded text-primary border-border focus:ring-primary h-3 w-3"
                  />
                  Sign
                </label>
              </div>
            )}

            <div className="flex items-center justify-center bg-surface border border-border rounded-lg overflow-hidden shrink-0 h-8">
              <Button variant="ghost" size="icon" onClick={handleZoomOut} className="h-8 w-10 rounded-none hover:bg-black/5">
                <ZoomOut className="w-4 h-4" />
              </Button>
              <div className="text-xs font-semibold px-1 w-12 text-center">
                {Math.round(((typeof currentZoom === "number" && !isNaN(currentZoom) && isFinite(currentZoom) && currentZoom > 0) ? currentZoom : 1) * 100)}%
              </div>
              <Button variant="ghost" size="icon" onClick={handleZoomIn} className="h-8 w-10 rounded-none hover:bg-black/5">
                <ZoomIn className="w-4 h-4" />
              </Button>
            </div>
          </div>

          <div className="flex flex-row items-center gap-2 w-full sm:w-auto justify-end">
            <div className="flex flex-row items-center gap-2 flex-1 sm:flex-none justify-center">
              <Button variant="outline" size="sm" onClick={handlePrint} className="flex-1 sm:flex-none h-8 rounded-lg font-medium border-border text-text-primary hover:bg-black/5 px-2">
                <Printer className="w-3.5 h-3.5 mr-1" /> Print
              </Button>
              
              <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={isGenerating} className="flex-1 sm:flex-none h-8 rounded-lg font-medium border-border text-text-primary hover:bg-black/5 px-2">
                <Download className="w-3.5 h-3.5 mr-1" /> {isGenerating ? "..." : "PDF"}
              </Button>

              {showWaInput ? (
                <div className="flex items-center gap-1 bg-surface p-0.5 rounded-lg border border-border h-8 px-1 flex-[2] sm:flex-none min-w-0">
                  <Input 
                    type="tel" 
                    value={waNumber} 
                    onChange={e => setWaNumber(e.target.value)} 
                    placeholder="Phone"
                    className="h-full px-1 w-full min-w-0 text-[11px] border-0 bg-transparent text-text-primary focus:ring-0 outline-none"
                    autoFocus
                    variant="unstyled"
                  />
                  <Button variant="default" size="sm" onClick={handleWhatsAppSend} disabled={isGenerating} className="bg-green-600 hover:bg-green-700 text-white px-2 h-6 rounded-md font-medium shrink-0 text-[10px]">
                    {isGenerating ? "..." : "Send"}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setShowWaInput(false)} className="h-6 w-6 rounded-md shrink-0">
                    <X className="w-3 h-3 text-text-muted" />
                  </Button>
                </div>
              ) : (
                <Button variant="default" size="sm" onClick={() => setShowWaInput(true)} className="flex-1 sm:flex-none bg-green-600 hover:bg-green-700 text-white h-8 rounded-lg font-medium shadow-sm px-2">
                  <MessageCircle className="w-3.5 h-3.5 mr-1" /> WA
                </Button>
              )}
            </div>

            {onSave && (
              <Button variant="default" size="sm" onClick={onSave} disabled={isSaving} className="shrink-0 h-8 rounded-lg bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm px-3">
                <SaveIcon className="w-3.5 h-3.5 mr-1" /> Save
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
