import test from 'node:test';
import assert from 'node:assert/strict';
import {
  insertUserSchema,
  insertPartySchema,
  insertInventoryItemSchema,
  createBillPayloadSchema
} from '../../source/shared/src/schema';

test('Shared Zod Schemas Data Validation (Server DTO Pattern)', async (t) => {
  const userDtoSchema = insertUserSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any);
  const partyDtoSchema = insertPartySchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any);
  const inventoryDtoSchema = insertInventoryItemSchema.omit({ id: true, createdAt: true, updatedAt: true, deletedAt: true } as any);

  await t.test('Validates User creation payload (Admin/Staff with passwordHash)', () => {
    const validUser = {
      username: 'staff_user_1',
      passwordHash: '$2a$10$e8w...dummyhash',
      role: 'staff' as const
    };

    const parsed = userDtoSchema.safeParse(validUser);
    assert.equal(parsed.success, true);
  });

  await t.test('Validates Party creation payload (Customer / Supplier)', () => {
    const validCustomer = {
      name: 'Sri Lakshmi Scrap Traders',
      type: 'customer' as const,
      customerType: 'wholesaler' as const,
      phone: '9876543210',
      email: 'lakshmi@example.com',
      gstin: '33AAAAA0000A1Z5',
      address: '123 Market Road, Salem, Tamil Nadu'
    };

    const parsed = partyDtoSchema.safeParse(validCustomer);
    assert.equal(parsed.success, true);
  });

  await t.test('Rejects Party creation with invalid enum type', () => {
    const invalidParty = {
      name: 'Test Party',
      type: 'invalid_type_here' as any,
      phone: '9876543210'
    };

    const parsed = partyDtoSchema.safeParse(invalidParty);
    assert.equal(parsed.success, false);
  });

  await t.test('Validates Inventory item creation', () => {
    const validItem = {
      name: 'Copper Wire Scrap',
      itemType: 'purchase' as const,
      unit: 'KG',
      hsnCode: '7404',
      taxRate: '18.00',
      purchasePrice: '650.00',
      stockQuantity: '450.50'
    };

    const parsed = inventoryDtoSchema.safeParse(validItem);
    assert.equal(parsed.success, true);
  });

  await t.test('Validates Bill creation payload with createBillPayloadSchema', () => {
    const validBillPayload = {
      bill: {
        billNumber: 'TAX-2026-0001',
        type: 'sale' as const,
        billClass: 'tax' as const,
        date: new Date(),
        partyId: 'pty-12345678-1234-1234-1234-1234567890ab',
        subTotal: '10000.00',
        taxAmount: '1800.00',
        totalAmount: '11800.00',
        paymentMode: 'cash',
        status: 'paid' as const
      },
      items: [
        {
          itemName: 'Copper Scrap Wire',
          quantity: '50.00',
          unitPrice: '200.00',
          totalPrice: '10000.00'
        }
      ]
    };

    const parsed = createBillPayloadSchema.safeParse(validBillPayload);
    assert.equal(parsed.success, true);
  });
});
