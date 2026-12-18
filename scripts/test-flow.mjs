// Test d'intégration RÉEL du flux CDC → GERBER via les vrais endpoints.
// Utilise une session Better Auth (cookie) avec un compte ADMIN.
const BASE = 'http://localhost:3100';
let cookie = '';

async function call(path, method = 'GET', body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      Origin: BASE,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'manual',
  });

  // Capture le cookie de session Better Auth
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) {
    const session = setCookie.split(',').find((c) => c.includes('better-auth.session_token'));
    if (session) cookie = session.split(';')[0].trim();
  }

  const text = await res.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = text.substring(0, 200); }
  console.log(`\n[${res.status}] ${method} ${path}`);
  console.log(JSON.stringify(parsed, null, 2).substring(0, 1500));
  return { status: res.status, data: parsed };
}

console.log('=== 1. Connexion ADMIN ===');
await call('/api/auth/sign-in/email', 'POST', {
  email: 'admin@test.com',
  password: 'password123',
});
console.log('Cookie session capturé :', cookie ? 'OUI' : 'NON');

console.log('\n=== 2. Création projet + parsing CDC (vrai endpoint) ===');
const cdcText = 'Carte de clignotant LED 5V alimentée en 5V DC via connecteur 2 pins. NE555 pour impulsions. LED 5mm clignote à 1Hz. Dimensions max 30x30mm. Connecteur sur le bord supérieur.';
const parse = await call('/api/pcb/requirements/parse', 'POST', {
  answers: [
    { blockId: 'usage', questionId: 'q1', answer: 'Clignotant LED', status: 'confirmed' },
    { blockId: 'function', questionId: 'q2', answer: 'NE555 astable 1Hz', status: 'confirmed' },
    { blockId: 'mechanical', questionId: 'q3', answer: '30x30mm max', status: 'confirmed' },
  ],
  description: cdcText,
  projectName: 'Clignotant LED NE555',
});

const projectId = parse.data?.projectId || parse.data?.id || parse.data?.project?.id;
console.log('\nProjectId:', projectId || '(non trouvé dans la réponse)');

if (projectId) {
  console.log('\n=== 3. État de validation CDC (vrai endpoint GET) ===');
  await call(`/api/cdc/validation-state?projectId=${projectId}`);

  console.log('\n=== 3b. Ajout des 5 catégories CDC requises ===');
  const required = [
    { category: 'usage', key: 'usage', value: 'Clignotant LED pour signalisation' },
    { category: 'function', key: 'fonction', value: 'Génération impulsions 1Hz via NE555' },
    { category: 'processing', key: 'traitement', value: 'Alimentation 5V DC, LED 20mA' },
    { category: 'mechanical', key: 'mecanique', value: 'Format max 30x30mm' },
    { category: 'manufacturing', key: 'fabrication', value: 'Connecteur 2 pins bord supérieur' },
  ];
  for (const r of required) {
    await call('/api/pcb/requirements/add', 'POST', { projectId, ...r });
  }

  console.log('\n=== 4. Validation requirements SPEC1 (vrai endpoint) ===');
  await call('/api/pcb/requirements/validate', 'POST', {
    projectId,
    spec1Requirements: { voltage: '5V' },
    options: {},
  });

  console.log('\n=== 5. État final du projet (GET) ===');
  const finalState = await call(`/api/pcb/projects/${projectId}`);
  console.log('Statut final :', finalState.data?.project?.status || '(non disponible)');
  console.log('Exigences :', finalState.data?.project?.requirements?.length ?? 0);
}
