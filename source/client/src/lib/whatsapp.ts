export function generateWhatsAppLink(
  phone: string,
  billNumber: string,
  partyName: string,
  amount: number
) {
  const text = `Hello ${partyName},\n\nHere is your Bill Summary for Bill No: ${billNumber}.\nGrand Total: ₹${Number(amount).toFixed(2)}\n\nI will be attaching the PDF of your bill in a moment.\n\nThank you!`;
  const encodedText = encodeURIComponent(text);
  
  // Clean phone number (remove all non-digits, optional + prefix)
  const cleanedPhone = phone.replace(/[^\d+]/g, '');
  
  // Detect if mobile
  const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  
  if (isMobile) {
    return `whatsapp://send?phone=${cleanedPhone}&text=${encodedText}`;
  } else {
    return `https://web.whatsapp.com/send?phone=${cleanedPhone}&text=${encodedText}`;
  }
}
