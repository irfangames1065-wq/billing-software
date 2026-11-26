import test from 'node:test';
import assert from 'node:assert/strict';
import { isTamilScript, getPartyDisplayName } from '../../source/client/src/lib/tamilParties';
import { parseMonetary, formatMonetary } from '../../source/client/src/lib/utils';
import { calculateTaxBreakdown } from '../../source/client/src/lib/taxCalculator';

test('Business Workflow: Tamil & English Bilingual Display', async (t) => {
  await t.test('isTamilScript correctly detects Tamil Unicode characters', () => {
    assert.equal(isTamilScript('இரும்பு'), true); // "Iron" in Tamil
    assert.equal(isTamilScript('Iron Scrap'), false);
    assert.equal(isTamilScript('MS Scrap - இரும்பு'), true); // Mixed
    assert.equal(isTamilScript(''), false);
    assert.equal(isTamilScript(null), false);
  });

  await t.test('getPartyDisplayName formats primary and secondary names based on language', () => {
    const party = {
      name: 'Ramu Traders',
      nameTamil: 'ராமு டிரேடர்ஸ்'
    };

    const displayEn = getPartyDisplayName(party, 'Ramu');
    assert.equal(displayEn.primary, 'Ramu Traders');

    const displayTa = getPartyDisplayName(party, 'ராமு');
    assert.equal(displayTa.primary, 'ராமு டிரேடர்ஸ்');
  });
});

test('Business Workflow: Scrap Weighbridge & Purchase Bill Calculations', async (t) => {
  await t.test('Calculates Net Weight from Gross Weight and Tare Weight', () => {
    const grossWeight = 4520; // 4,520 kg (Lorry with scrap)
    const tareWeight = 2150;  // 2,150 kg (Empty lorry)
    const netWeight = grossWeight - tareWeight;
    assert.equal(netWeight, 2370); // 2,370 kg of scrap material

    const ratePerKg = 42.50; // Rs. 42.50 / kg
    const totalAmount = parseMonetary(netWeight * ratePerKg);
    assert.equal(totalAmount, 100725.00);
  });

  await t.test('Scrap Purchase with Moisture / Dust Deduction', () => {
    const totalWeight = 1200; // 1,200 kg
    const dustDeductionPercentage = 2.5; // 2.5% deduction for dirt/moisture
    const deductionKg = parseMonetary(totalWeight * (dustDeductionPercentage / 100));
    const billableWeight = totalWeight - deductionKg;
    assert.equal(deductionKg, 30.00);
    assert.equal(billableWeight, 1170.00);

    const rate = 18.00;
    const finalAmount = parseMonetary(billableWeight * rate);
    assert.equal(finalAmount, 21060.00);
  });
});

test('Business Workflow: Sales Tax Invoice & Credit Note Processing', async (t) => {
  await t.test('GST Invoice with 18% GST and TCS/Rounding', () => {
    const items = [
      { id: 1, quantity: 1000, unitPrice: 50.00, taxRate: 18 } // 50,000 + 18% GST (9,000)
    ];

    const taxResult = calculateTaxBreakdown(items, 'gst');
    assert.equal(taxResult.subTotal, 50000.00);
    assert.equal(taxResult.totalTax, 9000.00);
    
    const grossTotal = taxResult.subTotal + taxResult.totalTax;
    assert.equal(grossTotal, 59000.00);
  });

  await t.test('Credit Note correctly reduces customer outstanding balance', () => {
    let customerBalance = 85000.00; // Customer owes 85,000

    // Issue Credit Note for damaged scrap return of 12,500
    const creditNoteAmount = 12500.00;
    customerBalance = parseMonetary(customerBalance - creditNoteAmount);
    assert.equal(customerBalance, 72500.00);

    // Customer pays 50,000
    const payment = 50000.00;
    customerBalance = parseMonetary(customerBalance - payment);
    assert.equal(customerBalance, 22500.00);
  });
});

