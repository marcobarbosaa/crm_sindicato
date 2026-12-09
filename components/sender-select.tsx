"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export type SenderAccount = { id: number; email: string; isDefault: boolean; connected: boolean };

// Padrão, se utilizável; senão a primeira conectada; senão a padrão/primeira (o servidor explica a falha).
export const defaultSenderId = (accounts: SenderAccount[]): number | null => {
  const usableDefault = accounts.find(account => account.isDefault && account.connected);
  return (usableDefault ?? accounts.find(account => account.connected) ?? accounts.find(account => account.isDefault) ?? accounts[0])?.id ?? null;
};

// Só aparece quando há mais de uma conta; com uma só, o envio usa a padrão sem perguntar.
export function SenderSelect({ accounts, value, onChange, disabled }: { accounts: SenderAccount[]; value: number | null; onChange: (id: number) => void; disabled?: boolean }) {
  if (accounts.length <= 1) return null;
  const selected = value !== null && accounts.some(account => account.id === value) ? value : defaultSenderId(accounts);
  return <div className="field">
    <Label>Enviar de</Label>
    <Select value={selected === null ? undefined : String(selected)} onValueChange={next => onChange(Number(next))} disabled={disabled}>
      <SelectTrigger aria-label="Conta remetente"><SelectValue placeholder="Selecione a conta" /></SelectTrigger>
      <SelectContent>{accounts.map(account => <SelectItem key={account.id} value={String(account.id)} disabled={!account.connected}>{account.email}{account.isDefault ? " (padrão)" : ""}{account.connected ? "" : " · reconexão necessária"}</SelectItem>)}</SelectContent>
    </Select>
  </div>;
}
