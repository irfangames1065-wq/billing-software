import { db } from "../db/connection.js"
import { settings, bills } from "../db/schema.js"
import { eq, desc, and } from "drizzle-orm"
import { v4 as uuidv4 } from "uuid"

export type BillSequenceType = 'sales_tax' | 'sales_rough' | 'purchase' | 'eway' | 'debit_note' | 'credit_note'

interface BillSequenceData {
  counter: number
  prefix: string
  currentFinancialYear: string
}

const DEFAULT_PREFIXES: Record<BillSequenceType, string> = {
  sales_tax: 'INV',
  sales_rough: 'EST',
  purchase: 'PUR',
  eway: 'EWB',
  debit_note: 'DN',
  credit_note: 'CN'
}

export function getCurrentFinancialYear(date: Date = new Date()): string {
  const month = date.getMonth() // 0-indexed, April is 3
  const year = date.getFullYear()
  const nextYearShort = (year + 1).toString().slice(2)
  const prevYearShort = year.toString().slice(2)
  if (month >= 3) {
    return `${year}-${nextYearShort}`
  } else {
    return `${year - 1}-${prevYearShort}`
  }
}

function padCounter(counter: number): string {
  return counter.toString().padStart(3, '0')
}

function parseSequenceData(raw: any, type: BillSequenceType, currentFy: string): BillSequenceData {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      parsed = {};
    }
  }
  if (!parsed || typeof parsed !== 'object') {
    parsed = {};
  }
  
  return {
    counter: typeof parsed.counter === 'number' ? parsed.counter : 1,
    prefix: typeof parsed.prefix === 'string' ? parsed.prefix : DEFAULT_PREFIXES[type],
    currentFinancialYear: typeof parsed.currentFinancialYear === 'string' ? parsed.currentFinancialYear : currentFy
  };
}

export async function getNextBillNumberData(type: BillSequenceType): Promise<{ number: string, data: BillSequenceData }> {
  const key = `bill_sequence_${type}`
  const currentFy = getCurrentFinancialYear()

  const result = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
  
  let data: BillSequenceData

  if (result.length === 0) {
    data = {
      counter: 1,
      prefix: DEFAULT_PREFIXES[type],
      currentFinancialYear: currentFy
    }
  } else {
    data = parseSequenceData(result[0]!.value, type, currentFy)
    
    // Auto-reset logic on April 1
    if (data.currentFinancialYear !== currentFy) {
      data.counter = 1
      data.currentFinancialYear = currentFy
    }
  }

  let formattedNumber = ""
  let currentCounter = data.counter
  let isUnique = false

  while (!isUnique) {
    formattedNumber = data.prefix 
      ? `${data.prefix}/${data.currentFinancialYear}/${padCounter(currentCounter)}`
      : `${data.currentFinancialYear}/${padCounter(currentCounter)}`
      
    const existingBill = await db.select().from(bills).where(eq(bills.billNumber, formattedNumber)).limit(1)
    if (existingBill.length === 0) {
      isUnique = true
    } else {
      currentCounter++
    }
  }

  data.counter = currentCounter

  return { number: formattedNumber, data }
}

export async function generateNextBillNumber(type: "sale" | "purchase", billClass: "tax" | "rough" | "eway" | "debit_note" | "credit_note"): Promise<string> {
  const sequenceType = type === "purchase" ? "purchase" : (billClass === "tax" ? "sales_tax" : (billClass === "rough" ? "sales_rough" : billClass as BillSequenceType))
  const { number } = await getNextBillNumberData(sequenceType)
  return number
}

export async function incrementBillNumber(type: "sale" | "purchase", billClass: "tax" | "rough" | "eway" | "debit_note" | "credit_note"): Promise<void> {
  const sequenceType = type === "purchase" ? "purchase" : (billClass === "tax" ? "sales_tax" : (billClass === "rough" ? "sales_rough" : billClass as BillSequenceType))
  const key = `bill_sequence_${sequenceType}`
  const { data } = await getNextBillNumberData(sequenceType)
  
  data.counter += 1

  const existing = await db.select().from(settings).where(eq(settings.key, key)).limit(1)
  if (existing.length === 0) {
    await db.insert(settings).values({
      id: uuidv4(),
      key,
      value: data as any
    })
  } else {
    const existingValue = existing[0]!.value || {}
    const mergedValue = {
      ...(typeof existingValue === 'object' ? existingValue : {}),
      ...data
    }
    await db.update(settings).set({ value: mergedValue as any }).where(eq(settings.key, key))
  }
}

