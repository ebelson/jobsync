"use client";
import { Question, QuestionListItem } from "@/models/question.model";
import { QuestionCard } from "./QuestionCard";
import { useTranslations } from "next-intl";

type QuestionListProps = {
  questions: QuestionListItem[];
  onEdit: (question: Question) => void;
  onDelete: (questionId: string) => void;
};

export function QuestionList({ questions, onEdit, onDelete }: QuestionListProps) {
  const t = useTranslations("QuestionList");
  if (questions.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        {t("noQuestionsFoundCreateYour")}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {questions.map((question) => (
        <QuestionCard
          key={question.id}
          question={question}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
