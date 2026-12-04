import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Code2,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Trash2,
  Users,
  Search,
  Play,
  Pause,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { relativeTime } from "@/lib/format";
import type { Submission } from "@/types/api";

type PendingAction =
  | { kind: "resetTeam"; teamId: string; teamName: string }
  | { kind: "deleteTeam"; teamId: string; teamName: string; teamCode: string };

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError ? error.message : fallback;
}

export function AdminPage() {
  const { organizerToken, signInOrganizer, signOutOrganizer } = useAuth();

  const [passcode, setPasscode] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [tab, setTab] = useState("teams");
  const [teamSearch, setTeamSearch] = useState("");
  const [actionError, setActionError] = useState("");
  const [loginError, setLoginError] = useState("");
  const [createError, setCreateError] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isResetEventOpen, setIsResetEventOpen] = useState(false);
  const [resetConfirmation, setResetConfirmation] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [createdPin, setCreatedPin] = useState<{ code: string; pin: string } | null>(null);

  // Create team dialog
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newMembers, setNewMembers] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const { data: event, error: eventQueryError, refetch: refetchEvent } = useQuery({
    queryKey: ["admin-event", organizerToken],
    queryFn: () => api.adminEvent(organizerToken as string),
    enabled: Boolean(organizerToken),
    refetchInterval: 10_000,
  });

  // Queries
  const {
    data: teams,
    error: teamsQueryError,
    isLoading: isLoadingTeams,
    refetch: refetchTeams,
  } = useQuery({
    queryKey: ["admin-teams", organizerToken],
    queryFn: () => api.adminTeams(organizerToken as string),
    enabled: Boolean(organizerToken),
    refetchInterval: 10_000,
  });

  const {
    data: submissions,
    error: submissionsQueryError,
    isLoading: isLoadingSubmissions,
    refetch: refetchSubmissions,
  } = useQuery({
    queryKey: ["admin-submissions", organizerToken],
    queryFn: () => api.adminSubmissions(organizerToken as string),
    enabled: Boolean(organizerToken),
    refetchInterval: 5_000,
  });

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    if (!passcode) return;
    setIsLoggingIn(true);
    setLoginError("");
    try {
      await signInOrganizer(passcode);
      toast.success("Organizer session authorized.");
      setPasscode("");
    } catch (err) {
      setLoginError(errorMessage(err, "Invalid organizer passcode."));
    } finally {
      setIsLoggingIn(false);
    }
  }

  async function handleCreateTeam(e: FormEvent) {
    e.preventDefault();
    if (!organizerToken || !newCode.trim() || !newName.trim()) return;
    setIsCreating(true);
    setCreateError("");
    try {
      const members = newMembers
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean);

      const created = await api.adminCreateTeam(organizerToken, {
        code: newCode.trim().toUpperCase(),
        name: newName.trim(),
        members,
      });

      await refetchTeams();
      setCreatedPin({ code: created.code, pin: created.pin });
      toast.success(`Team ${created.code} created.`);
      setIsCreateOpen(false);
      setNewCode("");
      setNewName("");
      setNewMembers("");
    } catch (err) {
      setCreateError(errorMessage(err, "Failed to create team."));
    } finally {
      setIsCreating(false);
    }
  }

  async function handleResetTeam(teamId: string, teamName: string) {
    setActionError("");
    try {
      await api.adminResetTeam(organizerToken as string, teamId);
      await refetchTeams();
      toast.success(`Progress reset for ${teamName}.`);
    } catch (err) {
      setActionError(errorMessage(err, "Failed to reset team."));
    }
  }

  async function handleDeleteTeam(teamId: string, teamName: string, teamCode: string) {
    setActionError("");
    try {
      await api.adminDeleteTeam(organizerToken as string, teamId);
      await refetchTeams();
      await refetchSubmissions();
      toast.success(`Team "${teamName}" (${teamCode}) deleted.`);
    } catch (err) {
      setActionError(errorMessage(err, "Failed to delete team."));
    }
  }

  async function handleResetEvent() {
    setActionError("");
    try {
      await api.adminResetEvent(organizerToken as string);
      await refetchTeams();
      await refetchSubmissions();
      toast.success("Event progress reset for all teams.");
    } catch (err) {
      setActionError(errorMessage(err, "Failed to reset event."));
    } finally {
      setIsResetEventOpen(false);
      setResetConfirmation("");
    }
  }

  async function handleEventToggle() {
    if (!organizerToken) return;
    setActionError("");
    try {
      if (event?.starts_at && !event.paused_at) {
        await api.adminPauseEvent(organizerToken);
      } else {
        await api.adminStartEvent(organizerToken);
      }
      await refetchEvent();
      toast.success(event?.starts_at && !event.paused_at ? "Event paused." : "Event started.");
    } catch (err) {
      setActionError(errorMessage(err, "Could not update the event."));
    }
  }

  async function confirmPendingAction() {
    const action = pendingAction;
    setPendingAction(null);
    if (action?.kind === "resetTeam") await handleResetTeam(action.teamId, action.teamName);
    if (action?.kind === "deleteTeam") {
      await handleDeleteTeam(action.teamId, action.teamName, action.teamCode);
    }
  }

  const visibleTeams = (teams ?? []).filter((team) =>
    `${team.name} ${team.code} ${team.members.join(" ")}`.toLowerCase().includes(teamSearch.toLowerCase()),
  );
  const queryError = eventQueryError ?? (tab === "teams" ? teamsQueryError : submissionsQueryError);

  // If not logged in as organizer, show auth gate
  if (!organizerToken) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-12rem)] max-w-md items-center py-14">
        <Card className="w-full p-6 sm:p-8">
          <div className="mb-6 grid h-11 w-11 place-items-center rounded-xl border border-violet/30 bg-violet/10 text-violet">
            <Shield size={20} />
          </div>
          <h1 className="font-display text-2xl font-semibold text-ink">
            Organizer Console
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Enter the organizer passcode to manage teams, watch real-time submissions, or reset the event.
          </p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            {loginError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{loginError}</p>}
            <Field label="Organizer passcode" htmlFor="organizer-passcode">
              <Input
                id="organizer-passcode"
                type="password"
                placeholder="••••••••"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                required
              />
            </Field>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={isLoggingIn}
            >
              {isLoggingIn ? "Verifying…" : "Access Console"}
            </Button>
          </form>
          <Link
            to="/"
            className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-lavender/50 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            ← Back to Home
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 py-8 pb-20">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="mono-label text-violet">EVENT CONTROL</span>
            <Badge variant="violet">ORGANIZER</Badge>
          </div>
          <h1 className="mt-1 font-display text-3xl font-semibold text-ink">
            Organizer Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
          <Link
            to="/"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-[13px] font-medium text-ink transition-colors hover:border-lavender/50 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <span aria-hidden="true">←</span> Back to Home
          </Link>
          <div className="text-right text-xs text-muted">
            <div>{event?.starts_at ? (event.paused_at ? "Event paused" : "Event running") : "Waiting to start"}</div>
          </div>
          <Button variant="secondary" size="sm" onClick={handleEventToggle}>
            {event?.starts_at && !event.paused_at ? <><Pause size={14} /> Pause</> : <><Play size={14} /> Start event</>}
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setIsResetEventOpen(true)}
            title="Reset whole event"
          >
            <RotateCcw size={14} /> Reset Event
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={signOutOrganizer}
            className="text-muted hover:text-ink"
          >
            <LogOut size={14} /> Exit
          </Button>
        </div>
      </div>

      {(actionError || queryError) && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{actionError || errorMessage(queryError, "Unable to load organizer data.")}</p>}

      {/* Tabs */}
      <div className="flex items-center justify-between">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="teams">
              <Users size={14} /> Teams ({teams?.length ?? 0})
            </TabsTrigger>
            <TabsTrigger value="submissions">
              <Code2 size={14} /> Live Submissions
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {tab === "teams" && (
          <div className="relative w-full max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <Input aria-label="Search teams" value={teamSearch} onChange={(e) => setTeamSearch(e.target.value)} placeholder="Search teams" className="h-9 pl-8 text-xs" />
          </div>
        )}

        {tab === "teams" && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateOpen(true)}
          >
            <Plus size={14} /> Add Team
          </Button>
        )}
      </div>

      {createdPin && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">
        <span>Team {createdPin.code} one-time PIN: <strong className="font-mono tracking-widest">{createdPin.pin}</strong></span>
        <Button variant="secondary" size="sm" onClick={async () => {
          try {
            await navigator.clipboard.writeText(createdPin.pin);
            toast.success("PIN copied.");
          } catch {
            setActionError("Could not copy the PIN. Select and copy it manually.");
          }
        }}>Copy PIN</Button>
      </div>}

      {/* Tab: Teams */}
      {tab === "teams" && (
        <div className="space-y-4">
          {isLoadingTeams ? (
            <Skeleton className="h-64 w-full" />
          ) : !teams || visibleTeams.length === 0 ? (
            <EmptyState
              command="admin teams --list"
              message="No teams found"
              action={
                <Button onClick={() => setIsCreateOpen(true)} size="sm">
                  Create First Team
                </Button>
              }
            />
          ) : (
            <div className="panel overflow-hidden border-line">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-line bg-elevated/70 text-faint">
                    <th className="py-3 px-4">CODE</th>
                    <th className="py-3 px-4 font-sans">NAME</th>
                    <th className="py-3 px-4">STATUS</th>
                    <th className="py-3 px-4 text-center">SOLVED</th>
                    <th className="py-3 px-4 text-center">SCORE</th>
                    <th className="py-3 px-4 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 bg-surface">
                  {visibleTeams.map((t) => (
                    <tr key={t.id} className="hover:bg-elevated/40">
                      <td className="py-3 px-4 font-bold text-accent">{t.code}</td>
                      <td className="py-3 px-4 font-sans font-semibold text-ink">
                        {t.name}
                        {t.members && t.members.length > 0 && (
                          <div className="text-[11px] font-normal text-muted">
                            {t.members.join(", ")}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={
                            t.escaped
                              ? "success"
                              : t.status === "expired"
                                ? "danger"
                                : "accent"
                          }
                        >
                          {t.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-center">{t.solved}/5</td>
                      <td className="py-3 px-4 text-center font-bold text-ink">
                        {t.score}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setPendingAction({ kind: "resetTeam", teamId: t.id, teamName: t.name })}
                            className="text-xs text-muted hover:text-ink"
                            title="Reset team progress"
                          >
                            <RotateCcw size={12} /> Reset
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setPendingAction({ kind: "deleteTeam", teamId: t.id, teamName: t.name, teamCode: t.code })}
                            className="text-xs text-danger hover:bg-danger/10"
                            title="Permanently delete team"
                          >
                            <Trash2 size={12} /> Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab: Submissions Feed */}
      {tab === "submissions" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-muted font-mono">
            <span>SHOWING LAST 100 CODE RUNS</span>
            <button
              onClick={() => refetchSubmissions()}
              className="inline-flex items-center gap-1 hover:text-ink"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          {isLoadingSubmissions ? (
            <Skeleton className="h-64 w-full" />
          ) : !submissions || submissions.length === 0 ? (
            <EmptyState
              command="admin submissions --tail"
              message="No submissions yet"
              description="Submissions from teams running code will appear here in real-time."
            />
          ) : (
            <div className="panel overflow-hidden border-line">
              <table className="w-full text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-line bg-elevated/70 text-faint">
                    <th className="py-3 px-4">TIME</th>
                    <th className="py-3 px-4 font-sans">TEAM</th>
                    <th className="py-3 px-4">ROOM</th>
                    <th className="py-3 px-4">LANGUAGE</th>
                    <th className="py-3 px-4">OUTCOME</th>
                    <th className="py-3 px-4">TESTS</th>
                    <th className="py-3 px-4">ERROR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60 bg-surface">
                  {submissions.map((s, idx) => (
                    <tr key={s.id ?? idx} className="hover:bg-elevated/40">
                      <td className="py-3 px-4 text-faint">
                        {relativeTime(s.created_at)}
                      </td>
                      <td className="py-3 px-4 font-sans font-medium text-ink">
                        <button type="button" onClick={() => setSelectedSubmission(s)} className="text-left underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                          {s.team_name}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-accent">{s.room_id}</td>
                      <td className="py-3 px-4">{s.language ?? "javascript"}</td>
                      <td className="py-3 px-4">
                        <Badge variant={s.passed ? "success" : "danger"}>
                          {s.passed ? "PASS" : "FAIL"}
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        {s.tests_passed}/{s.tests_total}
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate text-faint">
                        {s.error ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create Team Dialog */}
      <Dialog open={isCreateOpen} onClose={() => setIsCreateOpen(false)}>
        <DialogContent onClose={() => setIsCreateOpen(false)}>
          <DialogHeader>
            <DialogTitle>Register New Team</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateTeam} className="mt-4 space-y-4">
            {createError && <p role="alert" className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">{createError}</p>}
            <Field label="Team code" hint="e.g. TEAM11" htmlFor="new-code">
              <Input
                id="new-code"
                placeholder="TEAM11"
                value={newCode}
                onChange={(e) => setNewCode(e.target.value)}
                required
              />
            </Field>

            <Field label="Team name" htmlFor="new-name">
              <Input
                id="new-name"
                placeholder="Memory Leakers"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </Field>

            <Field
              label="Members (comma-separated)"
              hint="optional"
              htmlFor="new-members"
            >
              <Input
                id="new-members"
                placeholder="Alice, Bob, Charlie"
                value={newMembers}
                onChange={(e) => setNewMembers(e.target.value)}
              />
            </Field>

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              disabled={isCreating}
            >
              {isCreating ? "Adding…" : "Create Team"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(pendingAction)} onClose={() => setPendingAction(null)}>
        <DialogContent onClose={() => setPendingAction(null)}>
          <DialogHeader><DialogTitle>{pendingAction?.kind === "deleteTeam" ? "Delete team?" : "Reset team progress?"}</DialogTitle></DialogHeader>
          <p className="text-sm text-muted">
            {pendingAction?.kind === "deleteTeam"
              ? `Permanently delete ${pendingAction.teamName} (${pendingAction.teamCode}), including submissions and progress?`
              : `Reset all progress and submissions for ${pendingAction?.kind === "resetTeam" ? pendingAction.teamName : "this team"}?`}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPendingAction(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmPendingAction}>Confirm</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={isResetEventOpen} onClose={() => setIsResetEventOpen(false)}>
        <DialogContent onClose={() => setIsResetEventOpen(false)}>
          <DialogHeader><DialogTitle>Reset entire event?</DialogTitle></DialogHeader>
          <p className="mb-4 text-sm text-muted">This removes every team’s progress and submission history. Type RESET to continue.</p>
          <Field label="Confirmation" htmlFor="reset-event-confirm"><Input id="reset-event-confirm" value={resetConfirmation} onChange={(e) => setResetConfirmation(e.target.value)} autoComplete="off" /></Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setIsResetEventOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleResetEvent} disabled={resetConfirmation !== "RESET"}>Reset event</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedSubmission)} onClose={() => setSelectedSubmission(null)}>
        <DialogContent onClose={() => setSelectedSubmission(null)} className="max-w-3xl">
          <DialogHeader><DialogTitle>Submission inspector</DialogTitle></DialogHeader>
          {selectedSubmission && <div className="space-y-3">
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
              <span>Team: <strong className="text-ink">{selectedSubmission.team_name}</strong></span>
              <span>Room: <strong className="text-ink">{selectedSubmission.room_id}</strong></span>
              <span>Language: <strong className="text-ink">{selectedSubmission.language ?? "javascript"}</strong></span>
            </div>
            <pre className="max-h-[60vh] overflow-auto rounded-xl border border-line bg-inset p-4 font-mono text-xs leading-relaxed text-ink">{selectedSubmission.code || "(empty submission)"}</pre>
          </div>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
