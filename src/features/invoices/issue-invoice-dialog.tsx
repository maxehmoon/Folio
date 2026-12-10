"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState } from "react";

import { InlineNotice } from "@/components/auth/inline-notice";
import { Send } from "@/components/ui/icons";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { IssueInvoiceActionState } from "@/features/invoices/actions";

export function IssueInvoiceDialog({
  action,
  expectedUpdatedAt,
  invoiceId,
}: {
  action: (state: IssueInvoiceActionState, formData: FormData) => Promise<IssueInvoiceActionState>;
  expectedUpdatedAt: string;
  invoiceId: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className="rounded-full text-[13px]">
          <Send aria-hidden="true" className="size-[14px]" />
          Issue invoice
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-[14px]">Issue this invoice?</DialogTitle>
          <DialogDescription>
            Folio will assign the next invoice number. You can still edit the invoice after issuing it, and previous versions will be kept in edit history.
          </DialogDescription>
        </DialogHeader>
        {state.error ? <InlineNotice>{state.error}</InlineNotice> : null}
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="ghost">Keep as draft</Button>
          </DialogClose>
          {state.recovery === "review" ? (
            <DialogClose asChild>
              <Button onClick={() => router.refresh()} type="button">Review draft</Button>
            </DialogClose>
          ) : state.recovery === "edit" ? (
            <Button asChild>
              <Link href={`/invoices/${invoiceId}/edit`}>Edit draft</Link>
            </Button>
          ) : (
            <form action={formAction}>
              <input name="invoiceId" type="hidden" value={invoiceId} />
              <input name="expectedUpdatedAt" type="hidden" value={expectedUpdatedAt} />
              <Button disabled={pending} type="submit">{pending ? "Issuing…" : "Issue invoice"}</Button>
            </form>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
