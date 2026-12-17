import { createFileRoute, Link, Outlet, useMatches } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Badge,
  Button,
  EmptyNote,
  Input,
  PageHeader,
  Panel,
} from "@/components/ui/primitives";
import {
  adminApi,
  formatApiError,
  type ApiInquiry,
  type ApiInquiryStageSummary,
} from "@/lib/api";
import { Eye, Search } from "lucide-react";

export const Route = createFileRoute("/admin/inquiries")({
  head: () => ({
    meta: [{ title: "Inquiries — Super Admin" }],
  }),
  component: AdminInquiriesLayout,
});

const STAGE_TABS = [
  "All",
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Won",
  "Lost",
] as const;

type StageTab = (typeof STAGE_TABS)[number];
type SourceFilter = "all" | "Web Form" | "AI Call";

const EMPTY_SUMMARY: ApiInquiryStageSummary = {
  all: 0,
  New: 0,
  Contacted: 0,
  Qualified: 0,
  Proposal: 0,
  Won: 0,
  Lost: 0,
};

function AdminInquiriesLayout() {
  const matches = useMatches();
  const isDetail = matches.some((match) => match.routeId === "/admin/inquiries/$inquiryId");
  if (isDetail) return <Outlet />;
  return <AdminInquiriesPage />;
}

function formatReceived(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function contactInitials(name: string) {
  return name
    .replace(/^Dr\.\s+/i, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();
}

function stageTone(stage: string): "primary" | "info" | "accent" | "warning" | "success" | "destructive" | "muted" {
  switch (stage) {
    case "New":
      return "primary";
    case "Contacted":
      return "info";
    case "Qualified":
      return "accent";
    case "Proposal":
      return "warning";
    case "Won":
      return "success";
    case "Lost":
      return "destructive";
    default:
      return "muted";
  }
}

function summaryCount(summary: ApiInquiryStageSummary, stage: StageTab) {
  if (stage === "All") return summary.all;
  return summary[stage];
}

function AdminInquiriesPage() {
  const [inquiries, setInquiries] = useState<ApiInquiry[]>([]);
  const [summary, setSummary] = useState<ApiInquiryStageSummary>(EMPTY_SUMMARY);
  const [q, setQ] = useState("");
  const [appliedQ, setAppliedQ] = useState("");
  const [stage, setStage] = useState<StageTab>("All");
  const [source, setSource] = useState<SourceFilter>("all");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load(nextQ = appliedQ, nextStage = stage, nextSource = source) {
    setLoading(true);
    setError("");
    try {
      const result = await adminApi.listInquiries({
        q: nextQ || undefined,
        stage: nextStage,
        source: nextSource,
      });
      setInquiries(result.inquiries);
      setSummary(result.summary);
    } catch (err) {
      setError(formatApiError(err, "Unable to load inquiries."));
      setInquiries([]);
      setSummary(EMPTY_SUMMARY);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function runSearch() {
    setAppliedQ(q);
    void load(q, stage, source);
  }

  return (
    <>
      <PageHeader
        title="Inquiries"
        description="Review contact form and AI call inquiries from doctors and clinic owners."
      />

      <Panel className="overflow-hidden !p-0">
        <div className="border-b border-border/80 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={2.1}
              />
              <Input
                placeholder="Search by name, email, clinic, specialty, or message"
                className="!h-11 !rounded-xl !pl-10"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runSearch();
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="h-11 rounded-xl border border-border bg-card px-3 text-[13px] font-semibold text-foreground outline-none focus:border-[#51BFA7] focus:ring-4 focus:ring-[#51BFA7]/20"
                value={source}
                onChange={(e) => {
                  const next = e.target.value as SourceFilter;
                  setSource(next);
                  void load(appliedQ, stage, next);
                }}
                aria-label="Filter by source"
              >
                <option value="all">All sources</option>
                <option value="Web Form">Web Form</option>
                <option value="AI Call">AI Call</option>
              </select>
              <Button type="button" className="!h-11 rounded-xl" onClick={runSearch}>
                Search
              </Button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-border bg-muted/30 p-1">
            {STAGE_TABS.map((value) => {
              const active = stage === value;
              const count = summaryCount(summary, value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setStage(value);
                    void load(appliedQ, value, source);
                  }}
                  className={`rounded-lg px-3 py-2 text-[12.5px] font-bold transition-colors ${
                    active
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {value}
                  <span className={`ml-1.5 tabular-nums ${active ? "opacity-90" : "opacity-70"}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error ? (
          <p className="border-b border-rose-200/70 bg-rose-50/70 px-4 py-3 text-sm text-rose-700 sm:px-5">
            {error}
          </p>
        ) : null}

        {loading ? (
          <div className="p-6">
            <EmptyNote>Loading inquiries…</EmptyNote>
          </div>
        ) : inquiries.length === 0 ? (
          <div className="p-6">
            <EmptyNote>No inquiries match this search.</EmptyNote>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="min-w-[880px] w-full text-sm">
              <thead className="bg-muted/40 text-left text-[11.5px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3.5 font-medium sm:px-5">Contact</th>
                  <th className="px-5 py-3.5 font-medium">Specialty</th>
                  <th className="px-5 py-3.5 font-medium">Source</th>
                  <th className="px-5 py-3.5 font-medium">Stage</th>
                  <th className="px-5 py-3.5 font-medium">Received</th>
                  <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/80">
                {inquiries.map((inquiry) => (
                  <tr key={inquiry.id} className="transition-colors hover:bg-[#EEF6F7]/70">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="grid size-10 shrink-0 place-items-center rounded-xl text-[12px] font-bold text-white"
                          style={{
                            background: "linear-gradient(135deg, #21468F 0%, #21468F 100%)",
                          }}
                        >
                          {contactInitials(inquiry.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-foreground">{inquiry.fullName}</p>
                          <p className="truncate text-[12px] text-muted-foreground">
                            {inquiry.workEmail}
                          </p>
                          <p className="truncate text-[11.5px] text-muted-foreground">
                            {inquiry.clinicName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-foreground/90">{inquiry.specialty || "—"}</td>
                    <td className="px-5 py-4 text-foreground/90">{inquiry.source || "—"}</td>
                    <td className="px-5 py-4">
                      <Badge tone={stageTone(inquiry.stage)} dot>
                        {inquiry.stage}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {formatReceived(inquiry.receivedAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to="/admin/inquiries/$inquiryId"
                          params={{ inquiryId: inquiry.id }}
                          aria-label={`View ${inquiry.fullName}`}
                          className="grid size-9 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                          title="View details"
                        >
                          <Eye className="size-4" strokeWidth={2.1} />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
