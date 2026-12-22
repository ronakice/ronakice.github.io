export interface Update {
  date: string
  text: string
  link?: string
  /** Must appear verbatim in `text`; that span becomes the link. */
  linkText?: string
}

// Newest first.
export const updates: Update[] = [
  {
    date: "Jun 2026",
    text: "Life update: I joined Databricks AI Research!"
  },
  {
    date: "Apr 2026",
    text: "Two papers accepted at SIGIR 2026: Auto-Judge, a benchmark for LLM judges in citation-grounded RAG, and automating long-form query generation!"
  },
  {
    date: "Mar 2026",
    text: "The overview of the TREC 2025 RAG Track is out! We are running the track again in 2026.",
    link: "https://arxiv.org/abs/2603.09891",
    linkText: "overview of the TREC 2025 RAG Track"
  },
  {
    date: "Apr 2025",
    text: "We have five papers accepted at SIGIR 2025! See you all in Padova!"
  },
  {
    date: "Nov 2024",
    text: "We had a successful first year of the TREC RAG 2024 Track with many submissions! Looking forward to Y2.",
    link: "https://trec-rag.github.io/",
    linkText: "TREC RAG 2024 Track"
  },
  {
    date: "Feb 2024",
    text: "Organizing the TREC RAG 2024 Track! Do submit your systems :))",
    link: "https://trec-rag.github.io/",
    linkText: "TREC RAG 2024 Track"
  },
  {
    date: "Dec 2023",
    text: "We introduced RankZephyr which garnered great community engagement!"
  },
  {
    date: "Dec 2023",
    text: "I'm excited to visit Singapore for EMNLP 2023 to present our work \"How Does Generative Retrieval Scale to Millions of Passages?\""
  },
  {
    date: "Nov 2023",
    text: "I will be leading the TREC 2024 Retrieval-Augmented Generation Track! More information coming soon!"
  },
  {
    date: "Sep 2023",
    text: "We introduced RankVicuna, the first zero-shot listwise reranker that leverages open-source LLMs!"
  }
]
