"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Copy, Link2, Mail, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { Button, Input, Modal, Select, Toggle } from "@/components/ui";

type Role = "viewer" | "editor";
interface Member {
  userId: string;
  name: string;
  email: string;
  role: Role;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  deckId: string;
  open: boolean;
  onClose: () => void;
}

export default function ShareDialog({ deckId, open, onClose }: Props) {
  const toast = useToast();
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [token, setToken] = useState<string | null>(null);

  const shareUrl = token ? `${window.location.origin}/shared/${token}` : "";

  const load = useCallback(() => {
    api<{ members: Member[] }>(`/decks/${deckId}/members`)
      .then((r) => setMembers(r.members))
      .catch((e) => toast(e instanceof Error ? e.message : "Could not load collaborators", "error"));
    api<{ token: string | null }>(`/decks/${deckId}/link`)
      .then((r) => setToken(r.token))
      .catch(() => undefined);
  }, [deckId, toast]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!EMAIL.test(clean)) return setError("Enter a valid email address");
    setError("");
    setBusy(true);
    try {
      await api(`/decks/${deckId}/members`, { method: "POST", json: { email: clean, role } });
      setEmail("");
      toast(`Invitation sent to ${clean}`);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invitation failed");
    } finally {
      setBusy(false);
    }
  };

  const changeRole = async (member: Member, next: Role) => {
    try {
      await api(`/decks/${deckId}/members`, { method: "POST", json: { email: member.email, role: next } });
      load();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not change role", "error");
    }
  };

  const remove = async (member: Member) => {
    try {
      await api(`/decks/${deckId}/members/${member.userId}`, { method: "DELETE" });
      setMembers((list) => list.filter((m) => m.userId !== member.userId));
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not remove collaborator", "error");
    }
  };

  const toggleLink = async (on: boolean) => {
    try {
      if (on) {
        const r = await api<{ token: string }>(`/decks/${deckId}/link`, { method: "POST" });
        setToken(r.token);
      } else {
        await api(`/decks/${deckId}/link`, { method: "DELETE" });
        setToken(null);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not update the share link", "error");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast("Share link copied");
    } catch {
      toast(shareUrl);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Share presentation">
      <div className="space-y-6">
        <section className="space-y-3">
          <h4 className="flex items-center gap-2 text-sm font-semibold"><Mail className="h-4 w-4 text-muted" /> Invite collaborators</h4>
          <form onSubmit={invite} className="flex flex-col gap-2 sm:flex-row">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="colleague@company.com"
              aria-label="Collaborator email"
              className="flex-1"
            />
            <Select value={role} onChange={(e) => setRole(e.target.value as Role)} aria-label="Role" className="sm:w-32">
              <option value="viewer">Viewer</option>
              <option value="editor">Editor</option>
            </Select>
            <Button type="submit" variant="soft" disabled={busy || !email.trim()}>Invite</Button>
          </form>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}

          {members.length === 0 ? (
            <p className="text-sm text-muted">No collaborators yet.</p>
          ) : (
            <ul className="space-y-2">
              {members.map((m) => (
                <li key={m.userId} className="flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="truncate text-xs text-muted">{m.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={m.role}
                      onChange={(e) => changeRole(m, e.target.value as Role)}
                      aria-label={`Role for ${m.email}`}
                      className="h-8 w-28 py-1 text-xs"
                    >
                      <option value="viewer">Viewer</option>
                      <option value="editor">Editor</option>
                    </Select>
                    <button
                      type="button"
                      onClick={() => remove(m)}
                      aria-label={`Remove ${m.email}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted hover:bg-surface hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-4">
            <h4 className="flex items-center gap-2 text-sm font-semibold"><Link2 className="h-4 w-4 text-muted" /> Read-only link</h4>
            <Toggle checked={token !== null} onChange={toggleLink} label="Enable read-only share link" />
          </div>
          {token && (
            <div className="flex gap-2">
              <Input readOnly value={shareUrl} aria-label="Share link" className="flex-1 text-xs" />
              <Button variant="outline" size="sm" onClick={copy}><Copy className="h-4 w-4" /> Copy</Button>
            </div>
          )}
          <p className="text-xs text-muted">Anyone with the link can view the presentation. Turn it off to revoke access.</p>
        </section>
      </div>
    </Modal>
  );
}
