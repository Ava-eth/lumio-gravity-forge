import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle } from "lucide-react";

export default function VerificationPanel() {
  const requirements = [
    { title: "A username", met: false },
    { title: "Add a profile picture and banner image", met: false },
    { title: "Verify your email address", met: false },
    {
      title: "Own a high volume collection",
      met: false,
      sub: [
        "Own at least one collection with at minimum 25 ETH (or equivalent) of secondary volume sold",
        "A username",
        "A banner image and logo",
      ],
    },
  ];

  return (
    <div className="space-y-6 w-full max-w-4xl mx-auto">
      <Card className="border border-border/50">
        <CardHeader>
          <CardTitle className="text-xl font-semibold">Verification</CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            A verified account has a badge that appears next to the account name. Below are the minimum requirements to
            apply for verification and badging. Approval is not guaranteed.
          </p>

          <p className="text-sm text-muted-foreground">
            Applying for account verification will also send any eligible collections for badge review. Creators don't
            need to separately apply for account verification and collection badging. To be eligible to apply, your
            account must meet the following requirements.
          </p>

          <div className="border rounded-lg divide-y divide-border/50">
            {requirements.map((req, i) => (
              <div key={i} className="flex justify-between items-start p-4">
                <div>
                  <h3 className="font-medium">{req.title}</h3>
                  {req.sub && (
                    <ul className="text-xs text-muted-foreground mt-1 list-disc ml-4 space-y-1">
                      {req.sub.map((s, j) => (
                        <li key={j}>{s}</li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {req.met ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-green-500" />
                      <Badge variant="secondary" className="bg-green-500/10 text-green-600 border-green-500/20">
                        MET
                      </Badge>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-red-500" />
                      <Badge variant="outline" className="text-muted-foreground">
                        NOT MET
                      </Badge>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-3 pt-3">
            <Button onClick={() => (window.location.href = "/apply-verification")}>Apply for Verification</Button>
            <Button
              variant="outline"
              onClick={() => navigator.clipboard?.writeText("Verification instructions copied")}
            >
              Copy Instructions
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
