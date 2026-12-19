// Indexeur Vectoriel RAG
// Découpe documents, génère embeddings, stocke en BDD
import fs from 'fs';
import path from 'path';

// Configuration
const NORMALIZED_ROOT = path.join('F:', path.sep, 'PartIVA', 'src', 'data', 'normalized');
const EMBEDDING_DIMENSIONS = 1536; // text-embedding-3-small
const BATCH_SIZE = 10;

// Simulation de génération d'embedding (à remplacer par appel API OpenAI)
function generateEmbedding(content: string): number[] {
  const embedding = new Array(EMBEDDING_DIMENSIONS).fill(0);
  // Hash simple du contenu
  let h = 0;
  for (let i = 0; i < content.length; i++) {
    h = ((h << 5) - h + content.charCodeAt(i)) | 0;
  }
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    embedding[i] = (h + i * 0.01) % 1.0;
  }
  return embedding;
}

// Extraire les chunks (sections ##) d'un contenu Markdown
function extractChunks(content: string): Array<{ content: string; metadata: { title: string; wordCount: number } }> {
  const chunks: Array<{ content: string; metadata: { title: string; wordCount: number } }> = [];
  const sections = content.split(/^## /m);
  
  // Premier élément = contenu avant la première section ##
  const intro = sections[0]?.trim() ?? '';
  if (intro.length > 0) {
    chunks.push({
      content: intro,
      metadata: { title: 'Introduction', wordCount: intro.split(/\s+/).length || 0 }
    });
  }
  
  // Éléments suivants = sections ##
  for (let i = 1; i < sections.length; i++) {
    const section = sections[i]?.trim() ?? '';
    if (section.length > 0) {
      chunks.push({
        content: section,
        metadata: { title: `Section ${i}`, wordCount: section.split(/\s+/).length || 0 }
      });
    }
  }
  
  return chunks;
}

// Trouver tous les documents normalisés
// Structure attendue : normalized/<sourceId>/<sous-dossier>/content.md
function findDocs(): Array<{ sourceId: string; docId: string; content: string }> {
  const docs: Array<{ sourceId: string; docId: string; content: string }> = [];
  
  if (!fs.existsSync(NORMALIZED_ROOT)) {
    console.log('⚠️ Dossier normalisé introuvable :', NORMALIZED_ROOT);
    return docs;
  }

  // Parcourir les dossiers de source directement sous normalized/
  const sourceDirs = fs.readdirSync(NORMALIZED_ROOT, { withFileTypes: true })
    .filter((d): d is fs.Dirent => d.isDirectory());
  
  console.log('📁 Sources trouvées :', sourceDirs.map(d => d.name));
  
  for (const sourceDir of sourceDirs) {
    const sourceId = sourceDir.name;
    const sourcePath = path.join(NORMALIZED_ROOT, sourceId);
    
    // Parcourir récursivement ce dossier de source
    try {
      // Utiliser une approche simple : trouver tous les fichiers content.md
      const contentFiles: string[] = [];
      
      function walkDir(currentDir: string) {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(currentDir, entry.name);
          if (entry.isDirectory()) {
            walkDir(fullPath);
          } else if (entry.name.endsWith('content.md')) {
            contentFiles.push(fullPath);
          }
        }
      }
      
      walkDir(sourcePath);
      
      console.log(`   📁 ${sourceDir.name}: ${contentFiles.length} fichiers content.md`);
      
      for (const contentFile of contentFiles) {
        // relativePath par rapport au dossier source
        const relativePath = path.relative(sourcePath, contentFile);
        // docId = nom du dossier parent de content.md
        const docId = path.dirname(relativePath);
        
        try {
          const absoluteContentPath = path.join(sourcePath, relativePath);
          const content = fs.readFileSync(absoluteContentPath, 'utf-8');
          if (content.trim().length > 0) {
            docs.push({
              sourceId,
              docId,
              content,
            });
          }
        } catch (e) {
          console.error(`❌ Erreur lecture ${relativePath}:`, (e as Error).message);
        }
      }
    } catch (e) {
      console.error(`❌ Erreur lecture dossier ${sourceId}:`, (e as Error).message);
    }
  }
  
  return docs;
}

// Point d'entrée principal
async function indexDocuments() {
  console.log('\n🔬 Début de l\'indexation vectorielle RAG\n');

  const docs = findDocs();
  console.log(`📊 ${docs.length} documents trouvés dans normalized/`);

  if (docs.length === 0) {
    console.log('⚠️ Aucun document trouvé. Vérifiez la structure de normalized/');
    if (fs.existsSync(NORMALIZED_ROOT)) {
      const dirs = fs.readdirSync(NORMALIZED_ROOT, { withFileTypes: true }).filter(d => d.isDirectory());
      console.log('Structure :', dirs.map(d => d.name));
    }
    return;
  }

  // Collecter tous les chunks
  const allChunks: Array<{ content: string; metadata: { title: string; wordCount: number }; docId: string; sourceId: string }> = [];

  for (const doc of docs) {
    const chunks = extractChunks(doc.content);
    for (const chunk of chunks) {
      allChunks.push({
        content: chunk.content,
        metadata: { ...chunk.metadata, title: doc.content.substring(0, 50) },
        docId: doc.docId,
        sourceId: doc.sourceId,
      });
    }
  }

  console.log(`\n📦 ${allChunks.length} chunks générés sur ${docs.length} documents`);

  // Générer les embeddings par batch
  console.log('🔧 Génération des embeddings...');
  const embeddedChunks = [];

  for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
    const batch = allChunks.slice(i, i + BATCH_SIZE);
    
    for (const chunk of batch) {
      try {
        const vector = generateEmbedding(chunk.content);
        
        embeddedChunks.push({
          id: `${chunk.docId}-${chunk.metadata.title.replace(/\s+/g, '-')}`,
          content: chunk.content,
          embedding: vector,
          metadata: {
            ...chunk.metadata,
            sourceId: chunk.sourceId,
            docId: chunk.docId,
          },
        });
      } catch (err) {
        console.error(`❌ Erreur embedding chunk:`, (err as Error).message);
      }
    }
  }

  console.log(`✅ ${embeddedChunks.length} embeddings générés`);

  // Stockage via la couche vectorielle unifiée (locale ou web selon le mode).
  const { vectorStore } = await import('@/lib/vector');
  await vectorStore.upsert(
    embeddedChunks.map((c) => ({
      id: c.id,
      content: c.content,
      embedding: c.embedding,
      metadata: c.metadata,
    })),
  );

  const total = await vectorStore.count();
  console.log(`\n💾 Index stocké dans la base vectorielle (${vectorStore.kind})`);
  console.log(`   Total chunks dans l'index: ${total}`);
  console.log('\n🚀 Indexation RAG terminée');
}

// Point d'entrée
(async () => {
  try {
    await indexDocuments();
    process.exit(0);
  } catch (err) {
    console.error('❌ Erreur fatale indexation:', err);
    process.exit(1);
  }
})();