import { prisma } from '../src/lib/prisma';

const items = [
  { name: 'Résistance 330R', componentType: 'resistor', category: 'passive', symbol: 'R', footprint: '0805', supplier: 'local', supplierRef: 'R-330R-0805', price: 0.05, stock: 200, stockStatus: 'in_stock' },
  { name: 'Résistance 1k', componentType: 'resistor', category: 'passive', symbol: 'R', footprint: '0805', supplier: 'local', supplierRef: 'R-1K-0805', price: 0.05, stock: 200, stockStatus: 'in_stock' },
  { name: 'Résistance 10k', componentType: 'resistor', category: 'passive', symbol: 'R', footprint: '0805', supplier: 'local', supplierRef: 'R-10K-0805', price: 0.05, stock: 200, stockStatus: 'in_stock' },
  { name: 'Condensateur 100nF', componentType: 'capacitor', category: 'passive', symbol: 'C', footprint: '0805', supplier: 'local', supplierRef: 'C-100NF-0805', price: 0.08, stock: 200, stockStatus: 'in_stock' },
  { name: 'Condensateur 10uF', componentType: 'capacitor', category: 'passive', symbol: 'C', footprint: '1206', supplier: 'local', supplierRef: 'C-10UF-1206', price: 0.15, stock: 100, stockStatus: 'in_stock' },
  { name: 'LED rouge 5mm', componentType: 'led', category: 'active', symbol: 'LED', footprint: 'LED_THT_5mm', supplier: 'local', supplierRef: 'LED-RED-5MM', price: 0.20, stock: 100, stockStatus: 'in_stock' },
  { name: 'Diode 1N4148', componentType: 'diode', category: 'active', symbol: 'D', footprint: 'DO-35', supplier: 'local', supplierRef: 'D-1N4148', price: 0.10, stock: 100, stockStatus: 'in_stock' },
  { name: 'Transistor 2N2222', componentType: 'transistor', category: 'active', symbol: 'Q', footprint: 'TO-92', supplier: 'local', supplierRef: 'Q-2N2222', price: 0.30, stock: 50, stockStatus: 'in_stock' },
  { name: 'Régulateur AMS1117-3.3', componentType: 'regulator', category: 'power', symbol: 'U', footprint: 'SOT-223', supplier: 'local', supplierRef: 'U-AMS1117-33', price: 0.60, stock: 30, stockStatus: 'in_stock' },
  { name: 'Connecteur 2 broches', componentType: 'connector', category: 'connector', symbol: 'J', footprint: 'PinHeader_1x02', supplier: 'local', supplierRef: 'J-2P', price: 0.25, stock: 50, stockStatus: 'in_stock' },
];

async function main() {
  let created = 0;
  let updated = 0;
  for (const item of items) {
    const existing = await prisma.componentCatalog.findFirst({
      where: { name: item.name, footprint: item.footprint },
      select: { id: true },
    });
    if (existing) {
      await prisma.componentCatalog.update({
        where: { id: existing.id },
        data: { componentType: item.componentType, category: item.category, symbol: item.symbol, footprint: item.footprint, supplier: item.supplier, supplierRef: item.supplierRef },
      });
      await prisma.componentPrice.create({
        data: { catalogId: existing.id, price: item.price, currency: 'DT', stockStatus: item.stockStatus, stock: item.stock },
      });
      updated++;
      console.log('UPDATED', item.name);
    } else {
      const createdRow = await prisma.componentCatalog.create({
        data: { name: item.name, componentType: item.componentType, category: item.category, symbol: item.symbol, footprint: item.footprint, supplier: item.supplier, supplierRef: item.supplierRef },
      });
      await prisma.componentPrice.create({
        data: { catalogId: createdRow.id, price: item.price, currency: 'DT', stockStatus: item.stockStatus, stock: item.stock },
      });
      created++;
      console.log('CREATED', item.name);
    }
  }
  console.log(JSON.stringify({ created, updated, total: items.length }));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
