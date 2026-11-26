import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMonetary } from '../../source/client/src/lib/utils';

test('Party Ledger & Stock Balance Mechanics', async (t) => {
  await t.test('Customer Account Ledger Calculation', () => {
    let balance = 10000; // Customer owes 10,000

    // New Sale bill for 15,000 (Debit - increases customer liability to us)
    const saleAmount = 15000;
    balance = parseMonetary(balance + saleAmount);
    assert.equal(balance, 25000);

    // Customer makes payment of 20,000 (Credit - reduces balance)
    const payment = 20000;
    balance = parseMonetary(balance - payment);
    assert.equal(balance, 5000);

    // Credit Note issued for 1,500 (Credit - reduces balance)
    const creditNote = 1500;
    balance = parseMonetary(balance - creditNote);
    assert.equal(balance, 3500);
  });

  await t.test('Supplier Account Ledger Calculation', () => {
    let supplierPayable = 25000; // We owe supplier 25,000

    // New Purchase bill for 40,000 (Increases liability to supplier)
    const purchaseAmount = 40000;
    supplierPayable = parseMonetary(supplierPayable + purchaseAmount);
    assert.equal(supplierPayable, 65000);

    // Payment to supplier of 50,000 (Decreases liability)
    const paymentMade = 50000;
    supplierPayable = parseMonetary(supplierPayable - paymentMade);
    assert.equal(supplierPayable, 15000);

    // Debit Note for return of scrap material 5,000 (Decreases liability)
    const debitNote = 5000;
    supplierPayable = parseMonetary(supplierPayable - debitNote);
    assert.equal(supplierPayable, 10000);
  });

  await t.test('Stock Quantity Tracking', () => {
    let currentStock = 120.5; // 120.5 kg of Copper Scrap

    // Purchase 85.0 kg
    const purchaseQty = 85.0;
    currentStock = currentStock + purchaseQty;
    assert.equal(currentStock, 205.5);

    // Sale of 150.0 kg
    const saleQty = 150.0;
    currentStock = currentStock - saleQty;
    assert.equal(currentStock, 55.5);

    // Stock adjustment (+2.5 kg scale discrepancy)
    const adjustmentQty = 2.5;
    currentStock = currentStock + adjustmentQty;
    assert.equal(currentStock, 58.0);
  });
});
