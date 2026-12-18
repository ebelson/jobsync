import "server-only";

import db from "@/lib/db";
import { resolveAiConfig } from "@/lib/ai/aiConfig";
import { getModel } from "@/lib/ai/providers";
import { runTrackedGeneration } from "@/lib/ai/trackedGeneration";
import { SURFACES } from "@/lib/telemetry";

export const FOLLOW_UP_SYSTEM_PROMPT = `Tu écris des e-mails de relance de candidature pour un candidat.
Règles :
- Langue : celle de l'annonce (français par défaut).
- Court : 80 à 130 mots, ton professionnel et chaleureux, sans flatterie ni formule creuse.
- Rappelle le poste et la date de candidature, redis en une phrase ce que le candidat apporte au poste, propose un échange.
- N'invente aucun fait : pas de nom, de chiffre ou d'expérience absents des informations données.
- Réponds uniquement avec l'e-mail, sous cette forme :
Objet : …

(corps de l'e-mail, signé du nom du candidat)`;

/** Writes a follow-up e-mail for one job with the user's AI model. */
export async function draftFollowUp(userId: string, jobId: string): Promise<string> {
  const job = await db.job.findFirst({
    where: { id: jobId, userId },
    select: {
      description: true,
      appliedDate: true,
      JobTitle: { select: { label: true } },
      Company: { select: { label: true } },
      contactLinks: { select: { Contact: { select: { name: true, title: true } } } },
      Resume: { select: { title: true } },
      User: { select: { name: true } },
    },
  });
  if (!job) throw new Error("Job not found");

  const { config } = await resolveAiConfig(userId, "analyze");
  const model = await getModel(config.provider, config.modelName, userId);
  const description = job.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 2500);
  const contacts = job.contactLinks
    .map((l) => [l.Contact.name, l.Contact.title].filter(Boolean).join(", "))
    .join(" ; ");

  const prompt = [
    `Candidat : ${job.User.name}`,
    `Poste : ${job.JobTitle.label}`,
    `Entreprise : ${job.Company.label}`,
    job.appliedDate && `Candidature envoyée le : ${job.appliedDate.toISOString().slice(0, 10)}`,
    contacts && `Interlocuteur(s) connu(s) : ${contacts}`,
    description && `Annonce :\n${description}`,
  ]
    .filter(Boolean)
    .join("\n");

  const result = await runTrackedGeneration({
    userId,
    feature: "follow_up",
    spanName: "campaign.follow_up_draft",
    surface: SURFACES.COVER_LETTER,
    ai: { ...config, model },
    system: FOLLOW_UP_SYSTEM_PROMPT,
    prompt,
    temperature: 0.4,
    attrs: { "jobsync.user_id": userId, "jobsync.job_id": jobId },
  });
  return result.text.trim();
}
