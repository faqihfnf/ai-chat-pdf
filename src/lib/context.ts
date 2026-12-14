import { generateEmbeddings } from "./gemini";
import { pc } from "./pinecone";

export async function getFromEmbeddings(
  embeddings: number[],
  namespace: string
) {
  const index = pc
    .index(process.env.PINECONE_INDEX_NAME as string)
    .namespace(namespace);

  try {
    const queryResult = await index.query({
      vector: embeddings,
      topK: 10,
      includeValues: true,
      includeMetadata: true,
    });
    return queryResult.matches || [];
  } catch (error) {
    throw error;
  }
}

export async function getContext(query: string, namespace: string) {
  const queryEmbeddings = await generateEmbeddings(query);
  const context = await getFromEmbeddings(queryEmbeddings, namespace);

  const filteredText = context.filter(
    (match) => match.score && match.score > 0.5
  );

  const docs = filteredText.map((doc) => doc?.metadata?.text);

  return docs;
}
