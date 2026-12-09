"use client";

import { useState, type FormEvent } from "react";
import { Link2, Mail, Trash2, Users } from "lucide-react";
import { Button, Input, Select, Toggle } from "@/components/ui";

export type InviteRole = "viewer" | "editor";
export interface Invite {
  email: string;
  role: InviteRole;
}
export interface CollabState {
  invites: Invite[];
  shareLink: boolean;
}

export const EMPTY_COLLAB: CollabState = { invites: [], shareLink: false };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  value: CollabState;
  onChange: (next: CollabState) => void;
}

export default function CollaborateSection({ value, onChange }: Props) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("viewer");
  const [error, setError] = useState("");

  const add = (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!EMAIL.test(clean)) return setError("Enter a valid email address");
    if (value.invites.some((i) => i.email === clean)) return setError("This person is already invited");
    onChange({ ...value, invites: [...value.invites, { email: clean, role }] });
    setEmail("");
    setError("");
  };

  const remove = (address: string) =>
    onChange({ ...value, invites: value.invites.filter((i) => i.email !== address) });

  const changeRole = (address: string, next: InviteRole) =>
    onChange({
      ...value,
      invites: value.invites.map((i) => (i.email === address ? { ...i, role: next } : i)),
    });

  return (
    <section aria-labelledby="collab-title" className="space-y-4 rounded-2xl border border-border bg-surface-2/50 p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-accent">
          <Users className="h-4 w-4" />
        </span>
        <div>
          <h3 id="collab-title" className="font-semibold">Collaborate</h3>
          <p className="text-sm text-muted">
            Invite SmartDeck users by email, or share a read-only link. Applied once the presentation is generated.
          </p>
        </div>
      </div>

      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="colleague@company.com"
            aria-label="Collaborator email"
            className="pl-9"
          />
        </div>
        <Select
          value={role}
          onChange={(e) => setRole(e.target.value as InviteRole)}
          aria-label="Role"
          className="sm:w-36"
        >
          <option value="viewer">Viewer</option>
          <option value="editor">Editor</option>
        </Select>
        <Button type="submit" variant="soft" disabled={!email.trim()}>Invite</Button>
      </form>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {value.invites.length > 0 && (
        <ul className="space-y-2">
          {value.invites.map((i) => (
            <li key={i.email} className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2 text-sm">
              <span className="truncate">{i.email}</span>
              <div className="flex items-center gap-2">
                <Select
                  value={i.role}
                  onChange={(e) => changeRole(i.email, e.target.value as InviteRole)}
                  aria-label={`Role for ${i.email}`}
                  className="h-8 w-28 py-1 text-xs"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </Select>
                <button
                  type="button"
                  onClick={() => remove(i.email)}
                  aria-label={`Remove ${i.email}`}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between gap-4 border-t border-border pt-4">
        <div className="flex items-center gap-2 text-sm">
          <Link2 className="h-4 w-4 text-muted" />
          <span className="font-semibold">Anyone with the link can view</span>
        </div>
        <Toggle
          checked={value.shareLink}
          onChange={(shareLink) => onChange({ ...value, shareLink })}
          label="Create a read-only share link"
        />
      </div>
    </section>
  );
}
