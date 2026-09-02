import Link from "next/link";
import { LEARNING_ARTICLES } from "@/features/learning/content";
import { GlassCard } from "@/components/ui/glass-card";
import { Badge } from "@/components/ui/badge";

export const metadata = {
  title: "Learning Center",
  description: "Solar education for Philippine homeowners",
};

export default function LearnPage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h1 className="text-3xl font-bold">Learning Center</h1>
        <p className="text-muted-foreground mt-2">Understand every recommendation we make</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
        {LEARNING_ARTICLES.map((article) => (
          <Link key={article.slug} href={`/learn/${article.slug}`}>
            <GlassCard className="p-6 h-full hover:border-solar/50 transition-colors space-y-3">
              <Badge variant="secondary">{article.category}</Badge>
              <h2 className="font-semibold text-lg">{article.title}</h2>
              <p className="text-sm text-muted-foreground">{article.excerpt}</p>
              <p className="text-xs text-muted-foreground">{article.readTime} min read</p>
            </GlassCard>
          </Link>
        ))}
      </div>
    </div>
  );
}
