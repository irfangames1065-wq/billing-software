import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMonetary, formatMonetary } from '../../source/client/src/lib/utils';

test('Monetary Calculations & Precision', async (t) => {
  await t.test('parseMonetary handles undefined, null, empty string and numbers', () => {
    assert.equal(parseMonetary(undefined), 0);
    assert.equal(parseMonetary(null), 0);
    assert.equal(parseMonetary(''), 0);
    assert.equal(parseMonetary('123.456'), 123.46);
    assert.equal(parseMonetary(123.456), 123.46);
    assert.equal(parseMonetary('abc'), 0);
  });

  await t.test('formatMonetary outputs 2 decimal places string', () => {
    assert.equal(formatMonetary(123), '123.00');
    assert.equal(formatMonetary('123.4'), '123.40');
    assert.equal(formatMonetary(0), '0.00');
  });

  await t.test('Item total calculations with fractional quantities', () => {
    // 12.345 kg @ Rs 45.50 per kg
    const qty = 12.345;
    const rate = 45.50;
    const itemTotal = parseMonetary(qty * rate);
    assert.equal(itemTotal, 561.70); // 12.345 * 45.50 = 561.6975 -> 561.70
  });

  await t.test('Bill discount calculations (Percentage & Fixed)', () => {
    const subTotal = 10000;
    
    // 5% discount
    const percentDiscount = 5;
    const discountAmount1 = parseMonetary(subTotal * (percentDiscount / 100));
    assert.equal(discountAmount1, 500.00);

    // Fixed discount
    const fixedDiscount = 750;
    const netAfterDiscount = parseMonetary(subTotal - fixedDiscount);
    assert.equal(netAfterDiscount, 9250.00);
  });

  await t.test('Standard Indian Accounting Round-off', () => {
    const netBeforeRound1 = 1542.40;
    const rounded1 = Math.round(netBeforeRound1);
    const roundOff1 = parseMonetary(rounded1 - netBeforeRound1);
    assert.equal(rounded1, 1542);
    assert.equal(roundOff1, -0.40);

    const netBeforeRound2 = 1542.65;
    const rounded2 = Math.round(netBeforeRound2);
    const roundOff2 = parseMonetary(rounded2 - netBeforeRound2);
    assert.equal(rounded2, 1543);
    assert.equal(roundOff2, 0.35);
  });

  await t.test('Weight & Unit Conversions for Scrap Billing', () => {
    // Metric Ton to Kg
    const metricTons = 4.25;
    const kgFromMT = metricTons * 1000;
    assert.equal(kgFromMT, 4250);

    // Grams to Kg
    const grams = 750;
    const kgFromGrams = grams / 1000;
    assert.equal(kgFromGrams, 0.75);

    // Quintal to Kg
    const quintals = 3.5;
    const kgFromQuintals = quintals * 100;
    assert.equal(kgFromQuintals, 350);
  });
});
