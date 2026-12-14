import { Pinecone } from "@pinecone-database/pinecone";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { generateEmbeddings } from "./gemini";
import { getObjectBytes } from "./r2";

export const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY as string,
});

const index = pc.index(process.env.PINECONE_INDEX_NAME as string);

// Indexes the PDF stored at fileKey into the Pinecone namespace for one chat.
export async function LoadToPinecone({ namespace, fileKey }: { namespace: string; fileKey: string }) {
  try {
    //# obtain the file from storage
    const bytes = await getObjectBytes(fileKey);
    const loader = new PDFLoader(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }));
    const pages = await loader.load();

    //# split it into chunks
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const splitDocs = await textSplitter.splitDocuments(pages);
    //# create embeddings for each chunk
    const texts = splitDocs.map((doc) => doc.pageContent);
    const embeddings = await Promise.all(
      texts.map(async (text) => await generateEmbeddings(text))
    );
    //# create vector object
    const vectors = splitDocs.map((doc, index) => ({
      id: `${namespace}-${index}`,
      values: embeddings[index],
      metadata: {
        source: fileKey,
        page: doc.metadata.page,
        text: doc.pageContent,
        chunk: index,
      },
    }));
    //# upload to pinecone
    await index.namespace(namespace).upsert(vectors);
    return { pageCount: pages.length };
  } catch (error) {
    console.log("Error Load To Pinecone", error);
    throw error;
  }
}

export async function deleteNamespace(namespace: string) {
  try {
    const result = await index.namespace(namespace).deleteAll();
    return result;
  } catch (error) {
    console.log("Error Delete Namespace", error);
    throw error;
  }
}