export async function getAndIncrementBillNumber(tx: any, type: "sale" | "purchase", billClass: "tax" | "rough" | "eway" | "debit_note" | "credit_note"): Promise<string> {
  const sequenceType = type === "purchase" ? "purchase" : (billClass === "tax" ? "sales_tax" : (billClass === "rough" ? "sales_rough" : billClass as BillSequenceType))
  const key = `bill_sequence_${sequenceType}`
  const currentFy = getCurrentFinancialYear()

  const result = await tx.select().from(settings).where(eq(settings.key, key)).limit(1).for("update")

  let data: BillSequenceData
  let isNew = false

  if (result.length === 0) {
    data = {
      counter: 1,
      prefix: DEFAULT_PREFIXES[sequenceType],
      currentFinancialYear: currentFy
    }
    isNew = true
  } else {
    data = parseSequenceData(result[0]!.value, sequenceType, currentFy)
    if (data.currentFinancialYear !== currentFy) {
      data.counter = 1
      data.currentFinancialYear = currentFy
    }
  }

  let formattedNumber = ""
  let currentCounter = data.counter
  let isUnique = false

  while (!isUnique) {
    formattedNumber = data.prefix 
      ? `${data.prefix}/${data.currentFinancialYear}/${padCounter(currentCounter)}`
      : `${data.currentFinancialYear}/${padCounter(currentCounter)}`
      
    const existingBill = await tx.select().from(bills).where(eq(bills.billNumber, formattedNumber)).limit(1)
    if (existingBill.length === 0) {
      isUnique = true
    } else {
      currentCounter++
    }
  }

  data.counter = currentCounter + 1

  if (isNew) {
    await tx.insert(settings).values({
      id: uuidv4(),
      key,
      value: data as any
    })
  } else {
    const existingValue = result[0]!.value || {}
    const mergedValue = {
      ...(typeof existingValue === 'object' ? existingValue : {}),
      ...data
    }
    await tx.update(settings).set({ value: mergedValue as any }).where(eq(settings.key, key))
  }

  return formattedNumber
}

export async function getAndIncrementBillNumberByType(tx: any, sequenceType: BillSequenceType): Promise<string> {
  const key = `bill_sequence_${sequenceType}`
  const currentFy = getCurrentFinancialYear()

  const result = await tx.select().from(settings).where(eq(settings.key, key)).limit(1).for("update")

  let data: BillSequenceData
  let isNew = false

  if (result.length === 0) {
    data = {
      counter: 1,
      prefix: DEFAULT_PREFIXES[sequenceType],
      currentFinancialYear: currentFy
    }
    isNew = true
  } else {
    data = parseSequenceData(result[0]!.value, sequenceType, currentFy)
    if (data.currentFinancialYear !== currentFy) {
      data.counter = 1
      data.currentFinancialYear = currentFy
    }
  }

  let formattedNumber = ""
  let currentCounter = data.counter
  let isUnique = false

  while (!isUnique) {
    formattedNumber = data.prefix 
      ? `${data.prefix}/${data.currentFinancialYear}/${padCounter(currentCounter)}`
      : `${data.currentFinancialYear}/${padCounter(currentCounter)}`
      
    const existingBill = await tx.select().from(bills).where(eq(bills.billNumber, formattedNumber)).limit(1)
    if (existingBill.length === 0) {
      isUnique = true
    } else {
      currentCounter++
    }
  }

  data.counter = currentCounter + 1

  if (isNew) {
    await tx.insert(settings).values({
      id: uuidv4(),
      key,
      value: data as any
    })
  } else {
    const existingValue = result[0]!.value || {}
    const mergedValue = {
      ...(typeof existingValue === 'object' ? existingValue : {}),
      ...data
    }
    await tx.update(settings).set({ value: mergedValue as any }).where(eq(settings.key, key))
  }

  return formattedNumber
}