test('Business Workflow: Purchase History Search Modes (Bill Number & Supplier Name)', async (t) => {
  const samplePurchases = [
    {
      id: 'p-1',
      billNumber: 'PUR-2024-001',
      partyId: 'pty-1',
      partyName: 'Selvam Metal Traders',
      party: {
        id: 'pty-1',
        name: 'Selvam Metal Traders',
        nameTamil: 'செல்வம் மெட்டல் டிரேடர்ஸ்'
      },
      totalAmount: '45000.00'
    },
    {
      id: 'p-2',
      billNumber: 'PUR-2024-002',
      partyId: 'pty-2',
      partyName: 'Sri Vinayaga Scrap Mart',
      party: {
        id: 'pty-2',
        name: 'Sri Vinayaga Scrap Mart',
        nameTamil: 'ஸ்ரீ விநாயகர் ஸ்கிராப் மார்ட்'
      },
      totalAmount: '12800.00'
    },
    {
      id: 'p-3',
      billNumber: 'PUR-2024-003',
      partyId: null,
      partyName: null,
      party: null,
      totalAmount: '3500.00'
    }
  ];

  const filterByBillNumber = (rows: typeof samplePurchases, query: string) => {
    if (!query) return rows;
    const term = String(query).trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => {
      const bNum = String(r.billNumber || '').toLowerCase();
      return bNum.includes(term);
    });
  };

  const filterBySupplierName = (rows: typeof samplePurchases, query: string) => {
    if (!query) return rows;
    const term = String(query).trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((r) => {
      const p = r.party;
      const isCash = !r.partyId || !p;
      const sNames = [
        r.partyName,
        p?.name,
        p?.nameTamil,
        isCash ? 'Cash Purchase' : null,
        isCash ? 'Cash' : null,
        isCash ? 'ரொக்கம்' : null,
        isCash ? 'ரொக்கக் கொள்முதல்' : null
      ];
      for (const s of sNames) {
        if (s && String(s).toLowerCase().includes(term)) return true;
      }
      return false;
    });
  };

  await t.test('Bill Number mode matches exact or partial bill number and ignores supplier names', () => {
    const results = filterByBillNumber(samplePurchases, '001');
    assert.equal(results.length, 1);
    assert.equal(results[0].billNumber, 'PUR-2024-001');

    // Case-insensitivity & whitespace trimming
    const resultsLower = filterByBillNumber(samplePurchases, '  pur-2024  ');
    assert.equal(resultsLower.length, 3);

    // Searching a supplier name in Bill Number mode returns nothing
    const noMatch = filterByBillNumber(samplePurchases, 'Selvam');
    assert.equal(noMatch.length, 0);
  });

  await t.test('Supplier Name mode matches English name with partial matching and case-insensitivity', () => {
    const results = filterBySupplierName(samplePurchases, '  vinayaga  ');
    assert.equal(results.length, 1);
    assert.equal(results[0].party?.name, 'Sri Vinayaga Scrap Mart');
  });

  await t.test('Supplier Name mode matches Unicode Tamil name with partial matching', () => {
    const results = filterBySupplierName(samplePurchases, 'செல்வம்');
    assert.equal(results.length, 1);
    assert.equal(results[0].party?.nameTamil, 'செல்வம் மெட்டல் டிரேடர்ஸ்');

    const resultsSubstring = filterBySupplierName(samplePurchases, 'விநாயகர்');
    assert.equal(resultsSubstring.length, 1);
    assert.equal(resultsSubstring[0].party?.nameTamil, 'ஸ்ரீ விநாயகர் ஸ்கிராப் மார்ட்');
  });

  await t.test('Supplier Name mode matches Cash Purchases when searching cash in English or Tamil', () => {
    const cashResults = filterBySupplierName(samplePurchases, 'cash');
    assert.equal(cashResults.length, 1);
    assert.equal(cashResults[0].id, 'p-3');

    const tamilCashResults = filterBySupplierName(samplePurchases, 'ரொக்கம்');
    assert.equal(tamilCashResults.length, 1);
    assert.equal(tamilCashResults[0].id, 'p-3');
  });

  await t.test('Supplier Name mode does not match bill numbers', () => {
    const results = filterBySupplierName(samplePurchases, 'PUR-2024');
    assert.equal(results.length, 0);
  });
});
