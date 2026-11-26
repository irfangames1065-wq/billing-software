import { db } from "../db/connection.js";
import { settings, inventoryItems, parties, bills, billItems, expenses, inventoryCategories, users, taxes, expenseCategories, partyLedgers, payments, printTemplates } from "../db/schema.js";
import { transliterateEnglishToTamil } from "../utils/tamilParties.js";
import { v4 as uuidv4 } from "uuid";
import bcrypt from "bcryptjs";

export async function runSeed() {
  console.log("🌱 Starting Database Seed with Highly Realistic Data...");

  console.log("🌱 Starting Database Seed with Highly Realistic Data...");

  // 0. Users
  console.log("👤 Seeding Users...");
  await db.delete(users);
  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash("Admin@123", salt);
  const staffPassword = await bcrypt.hash("Staff@123", salt);
  const demoPassword = await bcrypt.hash("Demo@123", salt);

  await db.insert(users).values([
    { id: uuidv4(), username: "admin", passwordHash: adminPassword, role: "admin" },
    { id: uuidv4(), username: "staff", passwordHash: staffPassword, role: "staff" },
    { id: uuidv4(), username: "demo", passwordHash: demoPassword, role: "staff" }
  ]);

  // 1. Settings & Taxes
  console.log("⚙️ Seeding Settings & Taxes...");
  await db.delete(settings);
  await db.insert(settings).values([
    {
      id: uuidv4(),
      key: "business_profile",
      value: {
        companyName: "PANTHANATHAMMAL SCRAP",
        address: "5/365, Thillainayagapuram, (ECR) Kattoorani, Ramanathapuram\nPin:6235104\nTamilnadu.",
        gstin: "33AOHPV4066J1ZK",
        homeState: "Tamil Nadu",
        phone: "9791655565",
        email: "vmscraps@gmail.com",
        website: "www.panthanathammal.com",
        bankName: "Karur Vysya Bank",
        branchName: "Bharathi Nagar",
        accountNumber: "1830010000000970",
        ifscCode: "KVBL0001830",
        signatoryName: "Admin User",
        signatureData: ""
      }
    },
    { id: uuidv4(), key: "tax_compliance", value: { requireHsn: true, ewayThreshold: 50000 } },
    { id: uuidv4(), key: "bill_sequence_sales_tax", value: { prefix: "INV" } },
    { id: uuidv4(), key: "bill_sequence_sales_rough", value: { prefix: "EST" } },
    { id: uuidv4(), key: "bill_sequence_purchase", value: { prefix: "PUR" } },
    { id: uuidv4(), key: "print_pdf", value: { pageSize: "A4", terms: "1. Goods once sold will not be taken back.\n2. Subject to Ramanathapuram jurisdiction." } },
    { id: uuidv4(), key: "inventory_rules", value: { allowNegative: true } },
    { id: uuidv4(), key: "financial_settings", value: { autoRoundOff: true } },
    { id: uuidv4(), key: "whatsapp_settings", value: { enabled: true, autoSendBills: false } },
    { id: uuidv4(), key: "appearance", value: { theme: "light", language: "en" } },
    { id: uuidv4(), key: "maintenance", value: { enabled: false, message: "We are currently undergoing scheduled maintenance. Please check back later." } }
  ]);

  await db.delete(taxes);
  await db.insert(taxes).values([
    { id: uuidv4(), name: "GST 0%", rate: "0.00" },
    { id: uuidv4(), name: "GST 5%", rate: "5.00" },
    { id: uuidv4(), name: "GST 12%", rate: "12.00" },
    { id: uuidv4(), name: "GST 18%", rate: "18.00" },
    { id: uuidv4(), name: "GST 28%", rate: "28.00" }
  ]);

  // 1.2 Print Templates
  console.log("🖨️ Seeding Print Templates...");
  await db.delete(printTemplates);
  await db.insert(printTemplates).values([
    {
      id: uuidv4(),
      name: "Default A4 Tax Invoice",
      isDefault: true,
      content: `<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; margin: 0; padding: 20px; color: #000; }
    .header { text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
    .business-name { font-size: 24px; font-weight: bold; }
    .details { display: flex; justify-content: space-between; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th, td { border: 1px solid #000; padding: 8px; text-align: left; }
    th { background-color: #f2f2f2; }
    .totals { text-align: right; margin-top: 20px; }
    .footer { text-align: center; margin-top: 40px; font-size: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="business-name">{{business_name}}</div>
    <div>{{business_address}}</div>
    <div>GSTIN: {{business_gstin}} | Phone: {{business_phone}}</div>
    <h2>TAX INVOICE</h2>
  </div>
  <div class="details">
    <div>
      <strong>Billed To:</strong><br>
      {{party_name}}<br>
      {{party_address}}<br>
      GSTIN: {{party_gstin}}
    </div>
    <div>
      <strong>Invoice No:</strong> {{bill_number}}<br>
      <strong>Date:</strong> {{bill_date}}<br>
      <strong>Vehicle No:</strong> {{vehicle_number}}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>S.No</th>
        <th>Description of Goods</th>
        <th>HSN/SAC</th>
        <th>Qty</th>
        <th>Unit</th>
        <th>Rate</th>
        <th>GST %</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      {{#items}}
      <tr>
        <td>{{index}}</td>
        <td>{{item_name}}</td>
        <td>{{hsn_code}}</td>
        <td>{{quantity}}</td>
        <td>{{unit}}</td>
        <td>{{unit_price}}</td>
        <td>{{tax_rate}}</td>
        <td>{{total_price}}</td>
      </tr>
      {{/items}}
    </tbody>
  </table>
  <div class="totals">
    <p>Sub Total: ₹{{sub_total}}</p>
    <p>Tax Amount: ₹{{tax_amount}}</p>
    <p>Round Off: ₹{{round_off}}</p>
    <h3>Grand Total: ₹{{total_amount}}</h3>
  </div>
  <div class="footer">
    <p>Authorized Signatory</p>
    <p>Thank you for your business!</p>
  </div>
</body>
</html>`
    },
    {
      id: uuidv4(),
      name: "Thermal 80mm Receipt",
      isDefault: false,
      content: `<html>
<head>
  <style>
    body { font-family: monospace; width: 80mm; margin: 0 auto; padding: 5px; color: #000; font-size: 12px; }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .divider { border-bottom: 1px dashed #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; padding: 2px; }
    .right { text-align: right; }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size: 16px;">{{business_name}}</div>
    <div>{{business_address}}</div>
    <div>Ph: {{business_phone}}</div>
    <div>GSTIN: {{business_gstin}}</div>
  </div>
  <div class="divider"></div>
  <div>Bill No: {{bill_number}}</div>
  <div>Date: {{bill_date}}</div>
  <div>Customer: {{party_name}}</div>
  <div class="divider"></div>
  <table>
    <thead>
      <tr>
        <th>Item</th>
        <th class="right">Qty</th>
        <th class="right">Amt</th>
      </tr>
    </thead>
    <tbody>
      {{#items}}
      <tr>
        <td>{{item_name}}</td>
        <td class="right">{{quantity}}</td>
        <td class="right">{{total_price}}</td>
      </tr>
      {{/items}}
    </tbody>
  </table>
  <div class="divider"></div>
  <table style="width: 100%;">
    <tr><td>Subtotal</td><td class="right">{{sub_total}}</td></tr>
    <tr><td>Tax</td><td class="right">{{tax_amount}}</td></tr>
    <tr><td class="bold">TOTAL</td><td class="right bold">{{total_amount}}</td></tr>
  </table>
  <div class="divider"></div>
  <div class="center">
    <div>Thank You! Visit Again</div>
  </div>
</body>
</html>`
    }
  ]);

  // 1.5 Expense Categories
  console.log("🏷️ Seeding Expense Categories...");
  await db.delete(expenseCategories);
  const expenseCatNames = ["Rent", "Salary", "Transport", "Utilities", "Miscellaneous"];
  const expCats = expenseCatNames.map(name => ({ id: uuidv4(), name }));
  await db.insert(expenseCategories).values(expCats);

  // 2. Categories & Inventory Items
  console.log("📦 Seeding Categories & Inventory...");
  await db.delete(inventoryItems);
  await db.delete(inventoryCategories);
  
  const categoriesData = [
    { 
      name: "Iron Category", 
      hsnBase: "7204", 
      items: [
        { name: "MS (எம்எஸ்)", type: "purchase" },
        { name: "VMS (விஎம்எஸ்)", type: "purchase" },
        { name: "Thagaram (தகரம்)", type: "purchase" }
      ]
    },
    { 
      name: "Paper Category", 
      hsnBase: "4707", 
      items: [
        { name: "Attai (அட்டை)", type: "purchase" },
        { name: "Bed (பெட்)", type: "purchase" },
        { name: "Book (புக்)", type: "purchase" },
        { name: "Note (நோட்டு)", type: "purchase" },
        { name: "Newspaper (நியூஸ்பேப்பர்)", type: "purchase" },
        { name: "PP (பிபி)", type: "purchase" },
        { name: "Serattai (சிரட்டை)", type: "purchase" },
        { name: "Tyre (டயர்)", type: "purchase" },
        { name: "Tube-Bike (டியூப்-பைக்)", type: "purchase" },
        { name: "Tube-Cycle (டியூப்-சைக்கிள்)", type: "purchase" }
      ]
    },
    { 
      name: "Plastic Category", 
      hsnBase: "3915", 
      items: [
        { name: "Bommai (பொம்மை)", type: "purchase" },
        { name: "PVC (பிவிசி)", type: "purchase" },
        { name: "Chair (சேர்)", type: "purchase" },
        { name: "Kudam (குடம்)", type: "purchase" },
        { name: "Grade (கிரேடு)", type: "purchase" },
        { name: "Matti (மட்டி)", type: "purchase" },
        { name: "Udha (உதா)", type: "purchase" },
        { name: "Udha-Vellai (உதா-வெள்ளை)", type: "purchase" },
        { name: "Paal Cover (பால் கவர்)", type: "purchase" },
        { name: "Thanni Cover (தண்ணி கவர்)", type: "purchase" },
        { name: "Wire Koodai (வயர் கூடை)", type: "purchase" },
        { name: "Vari Ose (வரி ஓஸ்)", type: "purchase" },
        { name: "Mixy Kadak (மிக்ஸி கடக்)", type: "purchase" },
        { name: "TV kadak (டிவி கடக்)", type: "purchase" },
        { name: "Kadak (கடக்)", type: "purchase" },
        { name: "Door PVC (டோர் பிவிசி)", type: "purchase" },
        { name: "Syntex (சின்டெக்ஸ்)", type: "purchase" },
        { name: "Crystal (கிரிஸ்டல்)", type: "purchase" }
      ]
    },
    { 
      name: "Metal Category", 
      hsnBase: "7404", 
      items: [
        { name: "Copper (செம்பு)", type: "purchase" },
        { name: "Pithalai (பித்தளை)", type: "purchase" },
        { name: "Aluminium (அலுமினியம்)", type: "purchase" },
        { name: "BC (பிசி)", type: "purchase" },
        { name: "Brake shoe (பிரேக் ஷூ)", type: "purchase" },
        { name: "Moodi-2 (மூடி-2)", type: "purchase" },
        { name: "Periya Battery (பெரிய பேட்டரி)", type: "purchase" },
        { name: "Chinna Battery (சின்ன பேட்டரி)", type: "purchase" },
        { name: "SS (எஸ்எஸ்)", type: "purchase" },
        { name: "Copper Radiator (செம்பு ரேடியேட்டர்)", type: "purchase" },
        { name: "Aluminium Radiator (அலுமினியம் ரேடியேட்டர்)", type: "purchase" },
        { name: "Battery (பேட்டரி)", type: "purchase" },
        { name: "Food Paper (ஃபுட் பேப்பர்)", type: "purchase" },
        { name: "Beer Tin (பீர் டின்)", type: "purchase" },
        { name: "Eeya kindu (ஈய கிண்டு)", type: "purchase" }
      ]
    },
    {
      name: "General",
      hsnBase: "9999",
      items: [
        { name: "Udaiyal (உடையல்)", type: "purchase" },
        { name: "Car (கார்)", type: "purchase" },
        { name: "Bike (பைக்)", type: "purchase" }
      ]
    }
  ];

  const allItems: any[] = [];
  
  for (const cat of categoriesData) {
    const catId = uuidv4();
    await db.insert(inventoryCategories).values({ id: catId, name: cat.name });
    
    for (const item of cat.items) {
      const parts = item.name.split(" (");
      const nameEng = parts[0];
      const nameTam = parts[1] ? parts[1].replace(")", "") : "";
      const basePrice = Math.floor(Math.random() * 50) + 15;
      const tagList = [cat.name.split(" ")[0]?.toLowerCase(), nameEng?.toLowerCase(), nameTam].filter(Boolean).join(", ");
      
      const inventoryItem = {
        id: uuidv4(),
        categoryId: catId,
        itemType: item.type as "purchase" | "sale",
        name: nameEng || "Unknown",
        nameTamil: nameTam || "",
        tags: tagList,
        hsnCode: `${cat.hsnBase}${Math.floor(Math.random() * 90) + 10}`,
        unit: "KG",
        purchasePrice: basePrice.toFixed(2),
        wholesalePrice: (basePrice * 1.15).toFixed(2),
        retailPrice: (basePrice * 1.25).toFixed(2),
        taxRate: Math.random() > 0.5 ? "18.00" : "5.00",
        stockQuantity: (Math.random() * 500 + 100).toFixed(2)
      };
      
      const saleItem = {
        ...inventoryItem,
        id: uuidv4(),
        itemType: "sale" as const,
        purchasePrice: "0.00",
        wholesalePrice: null
      };
      
      allItems.push(inventoryItem);
      allItems.push(saleItem);
    }
  }
  
  for (let i = 0; i < allItems.length; i += 20) {
    await db.insert(inventoryItems).values(allItems.slice(i, i + 20));
  }

  // 3. Parties
  console.log("👥 Seeding Parties...");
  await db.delete(parties);
  const partyData: any[] = [];
  
  const supplierNames = [
    "Sri Murugan Traders", "Balaji Metal Scraps", "Senthil Enterprises", 
    "K.R.S Agencies", "Venkateswara Scraps", "A.V.M Scrap Buyers",
    "Ganesh Waste Paper Mart", "Kumaran Plastics", "National Metals Ltd", "Siva Scraps",
    "Chennai Super Scraps", "Trichy Metal Works", "Kovai Iron & Steels", "Madurai Scrap Dealers",
    "Salem Plastic Recyclers", "Erode Paper Mills", "Tirupur Scrap Traders", "Vellore Metals",
    "Thanjavur Old Papers", "Karur Steel Scraps"
  ];
  
  for (let i = 0; i < supplierNames.length; i++) {
    const supplierName = supplierNames[i] as string;
    partyData.push({
      id: uuidv4(),
      type: "supplier" as const,
      name: supplierName,
      nameTamil: transliterateEnglishToTamil(supplierName),
      email: `${supplierName.toLowerCase().replace(/\s+/g, '')}@example.com`,
      phone: `98${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      address: `${Math.floor(Math.random() * 100)} Main Road, ${['Madurai', 'Trichy', 'Coimbatore', 'Chennai', 'Salem'][Math.floor(Math.random() * 5)]}, Tamil Nadu`,
      gstin: `33AA${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}A1Z${i}`,
      vehicleNumber: `TN ${Math.floor(Math.random() * 99).toString().padStart(2, '0')} AB ${Math.floor(Math.random() * 9999).toString().padStart(4, '0')}`
    });
  }

  const customerNames = [
    "Ramesh", "Suresh", "Siva", "Karthik", "Gopi", 
    "Amman Foundry", "Royal Plastics Recycling", "Madurai Scraps",
    "Prakash", "Muthu", "Kannan", "T.N. Metal Traders",
    "Bhavani Industries", "Vijay", "Selvam",
    "Gowtham", "Ashok", "Sivakumar", "Arun", "Dinesh",
    "Murugan", "Sakthi", "Kavitha Enterprises", "Meenakshi Stores", "Pandian Scraps",
    "Raja", "Hari", "Prabhu", "Jeeva", "Surya",
    "Sriram Scrap Traders", "Nandha Plastics", "Velmurugan Stores", "Anand", "Vignesh"
  ];
  
  for (const customerName of customerNames) {
    partyData.push({
      id: uuidv4(),
      type: "customer" as const,
      name: customerName,
      nameTamil: transliterateEnglishToTamil(customerName),
      email: `${customerName.toLowerCase().replace(/\s+/g, '')}@example.com`,
      phone: `99${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      address: `${Math.floor(Math.random() * 50)} Cross St, ${['Ramnad', 'Sivaganga', 'Paramakudi', 'Madurai'][Math.floor(Math.random() * 4)]}, Tamil Nadu`,
      gstin: `33BB${Math.floor(Math.random() * 10000).toString().padStart(4, '0')}B1Z${Math.floor(Math.random()*9)}`,
      vehicleNumber: `TN ${Math.floor(Math.random() * 99).toString().padStart(2, '0')} XY ${Math.floor(Math.random() * 9999).toString().padStart(4, '0')}`
    });
  }
  
  await db.insert(parties).values(partyData);

  // 4. Bills, Items, Payments & Ledgers
  console.log("📜 Seeding Transactions, Payments & Ledgers...");
  await db.delete(billItems);
  await db.delete(payments);
  await db.delete(partyLedgers);
  await db.delete(bills);

  const generateBills = async (type: "sale" | "purchase", count: number, partyList: any[]) => {
    const validItems = allItems.filter(i => i.itemType === type);
    
    for (let i = 1; i <= count; i++) {
      const billId = uuidv4();
      const party = partyList[Math.floor(Math.random() * partyList.length)];
      if (!party) continue;
      const date = new Date(Date.now() - Math.floor(Math.random() * 90) * 24 * 60 * 60 * 1000);
      
      const numItems = Math.floor(Math.random() * 5) + 1;
      const bItems = [];
      let subTotal = 0;
      let totalTax = 0;
      
      for (let j = 0; j < numItems; j++) {
        const item = validItems[Math.floor(Math.random() * validItems.length)];
        const qty = Math.floor(Math.random() * 100) + 10;
        const price = type === "sale" ? parseFloat(item.wholesalePrice) : parseFloat(item.purchasePrice);
        const tot = qty * price;
        const taxRate = parseFloat(item.taxRate || "0");
        const taxAmt = tot * (taxRate / 100);
        
        subTotal += tot;
        totalTax += taxAmt;
        
        bItems.push({
          id: uuidv4(),
          billId,
          itemId: item.id,
          itemName: item.name,
          quantity: qty.toString(),
          unitPrice: price.toFixed(2),
          taxRate: taxRate.toFixed(2),
          totalPrice: tot.toFixed(2),
        });
      }
      
      const grandTotal = Math.round(subTotal + totalTax);
      const isTaxBill = party.gstin ? true : Math.random() > 0.5;
      
      let status: "paid" | "unpaid" | "partial" | "draft" = "unpaid";
      const rand = Math.random();
      if (rand > 0.4) status = "paid";
      else if (rand > 0.2) status = "partial";
      const amountPaid = status === "paid" ? grandTotal : (status === "partial" ? grandTotal * 0.5 : 0);

      await db.insert(bills).values({
        id: billId,
        type,
        billClass: isTaxBill ? "tax" : "rough",
        billNumber: `${type === "sale" ? "INV" : "PUR"}-${date.getFullYear()}-${String(i).padStart(4, '0')}`,
        partyId: party.id,
        date,
        subTotal: subTotal.toFixed(2),
        taxAmount: isTaxBill ? totalTax.toFixed(2) : "0.00",
        totalAmount: isTaxBill ? grandTotal.toFixed(2) : subTotal.toFixed(2),
        status,
        amountPaid: amountPaid.toFixed(2),
        vehicleNumber: party.vehicleNumber,
        ewayBillNumber: (isTaxBill && grandTotal > 50000) ? `EWAY-${Math.floor(Math.random() * 900000) + 100000}` : null
      });
      
      await db.insert(billItems).values(bItems);

      // Ledger Entry for Bill
      await db.insert(partyLedgers).values({
        id: uuidv4(),
        partyId: party.id,
        transactionDate: date,
        type,
        referenceId: billId,
        debit: type === "sale" ? grandTotal.toFixed(2) : "0.00",
        credit: type === "purchase" ? grandTotal.toFixed(2) : "0.00",
        balance: grandTotal.toFixed(2),
        description: `Bill ${type === "sale" ? "INV" : "PUR"}-${date.getFullYear()}-${String(i).padStart(4, '0')}`
      });

      // Payment and Ledger for Payment
      if (amountPaid > 0) {
        const paymentId = uuidv4();
        const pType = type === "sale" ? "in" : "out";
        await db.insert(payments).values({
          id: paymentId,
          billId,
          partyId: party.id,
          type: pType,
          date,
          amount: amountPaid.toFixed(2),
          paymentMode: "cash"
        });

        await db.insert(partyLedgers).values({
          id: uuidv4(),
          partyId: party.id,
          transactionDate: date,
          type: pType === "in" ? "payment_in" : "payment_out",
          referenceId: paymentId,
          debit: pType === "out" ? amountPaid.toFixed(2) : "0.00",
          credit: pType === "in" ? amountPaid.toFixed(2) : "0.00",
          balance: "0.00",
          description: `Payment for Bill ${type === "sale" ? "INV" : "PUR"}-${date.getFullYear()}-${String(i).padStart(4, '0')}`
        });
      }
    }
  };

  const suppliers = partyData.filter(p => p.type === "supplier");
  const customers = partyData.filter(p => p.type === "customer");
  
  await generateBills("purchase", 60, suppliers);
  await generateBills("sale", 120, customers);

  // 5. Expenses
  console.log("💸 Seeding Expenses...");
  await db.delete(expenses);

  const expensesData: any[] = [];
  
  const expenseDescriptions = [
    "Lorry Freight - TN 65", "Labour Tea Expense", "EB Bill - Godown", 
    "Diesel for Generator", "Auto Fare for Transport", "Staff Advance - Muthu",
    "Stationery items", "Office Cleaning", "Loading/Unloading Charges", "Water Can"
  ];
  
  for (let i = 1; i <= 30; i++) {
    const cat = expCats[Math.floor(Math.random() * expCats.length)];
    expensesData.push({
      id: uuidv4(),
      date: new Date(Date.now() - Math.floor(Math.random() * 90) * 24 * 60 * 60 * 1000),
      categoryId: cat!.id,
      description: expenseDescriptions[Math.floor(Math.random() * expenseDescriptions.length)],
      amount: (Math.random() * 2000 + 50).toFixed(2),
      paymentMode: ["cash", "bank", "upi", "card"][Math.floor(Math.random() * 4)] as "cash"|"bank"|"upi"|"card"
    });
  }
  
  await db.insert(expenses).values(expensesData);

  console.log("✅ Seed complete! Highly realistic mock data injected successfully.");
}

import { fileURLToPath } from 'url';

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeed().catch(console.error).finally(() => process.exit(0));
}
