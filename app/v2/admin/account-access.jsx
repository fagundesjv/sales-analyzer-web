"use client";
import {useStaffRead} from "../../../lib/staff-client";
import {ResponsiveDialog} from "../../../src/ui/os/responsive-dialog";
import {SupportDialog} from "./account-dialogs";
import {Failed, Loading} from "./parts";

/** Every entry point opens the same authenticated person/destination selector. */
export function AccountAccess({companyId, role, preset, close}) {
  const read = useStaffRead("companies/" + companyId);
  if (read.data) return <SupportDialog file={read.data} role={role} preset={preset} close={close} />;
  return <ResponsiveDialog open size="sm" title="Abrir dashboard do cliente" onClose={close}>
    {read.error ? <Failed error={read.error} retry={read.retry} /> : <Loading label="Carregando os acessos da empresa…" />}
  </ResponsiveDialog>;
}
