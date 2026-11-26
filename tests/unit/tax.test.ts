import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTaxBreakdown, TaxableItem } from '../../source/client/src/lib/taxCalculator';

test('GST & Tax Breakdown Calculations', async (t) => {
  await t.test('Intra-state GST splits equally into CGST and SGST', () => {
    const items: TaxableItem[] = [
      { id: 1, quantity: 10, unitPrice: 100, taxRate: 18 } // Subtotal 1000, 18% GST = 180 total (90 CGST + 90 SGST)
    ];

    const result = calculateTaxBreakdown(items, 'gst');

    assert.equal(result.subTotal, 1000);
    assert.equal(result.totalTax, 180);
    assert.equal(result.taxDetails.length, 2);

    const cgst = result.taxDetails.find(d => d.taxType === 'CGST');
    const sgst = result.taxDetails.find(d => d.taxType === 'SGST');

    assert.ok(cgst, 'CGST detail exists');
    assert.ok(sgst, 'SGST detail exists');
    assert.equal(cgst.taxRate, 9);
    assert.equal(cgst.taxableAmount, 1000);
    assert.equal(cgst.taxAmount, 90);

    assert.equal(sgst.taxRate, 9);
    assert.equal(sgst.taxableAmount, 1000);
    assert.equal(sgst.taxAmount, 90);
  });

  await t.test('Inter-state IGST retains full tax rate without splitting', () => {
    const items: TaxableItem[] = [
      { id: 1, quantity: 5, unitPrice: 200, taxRate: 18 } // Subtotal 1000, 18% IGST = 180
    ];

    const result = calculateTaxBreakdown(items, 'igst');

    assert.equal(result.subTotal, 1000);
    assert.equal(result.totalTax, 180);
    assert.equal(result.taxDetails.length, 1);

    const igst = result.taxDetails[0];
    assert.equal(igst.taxType, 'IGST');
    assert.equal(igst.taxRate, 18);
    assert.equal(igst.taxableAmount, 1000);
    assert.equal(igst.taxAmount, 180);
  });

  await t.test('Multi-rate items correctly group by tax rate', () => {
    const items: TaxableItem[] = [
      { id: 1, quantity: 10, unitPrice: 100, taxRate: 5 },  // Subtotal 1000 @ 5% = 50 (25 CGST + 25 SGST)
      { id: 2, quantity: 20, unitPrice: 50,  taxRate: 5 },  // Subtotal 1000 @ 5% = 50 (25 CGST + 25 SGST)
      { id: 3, quantity: 10, unitPrice: 200, taxRate: 18 }, // Subtotal 2000 @ 18% = 360 (180 CGST + 180 SGST)
      { id: 4, quantity: 100, unitPrice: 10, taxRate: 0 }   // Subtotal 1000 @ 0% = 0
    ];

    const result = calculateTaxBreakdown(items, 'gst');

    assert.equal(result.subTotal, 5000);
    assert.equal(result.totalTax, 460); // 100 (5%) + 360 (18%) = 460

    // Should have 4 breakdown entries: 5% CGST, 5% SGST, 18% CGST, 18% SGST
    assert.equal(result.taxDetails.length, 4);

    const cgst5 = result.taxDetails.find(d => d.taxType === 'CGST' && d.taxRate === 2.5);
    assert.ok(cgst5);
    assert.equal(cgst5.taxableAmount, 2000);
    assert.equal(cgst5.taxAmount, 50);

    const cgst18 = result.taxDetails.find(d => d.taxType === 'CGST' && d.taxRate === 9);
    assert.ok(cgst18);
    assert.equal(cgst18.taxableAmount, 2000);
    assert.equal(cgst18.taxAmount, 180);
  });

  await t.test('Zero tax items do not produce tax rows', () => {
    const items: TaxableItem[] = [
      { id: 1, quantity: 10, unitPrice: 100, taxRate: 0 }
    ];

    const result = calculateTaxBreakdown(items, 'gst');
    assert.equal(result.subTotal, 1000);
    assert.equal(result.totalTax, 0);
    assert.equal(result.taxDetails.length, 0);
  });
});
