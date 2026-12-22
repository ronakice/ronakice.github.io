export const topics = [
  { id: "retrieval", name: "Retrieval" },
  { id: "reranking", name: "Reranking" },
  { id: "rag", name: "RAG", long: "retrieval-augmented generation" },
  { id: "llms", name: "Language models", long: "large language models llm" },
  { id: "benchmarking", name: "Benchmarking" },
  { id: "evaluation", name: "Evaluation" },
] as const

export type TopicId = (typeof topics)[number]["id"]
