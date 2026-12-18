"use client";
import { ResumeSection } from "@/models/profile.model";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../ui/card";
import { Button } from "../ui/button";
import { Pencil } from "lucide-react";
import { format } from "date-fns";
import { TipTapContentViewer } from "../TipTapContentViewer";
import { useTranslations } from "next-intl";
import { TL } from "@/components/TL";

interface ExperienceCardProps {
  experienceSection: ResumeSection | undefined;
  openDialogForEdit: (id: string) => void;
}

function ExperienceCard({
  experienceSection,
  openDialogForEdit,
}: ExperienceCardProps) {
  const t = useTranslations("ExperienceCard");
  return (
    <>
      <CardTitle className="pl-6 py-3">
        {experienceSection?.sectionTitle}
      </CardTitle>
      {experienceSection?.workExperiences?.map(
        ({
          id,
          jobTitle,
          Company,
          location,
          startDate,
          endDate,
          description,
        }) => (
          <Card key={id}>
            <CardHeader className="p-2 pb-0 flex-row justify-between relative">
              <CardTitle className="text-xl pl-4"><TL>{jobTitle.label}</TL></CardTitle>
              <Button
                title={t("edit")}
                variant="ghost"
                size="icon"
                className="h-8 w-8 absolute top-2 right-2"
                onClick={() => openDialogForEdit(id!)}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span className="sr-only">{t("edit")}</span>
              </Button>
            </CardHeader>
            <CardContent>
              <h3><TL>{Company.label}</TL></h3>
              <CardDescription>
                {format(startDate, "MMM yyyy")} -{" "}
                {endDate ? format(endDate, "MMM yyyy") : t("present")}
                <br />
                <TL>{location.label}</TL>
              </CardDescription>
              <div className="pt-2">
                <TipTapContentViewer content={description} />
              </div>
            </CardContent>
          </Card>
        )
      )}
    </>
  );
}

export default ExperienceCard;
