import { notFound } from "next/navigation";
import Link from "next/link";
import { LEARNING_ARTICLES } from "@/features/learning/content";
import { ArrowLeft } from "lucide-react";

export async function generateStaticParams() {
  return LEARNING_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = LEARNING_ARTICLES.find((a) => a.slug === slug);
  if (!article) return {};
  return { title: article.title, description: article.excerpt };
}

export default async function LearnArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = LEARNING_ARTICLES.find((a) => a.slug === slug);
  if (!article) notFound();

  return (
    <article className="container mx-auto px-4 py-16 max-w-3xl">
      <Link href="/learn" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-8">
        <ArrowLeft className="h-4 w-4" /> Learning Center
      </Link>
      <h1 className="text-4xl font-bold tracking-tight mb-4">{article.title}</h1>
      <p className="text-muted-foreground mb-8">{article.excerpt}</p>
      <div className="prose prose-slate dark:prose-invert max-w-none">
        {article.content.split("\n\n").map((para, i) => (
          <p key={i} className="mb-4 leading-relaxed">{para}</p>
        ))}
      </div>
    </article>
  );
}
