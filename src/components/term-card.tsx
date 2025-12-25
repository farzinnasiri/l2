"use client";

import { Term } from "@/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

export function TermCard({ term }: { term: Term }) {
    const router = useRouter();

    return (
        <Card
            className="mb-3 hover:shadow-md transition-shadow cursor-pointer border shadow-sm dark:bg-card/40"
            onClick={() => router.push(`/term/${term.id}`)}
        >
            <CardContent className="p-4 flex justify-between items-center">
                <div>
                    <h3 className="font-medium text-lg">{term.term}</h3>
                    <p className="text-muted-foreground">{term.termTranslation}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                    <Badge variant={term.status >= 4 ? "default" : "secondary"} className="w-fit">
                        Lvl {term.status}
                    </Badge>
                    <div className="text-xs text-muted-foreground">
                        {term.reviewCount} reviews
                    </div>
                </div>
            </CardContent>
        </Card>
    )
}
