import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Badge,
  EmptyNote,
  Field,
  Input,
  PageHeader,
  Panel,
  SectionLabel,
  Textarea,
} from "@/components/ui/primitives";
import { PremiumSelect } from "@/components/ui/premium-select";
import { adminApi, formatApiError, type ApiInquiry } from "@/lib/api";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/admin/inquiries/$inquiryId")({
  head: () => ({
    meta: [{ title: "Inquiry details — Super Admin" }],
  }),
  component: AdminInquiryDetails,
});

const INQUIRY_STAGES = [
  "New",
  "Contacted",
  "Qualified",
  "Proposal",
  "Won",
  "Lost",
] as const;

type InquiryStage = (typeof INQUIRY_STAGES)[number];

function formatReceived(iso?: string) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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

function AdminInquiryDetails() {
  const { inquiryId } = Route.useParams();
  const [inquiry, setInquiry] = useState<ApiInquiry | null>(null);
  const [error, setError] = useState("");
  const [stageError, setStageError] = useState("");
  const [stageSuccess, setStageSuccess] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStage, setSavingStage] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      setStageError("");
      setStageSuccess("");
      try {
        const result = await adminApi.getInquiry(inquiryId);
        if (!cancelled) setInquiry(result.inquiry);
      } catch (err) {
        if (!cancelled) {
          setInquiry(null);
          setError(formatApiError(err, "Unable to load inquiry."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [inquiryId]);

  async function onStageChange(nextStage: InquiryStage) {
    if (!inquiry || nextStage === inquiry.stage || savingStage) return;
    setSavingStage(true);
    setStageError("");
    setStageSuccess("");
    try {
      const result = await adminApi.updateInquiryStage(inquiry.id, nextStage);
      setInquiry(result.inquiry);
      setStageSuccess(`Stage updated to ${result.inquiry.stage}.`);
    } catch (err) {
      setStageError(formatApiError(err, "Unable to update inquiry stage."));
    } finally {
      setSavingStage(false);
    }
  }

  return (
    <>
      <PageHeader
        title={inquiry?.fullName || "Inquiry details"}
        description="Submitted Contact Form details for this inquiry."
        actions={
          <Link
            to="/admin/inquiries"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-[13px] font-semibold text-foreground transition-colors hover:bg-secondary"
          >
            <ArrowLeft className="size-4" strokeWidth={2.1} />
            Back to inquiries
          </Link>
        }
      />

      {loading ? (
        <Panel>
          <EmptyNote>Loading inquiry…</EmptyNote>
        </Panel>
      ) : error ? (
        <Panel>
          <p className="text-sm text-rose-700">{error}</p>
        </Panel>
      ) : !inquiry ? (
        <Panel>
          <EmptyNote>Inquiry not found.</EmptyNote>
        </Panel>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_280px]">
          <Panel>
            <SectionLabel>Contact information</SectionLabel>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field label="Full Name">
                <Input value={inquiry.fullName} readOnly />
              </Field>
              <Field label="Work Email">
                <Input value={inquiry.workEmail} readOnly />
              </Field>
              <Field label="Phone Number">
                <Input value={inquiry.phone} readOnly />
              </Field>
              <Field label="Clinic / Practice Name">
                <Input value={inquiry.clinicName} readOnly />
              </Field>
              <Field label="Your Role">
                <Input value={inquiry.role} readOnly />
              </Field>
              <Field label="Medical Specialty">
                <Input value={inquiry.specialty} readOnly />
              </Field>
              <Field label="Country">
                <Input value={inquiry.country} readOnly />
              </Field>
              <Field label="Inquiry Type">
                <Input value={inquiry.inquiryType} readOnly />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Message">
                  <Textarea value={inquiry.message} readOnly rows={6} />
                </Field>
              </div>
            </div>
          </Panel>

          <Panel>
            <SectionLabel>Inquiry status</SectionLabel>
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Stage
                </p>
                <div className="mt-2">
                  <Badge tone={stageTone(inquiry.stage)} dot>
                    {inquiry.stage}
                  </Badge>
                </div>
                <div className="mt-3">
                  <PremiumSelect
                    className="mt-1 w-full"
                    value={inquiry.stage}
                    disabled={savingStage}
                    onValueChange={(v) => void onStageChange(v as InquiryStage)}
                    options={INQUIRY_STAGES.map((stage) => ({ value: stage, label: stage }))}
                    aria-label="Update stage"
                    size="md"
                  />
                </div>
                {savingStage ? (
                  <p className="mt-2 text-[12px] text-muted-foreground">Saving stage…</p>
                ) : null}
                {stageSuccess ? (
                  <p className="mt-2 text-[12px] font-medium text-emerald-700">{stageSuccess}</p>
                ) : null}
                {stageError ? (
                  <p className="mt-2 text-[12px] font-medium text-rose-700">{stageError}</p>
                ) : null}
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Source
                </p>
                <p className="mt-1.5 text-sm font-semibold text-foreground">{inquiry.source}</p>
              </div>
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Received
                </p>
                <p className="mt-1.5 text-sm font-semibold text-foreground">
                  {formatReceived(inquiry.receivedAt)}
                </p>
              </div>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
