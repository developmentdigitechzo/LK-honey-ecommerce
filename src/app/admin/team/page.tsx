"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { Badge } from "@astryxdesign/core/Badge";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Banner } from "@astryxdesign/core/Banner";
import { List, ListItem } from "@astryxdesign/core/List";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Card as AxCard } from "@astryxdesign/core/Card";
import { History, Pencil, Trash2, UserPlus, Users } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, Drawer, PageHead, LoadingState, ErrorState, fmtDate, useApi } from "@/components/admin/ui";

interface Member {
  id: string;
  email: string;
  name: string;
  role: "super_admin" | "manager" | "staff";
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}
interface Draft {
  id?: string;
  name: string;
  email: string;
  role: Member["role"];
  active: boolean;
  password: string;
}

export default function TeamPage() {
  const { call, say } = useApi();
  const [team, setTeam] = useState<Member[] | null>(null);
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [roleSections, setRoleSections] = useState<Record<string, string[]>>({});
  const [sectionLabels, setSectionLabels] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [toDelete, setToDelete] = useState<Member | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const r = await fetch("/api/admin/team", { cache: "no-store" }).then((x) => x.json());
      if (!r?.success) throw new Error(r?.error || "Could not load the team.");
      setTeam(r.team || []);
      setRoles(r.roles || {});
      setRoleSections(r.roleSections || {});
      setSectionLabels(r.sections || {});
    } catch (e: any) {
      setError(e.message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!draft) return;
    setFormError("");
    if (!draft.name.trim()) return setFormError("Enter a name.");
    if (!draft.id && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) return setFormError("Enter a valid email.");
    if (draft.password.length > 200) return setFormError("Password must be at most 200 characters.");
    if (draft.password && !draft.password.trim()) return setFormError("Password cannot be only spaces.");
    if (!draft.id && draft.password.length < 10) return setFormError("Password must be at least 10 characters.");
    if (draft.id && draft.password && draft.password.length < 10) return setFormError("New password must be at least 10 characters.");
    setSaving(true);
    const r = await call("/api/admin/team", {
      method: draft.id ? "PUT" : "POST",
      body: draft.id
        ? { id: draft.id, name: draft.name.trim(), role: draft.role, active: draft.active, password: draft.password || undefined }
        : { name: draft.name.trim(), email: draft.email.trim(), role: draft.role, password: draft.password },
    });
    setSaving(false);
    if (r?.member) {
      say("ok", draft.id ? "Team member updated" : "Team member added");
      setDraft(null);
      load();
    }
  };

  const remove = async () => {
    if (!toDelete) return;
    const r = await call(`/api/admin/team?id=${encodeURIComponent(toDelete.id)}`, { method: "DELETE" });
    setToDelete(null);
    if (r) {
      say("ok", "Removed");
      load();
    }
  };

  const roleOptions = (Object.keys(roles).length ? Object.entries(roles) : [["manager", "Manager"], ["staff", "Staff"]]).map(([value, label]) => ({ value, label }));

  return (
    <AdminShell title="Team">
      <PageHead
        title="Team & audit"
        sub="People who can sign in to this admin"
        action={
          <>
            <Button label="Activity log" variant="ghost" icon={<Icon icon={History} />} href="/admin/audit" as={Link} />
            <Button label="Add person" variant="primary" icon={<Icon icon={UserPlus} />} onClick={() => { setFormError(""); setDraft({ name: "", email: "", role: "staff", active: true, password: "" }); }} />
          </>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : !team ? (
        <LoadingState rows={3} />
      ) : team.length === 0 ? (
        <AxCard>
          <EmptyState
            icon={<Icon icon={Users} size="lg" color="secondary" />}
            title="Only you for now"
            description="Add staff to pack orders or reply to messages, each with their own login."
            actions={<Button label="Add person" variant="primary" onClick={() => setDraft({ name: "", email: "", role: "staff", active: true, password: "" })} />}
          />
        </AxCard>
      ) : (
        <AxCard padding={0}>
          <List hasDividers>
            {team.map((m) => (
              <ListItem
                key={m.id}
                startContent={<Avatar name={m.name} size="md" tooltip={false} />}
                label={m.name}
                description={`${m.email}${m.lastLoginAt ? ` · last sign-in ${fmtDate(m.lastLoginAt)}` : ""}`}
                endContent={
                  <HStack gap={1} vAlign="center">
                    <Badge variant={m.active ? "success" : "neutral"} label={m.active ? roles[m.role] || m.role : "Disabled"} />
                    <IconButton label={`Edit ${m.name}`} variant="ghost" icon={<Icon icon={Pencil} />} onClick={() => { setFormError(""); setDraft({ id: m.id, name: m.name, email: m.email, role: m.role, active: m.active, password: "" }); }} />
                    <IconButton label={`Remove ${m.name}`} variant="ghost" icon={<Icon icon={Trash2} />} onClick={() => setToDelete(m)} />
                  </HStack>
                }
              />
            ))}
          </List>
        </AxCard>
      )}

      {Object.keys(roleSections).length > 0 && (
        <Card title="What each role can open">
          <VStack gap={2}>
            {Object.entries(roleSections).map(([role, secs]) => (
              <VStack key={role} gap={0.5}>
                <Text weight="semibold">{roles[role] || role}</Text>
                <Text type="supporting" color="secondary">{secs.map((s) => sectionLabels[s] || s).join(" · ")}</Text>
              </VStack>
            ))}
          </VStack>
        </Card>
      )}

      {draft && (
        <Drawer title={draft.id ? `Edit ${draft.name}` : "Add person"} onClose={() => setDraft(null)}>
          {formError && <Banner status="error" title={formError} collapsible={false} />}
          <TextInput label="Name" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} width="100%" />
          <TextInput label="Email" type="email" value={draft.email} onChange={(v) => setDraft({ ...draft, email: v })} isDisabled={!!draft.id} autoComplete="off" width="100%" />
          <Selector label="Role" options={roleOptions} value={draft.role} onChange={(v) => setDraft({ ...draft, role: (v || "staff") as Member["role"] })} />
          <TextInput
            label={draft.id ? "New password" : "Password"}
            isOptional={!!draft.id}
            description="At least 10 characters. Share it privately."
            type="password"
            value={draft.password}
            onChange={(v) => setDraft({ ...draft, password: v })}
            autoComplete="new-password"
            width="100%"
          />
          {draft.id && <Switch label="Can sign in" value={draft.active} onChange={(v) => setDraft({ ...draft, active: v })} />}
          <Button label={draft.id ? "Save" : "Add person"} variant="primary" width="100%" isLoading={saving} onClick={save} />
        </Drawer>
      )}

      <AlertDialog
        isOpen={!!toDelete}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Remove ${toDelete?.name || "this person"}?`}
        description="They can no longer sign in. The activity log keeps their past actions."
        actionLabel="Remove"
        onAction={remove}
      />
    </AdminShell>
  );
}
