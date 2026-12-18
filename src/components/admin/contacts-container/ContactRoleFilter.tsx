"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { ContactRole } from "@/models/contact.model";
import { useTranslations } from "next-intl";
import { TL } from "@/components/TL";

// Select cannot hold an empty-string value, so all-roles gets a sentinel
const ALL = "all";

type Props = {
  roles: ContactRole[];
  roleId?: string;
  onRoleChange: (roleId?: string) => void;
};

export function ContactRoleFilter({ roles, roleId, onRoleChange }: Props) {
  const t = useTranslations("ContactRoleFilter");
  return (
    <Select
      value={roleId ?? ALL}
      onValueChange={(v) => onRoleChange(v === ALL ? undefined : v)}
    >
      <SelectTrigger aria-label={t("filterByRole")} className="h-8 w-[160px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("allRoles")}</SelectItem>
        {roles.map((role) => (
          <SelectItem key={role.id} value={role.id}>
            <TL>{role.label}</TL>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
