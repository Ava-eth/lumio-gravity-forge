import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

/**
 * VerificationPanel
 * - Simple panel that displays the verification guidance image (copy the image you uploaded to /src/assets/verification.png)
 * - Shows the explanation and a CTA to apply for verification (wire up backend as needed)
 */
export default function VerificationPanel() {
  return (
    <div className="space-y-6 w-full max-w-4xl mx-auto">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Verification</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            A verified account has a badge that appears next to the account name. Below are the minimum requirements to apply
            for verification and badging. Approval is not guaranteed.
          </p>

          <div className="mb-6">
            {/* Put the uploaded image (Image 2) at src/assets/verification.png */}
            <img
              src="/src/assets/verification.png"
              alt="Verification guidance"
              className="w-full rounded-md border"
            />
          </div>

          <p className="text-sm text-muted-foreground mb-4">
            Applying for account verification will also send any eligible collections for badge review. Creators don't need to
            separately apply for account verification and collection badging. To be eligible to apply, your account must meet
            the stated requirements.
          </p>

          <div className="flex gap-3">
            <Button onClick={() => (window.location.href = "/apply-verification")}>Apply for Verification</Button>
            <Button
              variant="outline"
              onClick={() => navigator.clipboard?.writeText("Verification instructions copied")}
            >
              Copy instructions
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}