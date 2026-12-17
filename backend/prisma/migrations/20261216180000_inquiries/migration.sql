-- Website contact inquiries (doctors / clinic owners)

CREATE TABLE "inquiries" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "workEmail" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "clinicName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "specialty" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "inquiryType" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'Web Form',
    "stage" TEXT NOT NULL DEFAULT 'New',
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inquiries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "inquiries_stage_receivedAt_idx" ON "inquiries"("stage", "receivedAt");
CREATE INDEX "inquiries_workEmail_idx" ON "inquiries"("workEmail");
CREATE INDEX "inquiries_receivedAt_idx" ON "inquiries"("receivedAt");
CREATE INDEX "inquiries_inquiryType_idx" ON "inquiries"("inquiryType");
