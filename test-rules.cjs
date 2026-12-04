const { PrismaClient } = require('./node_modules/.prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    // Check if we can access the rule model
    if (prisma.rule) {
      console.log('✅ prisma.rule model is available');
      console.log('Rule model fields:', Object.keys(prisma.rule).join(', '));
    } else {
      console.log('❌ prisma.rule model not available');
    }
    
    // Check RuleCategory
    if (prisma.ruleCategory) {
      console.log('✅ prisma.ruleCategory model is available');
    }
    
    // Test count
    const ruleCount = await prisma.rule.count();
    console.log('📊 Current rule count in DB:', ruleCount);
    
    // List rules with category filter
    const rulesC1 = await prisma.rule.findMany({
      where: { category: 'C1', status: 'active' },
      include: { category: true }
    });
    console.log('📋 C1 Règles actives:', rulesC1.length, 'trouvées');
    rulesC1.forEach(r => console.log('  -', r.name, 'v' + r.version));
    
  } catch (error) {
    console.error('❌ Error testing Prisma client:', error.message);
  } finally {
    await prisma.$disconnect();
  }
}

test();